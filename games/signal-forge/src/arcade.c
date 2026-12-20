#include "ui.h"

enum { W = 7, H = 5, CELLS = W * H };
typedef struct {
    int x, y, v, type;
} Drop;
static struct {
    int game, score, frames, difficulty, stars, gain;
    Drop drops[10];
    int x, spawn, combo, shield, delay;
    int tile[CELLS], power[CELLS], moves;
#ifdef HOST
    int answer[CELLS];
#endif
    int code[4], guess[8][4], hits[8], close[8], tries;
} a;
static const char *const rules[] = {
    "Move left and right to catch blue data and gold stars. Avoid pink bugs. A activates a shield. "
    "Hold L or R for a speed boost. Get 20 points in 30 seconds.",
    "Connect the green source to the gold plug. A rotates a tile clockwise. L turns it back. Any "
    "connected route counts. Take your time.",
    "Find four secret digits in 8 guesses. Digits can repeat. Green counts exact hits. Gold counts "
    "correct digits in the wrong spot. Use left/right and up/down. A submits."};
static const char *const loot[] = {"Cash", "RP & faster training", "Trust & morale"};
static const int dx[] = {0, 1, 0, -1}, dy[] = {-1, 0, 1, 0};
static int neighbor(int k, int d) {
    int x = k % W + dx[d], y = k / W + dy[d];
    return x < 0 || x >= W || y < 0 || y >= H ? -1 : y * W + x;
}
static int rot(int t, int n) {
    return ((t << n) | (t >> (4 - n))) & 15;
}
static int carve(int k) {
    if (k == CELLS - 1) {
        a.tile[k] |= 2;
        return 1;
    }
    int order[] = {0, 1, 2, 3};
    for (int j = 3; j > 0; j--) {
        int r = randn(j + 1), t = order[j];
        order[j] = order[r];
        order[r] = t;
    }
    for (int j = 0; j < 4; j++) {
        int d = order[j], v = neighbor(k, d);
        if (v < 0 || a.tile[v]) continue;
        a.tile[v] = 1 << ((d + 2) % 4);
        if (carve(v)) {
            a.tile[k] |= 1 << d;
            return 1;
        }
    }
    return 0;
}
static int connect(void) {
    int queue[CELLS], n = 0;
    for (int i = 0; i < CELLS; i++)
        a.power[i] = 0;
    if (a.tile[0] & 8) {
        queue[n++] = 0;
        a.power[0] = 1;
    }
    for (int i = 0; i < n; i++) {
        int k = queue[i];
        for (int d = 0; d < 4; d++)
            if (a.tile[k] & (1 << d)) {
                int v = neighbor(k, d);
                if (v >= 0 && !a.power[v] && (a.tile[v] & (1 << ((d + 2) % 4)))) {
                    a.power[v] = 1;
                    queue[n++] = v;
                }
            }
    }
    return a.power[CELLS - 1] && (a.tile[CELLS - 1] & 2);
}
static void begin(void) {
    a.score = a.frames = a.combo = a.tries = a.moves = a.delay = a.shield = 0;
    a.x = 1200;
    a.spawn = 0;
    if (a.game == 0) {
        for (int i = 0; i < 10; i++)
            a.drops[i].v = 0;
    } else if (a.game == 1) {
        for (int i = 0; i < CELLS; i++)
            a.tile[i] = 0;
        a.tile[0] = 8;
        carve(0);
        for (int i = 0; i < CELLS; i++) {
            if (!a.tile[i]) a.tile[i] = randn(2) ? 3 : 5;
            if (randn(8) < 3 - a.difficulty) a.tile[i] |= 1 << randn(4);
#ifdef HOST
            a.answer[i] = a.tile[i];
#endif
            a.tile[i] = rot(a.tile[i], randn(4));
        }
        while (a.tile[0] & 8)
            a.tile[0] = rot(a.tile[0], 1);
        connect();
    } else {
        for (int i = 0; i < 4; i++) {
            a.code[i] = 1 + randn(4 + a.difficulty);
            a.guess[0][i] = 1;
        }
    }
    go(GAME, 0);
}
static void finish(int stars) {
    a.stars = stars;
    a.gain = award(a.game, a.score, stars);
    sfx(stars ? S_BONUS : S_NO);
    go(RESULT, 0);
}
static void catch_frame(void) {
    a.frames++;
    a.x = clamp(a.x + (!!(down & RIGHT) - !!(down & LEFT)) * (down & (L | R) ? 36 : 21), 100, 2300);
    if (a.delay) a.delay--;
    if (a.shield) a.shield--;
    if (--a.spawn <= 0) {
        a.spawn = 25 - a.difficulty * 4 - randn(6);
        for (int j = 0; j < 10; j++)
            if (!a.drops[j].v) {
                int t = randn(10);
                a.drops[j] = (Drop){10 + randn(220), 170, 7 + randn(5) + a.difficulty * 2,
                                    t < 2 + a.difficulty ? 2
                                    : t == 9             ? 1
                                                         : 0};
                break;
            }
    }
    for (int j = 0; j < 10; j++) {
        Drop *p = &a.drops[j];
        if (!p->v) continue;
        p->y += p->v;
        if (p->y > 1190 && p->y < 1390 && p->x * 10 >= a.x - 125 && p->x * 10 <= a.x + 125) {
            if (p->type == 2) {
                if (!a.shield) {
                    a.score = max(0, a.score - 4);
                    a.combo = 0;
                    sfx(S_HIT);
                }
            } else {
                a.combo++;
                a.score += (p->type ? 5 : 2) + (a.combo > 5);
                sfx(S_MOVE);
            }
            p->v = 0;
        }
        if (p->y > 1430) p->v = 0;
    }
}
static void guess(void) {
    int i = a.tries, secret[7] = {0}, entry[7] = {0};
    a.hits[i] = a.close[i] = 0;
    for (int j = 0; j < 4; j++) {
        int p = a.guess[i][j], q = a.code[j];
        if (p == q)
            a.hits[i]++;
        else {
            secret[q]++;
            entry[p]++;
        }
    }
    for (int j = 1; j <= 6; j++)
        a.close[i] += min(secret[j], entry[j]);
    a.tries++;
    if (a.hits[i] == 4) {
        a.score = (10 - a.tries) * (a.difficulty + 1);
        finish(1 + a.difficulty + (a.tries <= 5));
    } else if (a.tries == 8)
        finish(0);
    else {
        for (int j = 0; j < 4; j++)
            a.guess[i + 1][j] = a.guess[i][j];
        sfx(S_YES);
    }
}
void arcade_input(int dt) {
    if (page == ARCADE) {
        vertical(3);
        if (key & A) {
            a.game = cursor;
            go(BRIEF, a.difficulty);
        }
        if (key & B) back();
    } else if (page == BRIEF) {
        horizontal(3);
        a.difficulty = cursor;
        if (key & A) begin();
        if (key & B) go(ARCADE, a.game);
    } else if (page == RESULT) {
        if (key & A) begin();
        if (key & B) go(ARCADE, a.game);
    } else if (key & B)
        go(BRIEF, a.difficulty);
    else if (a.game == 0) {
        if ((key & A) && !a.delay) {
            a.shield = 100;
            a.delay = 360;
            sfx(S_YES);
        }
        for (int i = 0; i < dt; i++)
            catch_frame();
        dirty = 1;
        if (a.frames >= 1800) finish(a.score >= 20 ? 1 + a.difficulty + (a.score >= 45) : 0);
    } else if (a.game == 1) {
        int x = wrap(cursor % W + !!(key & RIGHT) - !!(key & LEFT), W);
        int y = wrap(cursor / W + !!(key & DOWN) - !!(key & UP), H);
        cursor = y * W + x;
        if (key & (A | L)) {
            a.tile[cursor] = rot(a.tile[cursor], key & A ? 1 : 3);
            a.moves++;
            sfx(S_MOVE);
            if (connect()) {
                a.score = max(1, 80 - a.moves) * (a.difficulty + 1);
                finish(1 + a.difficulty + (a.moves <= 30));
            }
        }
    } else {
        horizontal(4);
        int *n = &a.guess[a.tries][cursor];
        *n = 1 + wrap(*n - 1 + !!(key & UP) - !!(key & DOWN), 4 + a.difficulty);
        if (key & A) guess();
    }
}
static void fall_draw(void) {
    box(0, 0, 240, 160, NIGHT);
    for (int i = 0; i < 15; i++) {
        int y = (i * 37 + a.frames / 3) % 140;
        box((i * 17) % 240, y, 1, 2, EDGE);
    }
    for (int i = 0; i < 10; i++) {
        Drop p = a.drops[i];
        if (!p.v) continue;
        int x = p.x, y = p.y / 10;
        if (p.type == 0) {
            panel(x - 4, y - 4, 9, 9, BLUE, SKY);
            box(x - 2, y - 2, 3, 2, WHITE);
        } else if (p.type == 1)
            icon(x - 4, y - 4, 9, GOLD);
        else {
            box(x - 4, y - 4, 9, 9, WINE);
            line(x - 4, y - 4, x + 4, y + 4, ROSE);
            line(x + 4, y - 4, x - 4, y + 4, ROSE);
            box(x - 1, y - 1, 3, 3, WHITE);
        }
    }
    int x = a.x / 10;
    robot(x, 125, ICE);
    box(x - 12, 121, 25, 3, a.shield ? GOLD : TEAL);
    if (a.shield) {
        box(x - 13, 121, 2, 18, GOLD);
        box(x + 12, 121, 2, 18, GOLD);
    }
    box(0, 0, 240, 15, INK);
    text(8, 4, ICE, "%d pts", a.score);
    center(120, 4, ICE, "%t", 30 - a.frames / 60);
    right(232, 4, accent, "Chain %d", a.combo);
    footer(a.delay ? "Shield charging    L/R Boost" : "A Shield    L/R Boost    B Exit");
    bar(0, 143, 240, 3, 360 - a.delay, 360, accent);
}
static void relay_draw(void) {
    box(0, 0, 240, 160, NIGHT);
    text(9, 5, accent, "Wire relay");
    right(231, 5, ICE, "%d turns", a.moves);
    for (int i = 0; i < CELLS; i++) {
        int x = 48 + i % W * 24, y = 30 + i / W * 25, c = a.power[i] ? MINT : DIM;
        if (i == cursor)
            panel(x - 11, y - 11, 23, 23, PANEL, GOLD);
        else
            box(x - 11, y - 11, 23, 23, PANEL);
        for (int d = 0; d < 4; d++)
            if (a.tile[i] & (1 << d))
                box(x - 2 + min(dx[d] * 10, 0), y - 2 + min(dy[d] * 10, 0), dx[d] ? 15 : 5,
                    dy[d] ? 15 : 5, c);
        box(x - 2, y - 2, 5, 5, a.power[i] ? ICE : FAINT);
    }
    box(22, 28, 14, 5, MINT);
    box(204, 128, 14, 5, GOLD);
    text(5, 27, MINT, "IN");
    text(219, 127, GOLD, "OUT");
    footer("A Turn   L Reverse    B Exit");
}
static void audit_draw(void) {
    status("Code audit");
    text(15, 20, FAINT, "Digits 1-%d", 4 + a.difficulty);
    text(131, 20, MINT, "Hit");
    text(174, 20, GOLD, "Close");
    for (int i = 0; i < 8; i++) {
        int y = 31 + 14 * i;
        if (i == a.tries) highlight(6, y, 228, 13);
        for (int j = 0; j < 4; j++) {
            int x = 17 + j * 25;
            if (i == a.tries && j == cursor) box(x - 3, y, 13, 13, accent);
            text(x, y + 3,
                 i == a.tries && j == cursor ? INK
                 : i > a.tries               ? SLATE
                                             : ICE,
                 i <= a.tries ? "%d" : "-", a.guess[i][j]);
        }
        if (i < a.tries) {
            text(137, y + 3, MINT, "%d", a.hits[i]);
            text(184, y + 3, GOLD, "%d", a.close[i]);
        }
    }
    footer("D-pad Edit    A Test    B Exit");
}
void arcade_draw(void) {
    if (page == ARCADE) {
        status("Arcade");
        for (int i = 0; i < 3; i++) {
            int y = 22 + 34 * i;
            if (i == cursor) highlight(6, y, 228, 31);
            text(13, y + 6, i == cursor ? accent : ICE, "%s", challenge[i]);
            right(225, y + 6, ICE, "Best %d", g.records[i]);
            text(13, y + 18, FAINT, "%s", loot[i]);
            right(225, y + 18, FAINT, "Lv%d", prestige(i));
        }
        center(120, 133, FAINT, "Mastery %d/1000 XP", min(1000, g.xp[cursor]));
        footer("A Rules    B Office");
    } else if (page == BRIEF) {
        const char *diff[] = {"Easy", "Normal", "Hard"};
        status(challenge[a.game]);
        para(8, 24, 225, ICE, rules[a.game]);
        center(120, 98, FAINT, "Reward   %s", loot[a.game]);
        panel(60, 114, 120, 21, accent, accent);
        center(120, 121, INK, "<  %s  >", diff[cursor]);
        footer("Left/right Mode    A Play    B Back");
    } else if (page == RESULT) {
        status(challenge[a.game]);
        center(120, 26, a.stars ? accent : ROSE, a.stars ? "Job complete" : "Try again");
        robot(120, 45, ICE);
        center(120, 77, FAINT, "Score %d   Best %d", a.score, g.records[a.game]);
        if (a.stars) {
            center(120, 94, accent,
                   a.game == 0   ? "+%m"
                   : a.game == 1 ? "+%d RP"
                                 : "+%d trust & morale",
                   a.gain);
            center(120, 110, ICE, "+%d XP   +%d fame", 5 * a.stars, a.stars);
        } else if (a.game == 2)
            center(120, 96, ICE, "Code %d %d %d %d", a.code[0], a.code[1], a.code[2], a.code[3]);
        footer("A Replay    B Arcade");
    } else if (a.game == 0)
        fall_draw();
    else if (a.game == 1)
        relay_draw();
    else
        audit_draw();
}

