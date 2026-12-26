#pragma once
#include "ui.h"
struct Session : App {
    float offsetX = 0, offsetY = 0;

    void control(float dt) {
        auto &p = *game;
        auto &s = p.state;
        if (IsKeyPressed(KEY_F3))
            metrics = !metrics;
        if (!s.mode) {
            if (IsKeyPressed(cfg.keys[8])) {
                go(LAB);
                return;
            }
            if (IsKeyPressed(KEY_F5) || IsKeyPressed(KEY_F9)) {
                backTo = PLAY;
                go(IsKeyPressed(KEY_F5) ? SAVE : LOAD);
                return;
            }
        }
        auto delta = GetMouseDelta();
        if (!skip) {
            p.pl.yaw += delta.x * cfg.sense * .000235f;
            p.pl.pitch = std::clamp(p.pl.pitch - delta.y * cfg.sense * .000235f, -1.51f, 1.51f);
        }
        skip = false;
        if (IsKeyPressed(cfg.keys[9])) {
            if (p.drive) {
                p.drive->body->move(p.spawn + V{10, 5, 0});
                p.drive->body->speed({});
            } else
                p.pl.spawn(p, p.spawn + up * 4);
        }
        if (IsKeyPressed(cfg.keys[7])) {
            if (p.drive)
                p.ride(nullptr);
            else if (!p.collect()) {
                if (auto *v = p.nearCar())
                    p.ride(v);
            }
        }
        if (p.drive && IsKeyPressed(cfg.keys[12])) {
            p.cab = !p.cab;
            p.pl.yaw = 0;
            p.pl.pitch = p.cab ? -.08f : -.27f;
        }
        bool use = IsMouseButtonDown(MOUSE_LEFT_BUTTON), tap = IsMouseButtonPressed(MOUSE_LEFT_BUTTON),
             alt = IsMouseButtonPressed(MOUSE_RIGHT_BUTTON);
        if (!p.drive) {
            float wheel = GetMouseWheelMove();
            if (wheel)
                p.switchTool(s.tool + (wheel > 0 ? -1 : 1));
            for (int i = 0; i < 8; i++)
                if (IsKeyPressed(KEY_ONE + i))
                    p.switchTool(i);
        }
        auto down = [](int i) { return float(IsKeyDown(cfg.keys[i])); };
        Input in{down(0) - down(1), down(3) - down(2), IsKeyPressed(cfg.keys[4]), bool(down(5)), bool(down(6))};
        Drive d{in.f, in.r, down(10) - down(11), float(use) - IsMouseButtonDown(MOUSE_RIGHT_BUTTON),
                bool(down(4))};
        float t = dt * s.speed;
        // Subdivide long frames for stable traction and predictable tool cadence.
        int steps = max(1, int(ceil(t * 65)));
        for (int i = 0; i < steps; i++) {
            p.tick(t / steps, in, d, use || tap, tap, alt);
            tap = alt = in.jump = false;
        }
        p.updateJob(dt);
        if (p.result) {
            storage::preferences();
            go(END);
        }
    }
    void pin(V target, string label, Color c) {
        auto &cam = render.cam;
        V f = norm(cam.target - cam.position), d = target - cam.position;
        V side = norm(cross(f, up)), top = cross(side, f);
        float z = dot(d, f);
        float k = GetScreenHeight() * .5f / scale / tanf(cam.fovy * .5f * DEG2RAD) / max(1.f, z);
        float x = 640 + dot(d, side) * k, y = 360 - dot(d, top) * k;
        if (z <= 0) {
            x = dot(d, side) > 0 ? 1200 : 80;
            y = 346;
        }
        x = std::clamp(x, 83.f, 1197.f);
        y = std::clamp(y, 114.f, 579.f);
        DrawRectanglePro({x, y, 16, 16}, {8, 8}, 45, night);
        DrawRectanglePro({x, y, 10, 10}, {5, 5}, 45, c);
        string msg = label + "   " + num(int(len(d) * .25)) + "m";
        float w = width(msg, 16) + 20;
        rect(x - w / 2, y - 39, w, 25, Fade(night, .84));
        text(x, y - 36, msg, 16, c, false, .5);
    }
    void hud() {
        Game &p = *game;
        auto &s = p.state;
        if (!p.drive) {
            for (int i = 0; i < 4; i++) {
                Vector2 a = Vector2Rotate({0, 5}, i * PI * .5f), b = Vector2Rotate({0, 10}, i * PI * .5f);
                DrawLineEx({640 + a.x, 360 + a.y}, {640 + b.x, 360 + b.y}, 3, Fade(night, .76));
                DrawLineEx({640 + a.x, 360 + a.y}, {640 + b.x, 360 + b.y}, 1.6, p.hitFlash > 0 ? amber : WHITE);
            }
            if (p.heat > 0)
                DrawRing({640, 360}, 14, 17, 0, 360 * sat(p.heat / .62f), 36, amber);
        }
        string title = p.drive ? fleet[p.drive->id].name : names[s.tool];
        string badge = p.drive ? num(int(len(p.drive->body->vel()) * .9f)) + " km/h" : "0" + num(s.tool + 1);
        float bw = p.drive ? 83 : 49, w = bw + width(title, 26, true) + 37;
        rect(39, 630, w, 49, Fade(night, .88));
        rect(39, 630, bw, 49, amber);
        text(39 + bw * .5, 642, badge, 22, night, true, .5);
        text(55 + bw, 640, title, 26, snow, true);
        if (p.drive) {
            rect(39, 681, w * p.drive->hp / 100, 4, sea);
            string extra = "";
            if (p.drive->tool)
                extra = keyName(cfg.keys[10]) + " / " + keyName(cfg.keys[11]) + "   Lift   ";
            if (p.drive->id == 3)
                extra += "LMB / RMB   Reach   ";
            text(1235, 649, extra + keyName(cfg.keys[12]) + "   Camera     " + keyName(cfg.keys[7]) + "   Exit",
                 19, snow, false, 1);
        } else if (s.tool == LAUNCHER) {
            rect(43 + w, 630, 86, 49, Fade(night, .85));
            text(86 + w, 641, s.infinite ? "INF" : num(s.ammo), 24, amber, true, .5);
        }
        string prompt;
        if (!p.drive) {
            auto *v = p.nearCar();
            if (v)
                prompt = keyName(cfg.keys[7]) + "    Drive " + fleet[v->id].name;
            if (p.placing)
                prompt = "Place second anchor    /    RMB  Cancel";
            if (p.grab)
                prompt = "RMB    Throw";
            if (p.aim.ok && p.aim.d < 14 && !p.grab && !p.placing) {
                rect(594, 388, 92, 25, Fade(night, .7f));
                text(640, 392, types[type(p.aim.m)], 16, WHITE, false, .5);
            }
        }
        if (s.mode) {
            Goal g = p.job().goal;
            string info = p.job().brief, status;
            if (g == SPRINT || g == COLLECT || g == SLALOM) {
                int n = 0;
                for (auto &m : p.targets)
                    if (!m.done) {
                        pin(m.p, g == SLALOM ? "Gate" : "Radio", amber);
                        n++;
                        if (!p.drive && len(m.p - p.here()) < 9 && g != SLALOM)
                            prompt = keyName(cfg.keys[7]) + "    Take radio";
                    }
                if (!n && g != SLALOM) {
                    info = "Return to the marked exit.";
                    pin(p.exit, "Exit", sea);
                }
                status = num(int(p.targets.size()) - n) + " / " + num(p.targets.size());
            }
            if (g == MOVE) {
                if (auto *c = p.cargo())
                    pin(c->pos(), "Cargo", amber);
                pin(p.exit, "Drop", sea);
            }
            if (g == DEMOLISH || g == SAFE || g == MINIMUM) {
                pin({55, 29, 190}, "Lookout", amber);
                status = num(int(100 * (1 - p.remaining / float(max(p.original, 1))))) + "%";
            }
            if (g == SCORE)
                status = num(p.destroyed) + " voxels";
            if (g == MINIMUM)
                status = num(p.uses) + " actions";
            rect(36, 33, max(347.f, width(info, 18) + 41), 78, Fade(night, .84));
            rect(36, 33, 4, 78, amber);
            text(55, 40, string(p.job().name) + "     " + status, 25, amber, true);
            text(55, 77, info, 18, snow);
            if (p.job().seconds) {
                rect(1094, 33, 150, 52, Fade(night, .88));
                text(1169, 42, p.started ? fixedNum(max(0.f, p.left())) + " s" : "Planning", 29,
                     p.left() < 10 ? ORANGE : snow, true, .5);
            }
        } else {
            string hint = s.frozen ? "FROZEN  /  " : "";
            hint += keyName(cfg.keys[8]) + "    Sandbox";
            if (!p.drive)
                rect(1045, 630, 196, 49, Fade(night, .75f));
            if (!p.drive)
                text(1148, 642, hint, 20, snow, true, .5);
        }
        if (p.messageTime > 0)
            prompt = p.message;
        if (prompt.size()) {
            float a = width(prompt, 20);
            rect(619 - a * .5, 518, a + 42, 40, Fade(night, .85f));
            text(640, 526, prompt, 20, snow, false, .5);
        }
        if (metrics) {
            rect(35, 126, 330, 39, Fade(night, .82));
            text(48, 135,
                 num(GetFPS()) + " FPS    /    " + num(render.triangles) + " tris    /    " +
                     num(p.loose.size()) + " bodies",
                 17, sea);
        }
    }
    void frame(float dt, bool demo = false) {
        noticeTime -= dt;
        if (!demo) {
            if (IsKeyPressed(KEY_ESCAPE) && binding < 0)
                back();
            else if (screen == PLAY) {
                if (!IsWindowFocused() || IsWindowMinimized())
                    go(PAUSE);
                else
                    control(dt);
            } else if (screen == LAB && IsKeyPressed(cfg.keys[8]))
                go(PLAY);
        }
        bool titleCam = screen == TITLE || screen == JOBS || screen == MAPS || screen == TRIALS ||
                        (!active && screen != PLAY && screen != END);
        if (screen != PLAY)
            audio.loop(WIND, .21);
        render.render(*game, titleCam, dt);
        BeginDrawing();
        ClearBackground(night);
        render.present();
        scale = min(GetScreenWidth() / 1280.f, GetScreenHeight() / 720.f);
        offsetX = GetScreenWidth() * .5f - 640 * scale;
        offsetY = GetScreenHeight() * .5f - 360 * scale;
        Camera2D view{{offsetX, offsetY}, {}, 0, scale};
        BeginMode2D(view);
        mouse = GetScreenToWorld2D(GetMousePosition(), view);
        switch (screen) {
        case TITLE:
            title();
            break;
        case PAUSE:
            pause();
            break;
        case PLAY:
            hud();
            break;
        case MAPS:
        case JOBS:
        case TRIALS:
            selection();
            break;
        case OPTIONS:
            settings();
            break;
        case KEYS:
            keys();
            break;
        case LAB:
            lab();
            break;
        case END:
            result();
            break;
        case HOW:
            guide();
            break;
        case SAVE:
        case LOAD:
        case CONFIRM:
            slots();
            break;
        }
        if (noticeTime > 0) {
            rect(410, 567, 460, 46, night);
            text(640, 578, notice, 20, amber, false, .5);
        }
        EndMode2D();
        EndDrawing();
    }
};
