#pragma once
#include "render.h"
#include "storage.h"
#include <sstream>
#include <iomanip>
string num(int n) {
    return std::to_string(n);
}
string fixedNum(float n, int d = 1) {
    std::ostringstream s;
    s << std::fixed << std::setprecision(d) << n;
    return s.str();
}
const Color amber = rgb(0xffba39), night = rgb(0x101923), snow = rgb(0xf8f4e8), sub = rgb(0xb4bfbe),
            sea = rgb(0x71e3cb);
const char *actions[] = {"Forward",       "Backward",       "Left",           "Right",
                         "Jump / Brake",  "Sprint",         "Crouch",         "Interact / Drive",
                         "Sandbox panel", "Reset position", "Lift implement", "Lower",
                         "Cab camera"};
string keyName(int k) {
    if (k >= 32 && k < 127 && k != 32)
        return string(1, char(k));
    switch (k) {
    case KEY_SPACE:
        return "Space";
    case KEY_LEFT_SHIFT:
        return "L Shift";
    case KEY_RIGHT_SHIFT:
        return "R Shift";
    case KEY_LEFT_CONTROL:
        return "L Ctrl";
    case KEY_RIGHT_CONTROL:
        return "R Ctrl";
    case KEY_TAB:
        return "Tab";
    case KEY_UP:
        return "Up";
    case KEY_DOWN:
        return "Down";
    case KEY_LEFT:
        return "Left";
    case KEY_RIGHT:
        return "Right";
    default:
        return "Key " + num(k);
    }
}
const int widths[] = {960, 1280, 1600, 1920}, heights[] = {540, 720, 900, 1080};
enum Screen { TITLE, PLAY, PAUSE, MAPS, JOBS, TRIALS, OPTIONS, KEYS, LAB, SAVE, LOAD, END, HOW, CONFIRM };
struct App {
    Renderer render;
    std::unique_ptr<Game> game;
    Font bold{}, body{};
    Screen screen = TITLE, parent = TITLE, backTo = TITLE;
    bool quit = false, active = false, skip = false, metrics = false;
    int binding = -1, tab = 0, pending = -1;
    Vector2 mouse{};
    float scale = 1, noticeTime = 0;
    string notice;
    void start() {
        bold = LoadFontEx("assets/Display.ttf", 108, nullptr, 0);
        body = LoadFontEx("assets/Body.ttf", 48, nullptr, 0);
        for (Font *font : {&bold, &body}) {
            GenTextureMipmaps(&font->texture);
            SetTextureFilter(font->texture, TEXTURE_FILTER_TRILINEAR);
        }
        render.start();
        game = std::make_unique<Game>();
        game->begin(0, 0);
        syncAudio();
    }
    void close() {
        game.reset();
        render.stop();
        UnloadFont(bold);
        UnloadFont(body);
        audio.stop();
    }
    void syncAudio() {
        audio.master = cfg.volume * .01f;
        audio.ambient = cfg.amb * .01f;
        audio.effects = cfg.fx * .01f;
    }
    void apply() {
        if (IsWindowFullscreen())
            ToggleFullscreen();
        if (IsWindowState(FLAG_BORDERLESS_WINDOWED_MODE))
            ToggleBorderlessWindowed();
        SetWindowSize(widths[cfg.res], heights[cfg.res]);
        int i = GetCurrentMonitor();
        SetWindowPosition(max(0, (GetMonitorWidth(i) - widths[cfg.res]) / 2),
                          max(0, (GetMonitorHeight(i) - heights[cfg.res]) / 2));
        if (cfg.window == 1)
            ToggleBorderlessWindowed();
        if (cfg.window == 2)
            ToggleFullscreen();
        if (cfg.vsync)
            SetWindowState(FLAG_VSYNC_HINT);
        else
            ClearWindowState(FLAG_VSYNC_HINT);
        SetTargetFPS(cfg.limit);
        syncAudio();
        storage::preferences();
    }
    void tell(string s) {
        notice = s;
        noticeTime = 2.6;
    }
    void go(Screen next) {
        bool play = next == PLAY;
        if (play) {
            DisableCursor();
            skip = true;
        } else if (screen == PLAY) {
            EnableCursor();
            audio.loop(ENGINE, 0);
            audio.loop(FLAME, 0);
        }
        screen = next;
        binding = -1;
        if (!play)
            audio.play(CLICK, audio.ear, .37f);
    }
    void begin(int mode, int i) {
        game = std::make_unique<Game>();
        game->begin(mode, i);
        active = true;
        go(PLAY);
        if (mode) {
            profile.last = -1;
            if (mode == 1)
                profile.mission = i;
            storage::preferences();
        }
    }
    void restart() {
        auto &s = game->state;
        int m = s.mode, i = m ? s.job : s.map;
        begin(m, i);
    }
    void save(int slot) {
        if (storage::save(*game, slot)) {
            tell("Saved to slot " + num(slot + 1));
            go(PLAY);
        } else
            tell("Could not save. Check disk permissions.");
    }
    void load(int slot) {
        auto fresh = storage::load(slot);
        if (!fresh) {
            tell("No valid save in this slot");
            return;
        }
        game = std::move(fresh);
        active = true;
        profile.last = slot;
        storage::preferences();
        go(PLAY);
        tell("Slot " + num(slot + 1) + " restored");
    }
    float width(const string &s, float size, bool title = false) {
        return MeasureTextEx(title ? bold : body, s.c_str(), size, title ? -.15f : .05f).x;
    }
    void text(float x, float y, string s, float size, Color c = snow, bool title = false, float align = 0) {
        DrawTextEx(title ? bold : body, s.c_str(), {x - align * width(s, size, title), y}, size,
                   title ? -.15f : .05f, c);
    }
    void rect(float x, float y, float w, float h, Color c) { DrawRectangleRec({x, y, w, h}, c); }
    bool hover(float x, float y, float w, float h) { return CheckCollisionPointRec(mouse, {x, y, w, h}); }
    bool clicked() { return IsMouseButtonPressed(MOUSE_LEFT_BUTTON); }
    bool button(float x, float y, float w, float h, string label, bool selected = false, bool enabled = true) {
        bool over = enabled && hover(x, y, w, h);
        Color bg = over || selected ? amber : Fade(rgb(0x293540), .95);
        rect(x, y, w, h, bg);
        text(x + 16, y + (h - 23) * .5f, label, 22,
             !enabled           ? Fade(sub, .42f)
             : over || selected ? night
                                : snow,
             true);
        if (over)
            text(x + w - 18, y + (h - 23) * .5f, ">", 23, night, true, 1);
        return over && clicked();
    }
    void stripes(float x, float y, int n) {
        for (int i = 0; i < n; i++)
            DrawRectanglePro({x + i * 10, y, 6, 16}, {}, 19, amber);
    }
    void logo(float x, float y) {
        for (int i = 0; i < 3; i++)
            DrawRectanglePro({x + i * 15, y, 11, i == 1 ? 24.f : 45.f}, {}, 18, amber);
        DrawRectanglePro({x + 5, y + 31, 11, 12}, {}, 18, amber);
    }
    void panel(string name, string category) {
        rect(-2000, -1000, 6000, 3000, Fade(night, .64f));
        rect(220, 52, 840, 616, Fade(night, .975));
        stripes(262, 93, 3);
        text(303, 89, category, 20, amber, true);
        text(257, 113, name, 48, snow, true);
        rect(258, 180, 762, 1, Fade(sub, .27f));
    }
    void title() {
        DrawRectangleGradientH(-500, -700, 1400, 2400, Fade(night, 1), Fade(night, 0));
        DrawRectangleGradientH(-40, -700, 610, 2400, Fade(night, .93f), Fade(night, 0));
        logo(87, 101);
        text(137, 107, "NORTH COAST   /   DEMOLITION CO.", 21, amber, true);
        text(66, 142, "RIVETFALL", 109, snow, true);
        rect(73, 266, 315, 1, Fade(sub, .55));
        const char *list[] = {"Continue", "Campaign", "Sandbox", "Challenges", "Settings", "Exit"};
        for (int i = 0; i < 6; i++) {
            int y = 293 + i * 51;
            bool on = hover(73, y, 315, 47);
            if (on)
                rect(73, y, 315, 47, amber);
            else
                rect(73, y + 46, 315, 1, Fade(sub, .15f));
            text(90, y + 8, list[i], 29, on ? night : snow, true);
            text(369, y + 12, on ? ">" : "0" + num(i + 1), 18, on ? night : sub, true, 1);
            if (on && clicked())
                switch (i) {
                case 0:
                    if (active)
                        go(PLAY);
                    else if (profile.last >= 0)
                        load(profile.last);
                    else
                        begin(1, profile.mission);
                    break;
                case 1:
                    go(JOBS);
                    break;
                case 2:
                    go(MAPS);
                    break;
                case 3:
                    go(TRIALS);
                    break;
                case 4:
                    parent = TITLE;
                    go(OPTIONS);
                    break;
                case 5:
                    quit = true;
                }
        }
        if (button(73, 635, 170, 39, "Field guide")) {
            parent = TITLE;
            go(HOW);
        }
        text(1207, 638, maps[game->state.map], 26, snow, true, 1);
        text(1207, 669, siteType[game->state.map], 16, amber, true, 1);
    }
    void back() {
        if (screen == PLAY) {
            go(PAUSE);
            return;
        }
        if (screen == PAUSE || screen == LAB) {
            go(PLAY);
            return;
        }
        if (screen == KEYS) {
            storage::preferences();
            go(OPTIONS);
            return;
        }
        if (screen == OPTIONS) {
            apply();
            go(parent);
            return;
        }
        if (screen == SAVE || screen == LOAD) {
            go(backTo);
            return;
        }
        if (screen == CONFIRM) {
            go(SAVE);
            return;
        }
        if (screen == HOW) {
            go(parent);
            return;
        }
        if (screen == END) {
            done();
            return;
        }
        go(TITLE);
    }
    void done() {
        active = false;
        game = std::make_unique<Game>();
        game->begin(0, 0);
        go(TITLE);
    }
    void pause() {
        panel("Paused", maps[game->state.map]);
        if (button(258, 205, 366, 55, "Resume", true))
            go(PLAY);
        if (button(258, 271, 366, 55, "Restart map"))
            restart();
        if (button(258, 337, 366, 55, "Settings")) {
            parent = PAUSE;
            go(OPTIONS);
        }
        if (button(258, 403, 366, 55, "Field guide")) {
            parent = PAUSE;
            go(HOW);
        }
        if (button(258, 469, 366, 55, "Main menu"))
            go(TITLE);
        if (button(258, 535, 366, 55, "Exit to desktop"))
            quit = true;
        if (!game->state.mode) {
            if (button(654, 205, 366, 55, "Sandbox controls"))
                go(LAB);
            if (button(654, 271, 366, 55, "Save world")) {
                backTo = PAUSE;
                go(SAVE);
            }
            if (button(654, 337, 366, 55, "Load world")) {
                backTo = PAUSE;
                go(LOAD);
            }
        }
        text(656, 467, "VOXELS REMOVED", 19, amber, true);
        text(656, 492, num(game->destroyed), 42, snow, true);
        text(656, 552, num(game->collapsed) + " detached   /   " + num(game->uses) + " actions", 19, sub);
        text(258, 617, "Save your sandbox before leaving the game or starting a new map.", 18, sub);
    }
    string record(Goal g, int n) {
        if (g == MINIMUM)
            return num(n) + " actions";
        if (g == SCORE)
            return num(n) + " voxels";
        return fixedNum(n * .01f, 2) + " s";
    }
    void selection() {
        int mode = screen == MAPS ? 0 : screen == JOBS ? 1 : 2;
        panel(mode == 0   ? "Choose a site"
              : mode == 1 ? "Contracts"
                          : "Time trials",
              mode == 0   ? "SANDBOX"
              : mode == 1 ? "CAMPAIGN"
                          : "CHALLENGES");
        for (int i = 0; i < (mode == 2 ? CHALLENGES : 5); i++) {
            int y = 193 + i * 66;
            bool locked = mode == 1 && profile.unlocked <= i;
            bool over = hover(258, y, 764, 61) && !locked;
            rect(258, y, 764, 61, over ? rgb(0x3c494e) : rgb(0x202d38));
            if (over)
                rect(258, y, 4, 61, amber);
            const Job &j = mode == 2 ? challenges[i] : campaign[i];
            text(276, y + 17, "0" + num(i + 1), 22, locked ? sub : amber, true);
            text(327, y + 4, mode ? j.name : maps[i], 24, locked ? sub : snow, true);
            text(327, y + 33, mode ? j.brief : siteType[i], 17, sub);
            string info = locked                            ? "Locked"
                          : mode == 2 && profile.records[i] ? "Best   " + record(j.goal, profile.records[i])
                          : mode                            ? maps[j.map]
                                                            : "Open";
            text(1001, y + 17, info, 18, locked ? sub : sea, false, 1);
            if (over && clicked()) {
                begin(mode, i);
                return;
            }
        }
        if (mode == 0 && button(832, 604, 190, 41, "Load world")) {
            backTo = MAPS;
            go(LOAD);
        }
        if (button(258, 604, 145, 41, "Back"))
            go(TITLE);
    }
    int row(int x, int y, int w, string key, string value) {
        bool over = hover(x, y, w, 40);
        rect(x, y, w, 40, over ? rgb(0x334455) : rgb(0x202d38));
        text(x + 12, y + 9, key, 18);
        text(x + w - 12, y + 8, value, 19, amber, true, 1);
        if (!over)
            return 0;
        if (IsMouseButtonPressed(MOUSE_RIGHT_BUTTON) || GetMouseWheelMove() < 0)
            return -1;
        return clicked() || GetMouseWheelMove() > 0 ? 1 : 0;
    }
    void adjust(int &v, int dir, int lo, int hi, int step = 1) {
        if (dir) {
            v += dir * step;
            if (v > hi)
                v = lo;
            if (v < lo)
                v = hi;
        }
    }
    void settings() {
        panel("Settings", "PREFERENCES");
        for (int i = 0; i < 3; i++)
            if (button(258 + 257 * i, 193, 249, 43,
                       i == 0   ? "Graphics"
                       : i == 1 ? "Audio & camera"
                                : "Key bindings",
                       tab == i)) {
                if (i == 2) {
                    go(KEYS);
                    return;
                }
                tab = i;
            }
        int i = 0;
        auto opt = [&](string name, int &v, int lo, int hi, int step = 1, string desc = "") {
            int j = i++;
            int dir = row(258 + (j / 7) * 387, 251 + (j % 7) * 46, 377, name, desc.empty() ? num(v) : desc);
            adjust(v, dir, lo, hi, step);
            return dir;
        };
        auto toggle = [&](string name, int &v) { opt(name, v, 0, 1, 1, v ? "On" : "Off"); };
        if (tab == 0) {
            const char *presets[] = {"Economy", "Balanced", "High"},
                       *modes[] = {"Windowed", "Borderless", "Fullscreen"}, *shadow[] = {"Off", "1024", "2048"};
            opt("Resolution", cfg.res, 0, 3, 1, num(widths[cfg.res]) + " x " + num(heights[cfg.res]));
            opt("Window", cfg.window, 0, 2, 1, modes[cfg.window]);
            if (opt("Graphics preset", cfg.preset, 0, 2, 1, presets[cfg.preset])) {
                cfg.shadow = cfg.preset;
                cfg.scale = cfg.preset ? 100 : 65;
                cfg.particles = 300 + 500 * cfg.preset;
                cfg.distance = 160 + 80 * cfg.preset;
                cfg.detail = cfg.preset != 0;
                cfg.debris = 12 + 16 * cfg.preset;
            }
            opt("Render distance", cfg.distance, 100, 340, 20);
            opt("Shadow map", cfg.shadow, 0, 2, 1, shadow[cfg.shadow]);
            opt("Render scale", cfg.scale, 50, 120, 5, num(cfg.scale) + "%");
            toggle("Vertical sync", cfg.vsync);
            opt("Frame limit", cfg.limit, 30, 180, 30);
            opt("Particle budget", cfg.particles, 100, 2000, 100);
            opt("Debris lifetime", cfg.debris, 4, 64, 4, num(cfg.debris) + " s");
            opt("Physics rate", cfg.detail, 0, 1, 1, cfg.detail ? "90 Hz" : "60 Hz");
        } else {
            opt("Master volume", cfg.volume, 0, 100, 4);
            opt("Effects", cfg.fx, 0, 100, 5);
            opt("Environment", cfg.amb, 0, 100, 5);
            opt("Mouse sensitivity", cfg.sense, 1, 32);
            opt("Vertical FOV", cfg.fov, 52, 104, 2);
            toggle("Camera shake", cfg.shake);
            syncAudio();
        }
        text(258, 577, "Left / right click or scroll to adjust. Apply to change the display.", 17, sub);
        if (button(258, 608, 190, 40, "Apply & return", true))
            back();
        if (button(836, 608, 184, 40, "Defaults"))
            cfg = Settings{};
    }
    void keys() {
        panel("Key bindings", "CONTROLS");
        if (binding >= 0) {
            int k = GetKeyPressed();
            if (k == KEY_ESCAPE)
                binding = -1;
            else if (k > 0 && !(k >= KEY_ONE && k <= KEY_EIGHT) && k != KEY_F3 && k != KEY_F5 && k != KEY_F9) {
                for (int i = 0; i < 13; i++)
                    if (cfg.keys[i] == k)
                        std::swap(cfg.keys[i], cfg.keys[binding]);
                cfg.keys[binding] = k;
                binding = -1;
            }
        }
        for (int i = 0; i < 13; i++)
            if (row(258 + (i / 7) * 387, 204 + i % 7 * 52, 377, actions[i],
                    i == binding ? "Press a key" : keyName(cfg.keys[i])))
                binding = i;
        if (button(258, 607, 180, 40, "Back"))
            back();
        if (button(830, 607, 190, 40, "Reset keys")) {
            Settings s;
            std::copy_n(s.keys, 13, cfg.keys);
        }
    }
    void lab() {
        auto &p = *game;
        auto &s = p.state;
        panel("Sandbox", "WORLD CONTROLS");
        for (int i = 0; i < 10; i++) {
            int x = 258 + (i / 5) * 190, y = 207 + i % 5 * 54;
            if (button(x, y, 182, 47,
                       i < 7    ? fleet[i].name
                       : i == 7 ? "Crate"
                       : i == 8 ? "Barrel"
                                : "Freight case")) {
                V pos = p.pl.foot() + forward(p.pl.yaw) * (i < 7 ? 22 : 11);
                auto h = p.grid.ray(pos + up * 12, up * -1, 24);
                if (!h.ok || pos.x < 9 || pos.x > 247 || pos.z < 9 || pos.z > 247) {
                    tell("Face an open patch of ground");
                    return;
                }
                pos.y = h.p.y + .17f;
                if (i < 7)
                    p.vehicle(i, pos, p.pl.yaw);
                else
                    p.prop(pos, i == 7 ? CRATE : i == 8 ? BARREL : CARGO);
                go(PLAY);
                return;
            }
        }
        int x = 655, dir;
        dir = row(x, 207, 365, "Gravity", fixedNum(s.gravity * .25f) + " m/s2");
        if (dir) {
            s.gravity += dir * 5;
            if (s.gravity > 80)
                s.gravity = 0;
            if (s.gravity < 0)
                s.gravity = 80;
        }
        dir = row(x, 253, 365, "Simulation speed", fixedNum(s.speed, 2) + "x");
        if (dir) {
            s.speed += dir * .25f;
            if (s.speed > 2)
                s.speed = .25;
            if (s.speed < .25)
                s.speed = 2;
        }
        if (row(x, 299, 365, "Freeze physics", s.frozen ? "On" : "Off"))
            s.frozen = !s.frozen;
        if (row(x, 345, 365, "Fire spread", s.spread ? "On" : "Off"))
            s.spread = !s.spread;
        if (row(x, 391, 365, "Launcher", s.infinite ? "Unlimited" : num(s.ammo))) {
            s.infinite = !s.infinite;
            if (!s.infinite)
                s.ammo = 12;
        }
        const char *weather[] = {"Clear", "Fog", "Rain"};
        adjust(s.weather, row(x, 437, 365, "Weather", weather[s.weather]), 0, 2);
        adjust(s.hour, row(x, 483, 365, "Time", num(s.hour) + ":00"), 0, 23);
        text(258, 495, "Face open ground before spawning.", 17, sub);
        if (button(258, 570, 175, 48, "Resume", true))
            go(PLAY);
        if (button(450, 570, 175, 48, "Save")) {
            backTo = LAB;
            go(SAVE);
        }
        if (button(643, 570, 175, 48, "Load")) {
            backTo = LAB;
            go(LOAD);
        }
        if (button(836, 570, 184, 48, "Reset map"))
            restart();
    }
    void slots() {
        panel(screen == LOAD ? "Load world" : "Save world", "LOCAL STORAGE");
        if (screen == CONFIRM) {
            text(258, 231, "Replace the current save in slot " + num(pending + 1) + "?", 24);
            if (button(258, 319, 214, 46, "Overwrite"))
                save(pending);
            if (button(482, 319, 214, 46, "Cancel"))
                back();
            return;
        }
        for (int i = 0; i < 3; i++) {
            bool occupied = storage::exists(i);
            if (button(258, 205 + i * 92, 764, 78,
                       "0" + num(i + 1) + "      /      " + (occupied ? "Saved world" : "Empty"), false,
                       occupied || screen == SAVE)) {
                if (screen == LOAD)
                    load(i);
                else if (occupied) {
                    pending = i;
                    go(CONFIRM);
                } else
                    save(i);
                return;
            }
        }
        if (button(258, 600, 145, 42, "Back"))
            back();
    }
    void guide() {
        panel("Field guide", "RIVETFALL");
        const char *a[] = {"WASD   Move    /    Mouse   Look",
                           "Shift   Sprint    /    Ctrl   Crouch",
                           "Space   Jump or brake",
                           "E   Collect, enter or exit",
                           "R   Return to starting point",
                           "Tab   Sandbox controls",
                           "F5 / F9   Save or load slots",
                           "1 - 8 or wheel   Select tool",
                           "Left mouse   Use selected tool",
                           "F / Q   Raise or lower attachment",
                           "Mouse buttons   Extend or retract",
                           "C   Cab camera    /    F3   Stats"};
        const char *b[] = {
            "01   Hammer    /    Break weak walls",     "02   Saw    /    Slice a vertical slot",
            "03   Drill    /    Bore through concrete", "04   Launcher    /    Blast an opening",
            "05   Cutter    /    Hold steady on steel", "06   Extinguisher    /    Sweep flames",
            "07   Build    /    Click two surfaces",    "08   Grab    /    Hold to lift, right to toss",
            "Cut every support to bring a roof down.",  "Blue cargo needs a vehicle. Slide the",
            "forks under the case before lifting.",     "Red drums explode when struck."};
        for (int i = 0; i < 12; i++) {
            text(258, 199 + i * 32, a[i], 18, snow);
            text(643, 199 + i * 32, b[i], 18, i < 8 ? amber : sub);
        }
        if (button(258, 607, 160, 41, "Back"))
            back();
    }
    void result() {
        auto &g = *game;
        panel(g.result > 0 ? "Contract complete" : "Contract failed", g.job().name);
        text(258, 222,
             g.result > 0 ? g.newBest ? "NEW LOCAL RECORD" : "SITE REPORT"
                          : "Try a different route or approach.",
             24, amber, true);
        text(258, 271, num(g.destroyed) + " voxels removed     /     " + num(g.collapsed) + " detached", 25);
        text(258, 321, fixedNum(g.elapsed, 2) + " seconds     /     " + num(g.uses) + " tool actions", 25);
        if (g.state.mode == 1 && g.result > 0 && g.state.job + 1 < CAMPAIGNS &&
            button(258, 433, 360, 58, "Next contract", true)) {
            begin(1, g.state.job + 1);
            return;
        }
        if (button(258, 503, 360, 58, "Retry"))
            restart();
        if (button(258, 573, 360, 58, "Main menu"))
            done();
    }
};