#ifdef HOST
#include <assert.h>
void arcade_test(void) {
    for (int n = 0; n < 3000; n++) {
        a.game = 1;
        a.difficulty = n % 3;
        begin();
        assert(!connect());
        // Reach the stored solution by rotating only the generated tiles.
        for (int k = 0; k < CELLS; k++) {
            for (int r = 0; r < 4 && a.tile[k] != a.answer[k]; r++)
                a.tile[k] = rot(a.tile[k], 1);
            assert(a.tile[k] == a.answer[k]);
        }
        assert(connect());
    }
    a.game = 2;
    begin();
    int seq[] = {1, 1, 2, 3}, input[] = {2, 2, 1, 3};
    for (int j = 0; j < 4; j++) {
        a.code[j] = seq[j];
        a.guess[0][j] = input[j];
    }
    guess();
    assert(a.hits[0] == 1 && a.close[0] == 2);
    for (int j = 0; j < 4; j++)
        a.guess[1][j] = seq[j];
    guess();
    assert(page == RESULT && a.stars > 0);
    a.game = 0;
    begin();
    a.drops[0] = (Drop){120, 1190, 10, 1};
    catch_frame();
    assert(a.score == 5);
    a.drops[0] = (Drop){120, 1190, 10, 2};
    catch_frame();
    assert(a.score == 1);
    a.shield = 8;
    a.drops[0] = (Drop){120, 1190, 10, 2};
    catch_frame();
    assert(a.score == 1);
}
#endif
