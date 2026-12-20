#include "game.h"
typedef struct {
    const char *title, *desc;
} Badge;
static const Badge list[] = {{"Hello, world", "Ship your first model"},
                             {"Lab notes", "Own 5 research nodes"},
                             {"New faces", "Hire 3 crew members"},
                             {"Front page", "Answer 2 Press stories"},
                             {"Clear skies", "Have 90 trust"},
                             {"Side hustle", "Complete 2 deals"},
                             {"Second act", "Launch in 2 markets"},
                             {"All thumbs", "Win all 3 arcade games"},
                             {"Full bars", "Build 100 GPU capacity"},
                             {"Deep work", "Train a level 5 model"},
                             {"Buzz", "Build up 60 fame"},
                             {"Break even", "Profit for 8 cycles straight"},
                             {"Cloud nine", "Serve 40 paying or free clients"},
                             {"Chart topper", "Lead the league at quarter end"},
                             {"In the black", "Hold $1,000k with no debt"},
                             {"Breakthrough", "Own 25 research nodes"},
                             {"High rollers", "Earn $100k sales per cycle"},
                             {"Team spirit", "Have 12 staff and 90 morale"},
                             {"Prism", "Launch in all 6 markets"},
                             {"Little giant", "Value your company at $10M"},
                             {"City legend", "Complete 12 deals"},
                             {"Prodigy", "Reach arcade mastery 5"},
                             {"Force of habit", "Train 50 models"},
                             {"Power house", "Build 600 GPU capacity"},
                             {"Crown", "Lead the league 6 times"},
                             {"Household name", "Build up 400 fame"},
                             {"New frontiers", "Advance any node in column 15"},
                             {"Publisher", "Reach 100 RP per cycle"},
                             {"Open heart", "Serve 60 open plan clients"},
                             {"Singularity", "Train a level 35 model"},
                             {"Network", "Own 150 research ranks"},
                             {"Empire", "Value your company at $50M"},
                             {"International", "Answer all 26 Press stories"},
                             {"The summit", "Reach the wealth goal"},
                             {"Port Ember", "Serve 500 clients"},
                             {"Grand design", "Master all 90 research nodes"}};
int badge_count(void) {
    return COUNT(list);
}
const char *badge_name(int b) {
    return list[b].title;
}
const char *badge_desc(int b) {
    return list[b].desc;
}
int badge_taken(int b) {
    return (g.badges[b / 24] >> (b % 24)) & 1;
}
int badge_met(int b) {
    int top = 0, open = 0;
    for (int i = 0; i < MARKETS; i++) {
        top = max(top, g.product[i].level);
        if (g.product[i].price == OPEN) open += s.active[i];
    }
    switch (b) {
    case 0:
        return s.released;
    case 1:
        return s.nodes >= 5;
    case 2:
        return s.staff >= 3;
    case 3:
        return g.story >= 2;
    case 4:
        return g.trust >= 90;
    case 5:
        return g.deals >= 2;
    case 6:
        return s.released >= 2;
    case 7:
        return g.xp[0] && g.xp[1] && g.xp[2];
    case 8:
        return s.cpu >= 100;
    case 9:
        return top >= 5;
    case 10:
        return g.fame >= 60;
    case 11:
        return g.profits >= 8;
    case 12:
        return s.clients >= 40;
    case 13:
        return g.lead > 0;
    case 14:
        return g.cash >= 1000 && !g.debt;
    case 15:
        return s.nodes >= 25;
    case 16:
        return s.gross >= 100;
    case 17:
        return s.staff >= 12 && g.morale >= 90;
    case 18:
        return s.released == 6;
    case 19:
        return s.valuation >= 10000;
    case 20:
        return g.deals >= 12;
    case 21:
        return prestige(0) >= 5 || prestige(1) >= 5 || prestige(2) >= 5;
    case 22:
        return g.trained >= 50;
    case 23:
        return s.cpu >= 600;
    case 24:
        return g.lead >= 6;
    case 25:
        return g.fame >= 400;
    case 26:
        for (int i = 84; i < 90; i++)
            if (owned(i)) return 1;
        return 0;
    case 27:
        return s.ideas >= 100;
    case 28:
        return open >= 60;
    case 29:
        return top == MAX_LEVEL;
    case 30:
        return s.stars >= 150;
    case 31:
        return s.valuation >= 50000;
    case 32:
        return g.story == 26;
    case 33:
        return g.won != 0;
    case 34:
        return s.clients >= 500;
    case 35:
        return s.stars == 270;
    }
    return 0;
}
void claim(int b) {
    if (badge_taken(b)) {
        message("Reward already collected");
        return;
    }
    if (!badge_met(b)) {
        message("Goal still in progress");
        return;
    }
    g.badges[b / 24] |= 1 << (b % 24);
    g.cash += 15 + b * 3;
    g.rp += 6 + b;
    g.fame += 3;
    message("Reward collected!");
    sfx(S_BONUS);
}
