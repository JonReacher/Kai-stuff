#include "session.h"
#include "tests.h"
void verify(Session &app) {
    auto &p = *app.game;
    auto capture = [&](const char *name) {
        app.frame(1.f / 60, true);
        TakeScreenshot(name);
    };
    capture("menu.png");
    app.screen = PLAY;
    app.active = true;
    capture("start.png");
    app.screen = LAB;
    capture("controls.png");
    app.screen = PLAY;
    for (int setting : {1, 0, 2}) {
        if (setting == 2) {
            SetWindowSize(1920, 1080);
            PollInputEvents();
        }
        cfg.shadow = setting == 0 ? 0 : 1;
        cfg.scale = setting ? 100 : 65;
        for (int scene = 0; scene < 2; scene++) {
            if (scene && setting == 1) {
                double start = stamp();
                for (int a : {42, 67})
                    for (int b : {178, 199})
                        p.cut({float(a), 12, float(b)}, 3, 1);
                for (int i = 0; i < 15; i++)
                    p.triggerExplosion({float(27 + i * 5), float(11 + i % 3 * 5), 160});
                p.flush();
                printf("Burst of 15 overlapping explosions and support cuts including upload %.2f ms\n",
                       (stamp() - start) * 1000);
                capture("break.png");
            }
            if (setting != 1 && !scene)
                continue;
            app.frame(.016, true);
            vector<double> time;
            for (int j = 0; j < 30; j++) {
                double t = stamp();
                p.tick(1.f / 60, {}, {}, false, false, false);
                app.frame(1.f / 60, true);
                time.push_back((stamp() - t) * 1000);
            }
            double sum = 0;
            for (auto a : time)
                sum += a;
            std::sort(time.begin(), time.end());
            printf("BENCH %d x %d shadows=%d n=%d removed=%d detached=%d bodies=%zu %.1f fps mean=%.2f ms "
                   "p95=%.2f ms\n",
                   app.render.frame.texture.width, app.render.frame.texture.height, cfg.shadow,
                   int(time.size()), p.destroyed, p.collapsed, p.loose.size(), 30000 / sum, sum / time.size(),
                   time[28]);
            fflush(stdout);
        }
    }
}
int main(int argc, char **argv) {
    try {
        bool self = argc > 1 && string(argv[1]) == "--test", bench = argc > 1 && string(argv[1]) == "--verify";
        ChangeDirectory(GetApplicationDirectory());
        if (self || bench) {
            freopen(self ? "tests.log" : "verify.log", "w", stdout);
            setvbuf(stdout, nullptr, _IONBF, 0);
        }
        if (self) {
            simulationTests();
            return 0;
        }
        storage::setup(bench);
        if (!bench)
            storage::restore();
        SetConfigFlags(FLAG_WINDOW_RESIZABLE | ((!bench && cfg.vsync) ? FLAG_VSYNC_HINT : 0));
        InitWindow(widths[cfg.res], heights[cfg.res], "Rivetfall  |  North Coast Demolition");
        if (!IsWindowReady())
            return 1;
        SetWindowMinSize(800, 450);
        SetExitKey(KEY_NULL);
        if (!bench)
            audio.start();
        Session app;
        app.start();
        if (bench) {
            SetTargetFPS(0);
            verify(app);
        } else {
            app.apply();
            while (!WindowShouldClose() && !app.quit)
                app.frame(std::clamp(GetFrameTime(), .001f, .08f));
            storage::preferences();
        }
        app.close();
        CloseWindow();
    } catch (std::exception &e) {
        printf("FAIL %s\n", e.what());
        return 1;
    }
}
