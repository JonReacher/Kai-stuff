#pragma once
#include "models.h"
#include "jobs.h"
#include "shaders.h"
struct Renderer {
    Shader shader{}, sky{};
    Material terrain{};
    RenderTexture2D depth{}, frame{};
    int mapSize = 0;
    Camera cam{};
    float clock = 0, day = 1;
    V sun{}, mist{};
    void start() {
        shader = LoadShaderFromMemory(vert, frag);
        sky = LoadShaderFromMemory(nullptr, skyFrag);
        terrain = LoadMaterialDefault();
        terrain.shader = shader;
    }
    void stop() {
        if (depth.id)
            UnloadRenderTexture(depth);
        if (frame.id)
            UnloadRenderTexture(frame);
        UnloadShader(shader);
        UnloadShader(sky);
        MemFree(terrain.maps);
    }
    void set(Shader s, const char *key, V v) {
        SetShaderValue(s, GetShaderLocation(s, key), &v, SHADER_UNIFORM_VEC3);
    }
    void number(Shader s, const char *key, float x) {
        SetShaderValue(s, GetShaderLocation(s, key), &x, SHADER_UNIFORM_FLOAT);
    }
    void flag(const char *key, int x) {
        SetShaderValue(shader, GetShaderLocation(shader, key), &x, SHADER_UNIFORM_INT);
    }
    void camera(Play &p, bool menu) {
        V pos = p.pl.eye(), dir = p.pl.look();
        if (menu) {
            float a = .29f + sinf(clock * .106f) * .12f;
            pos = {138 + 37 * sinf(a), 34 + 3 * sinf(clock * .15f), 202 + 20 * cosf(a)};
            dir = norm(V{47, 22, 127} - pos);
        } else if (p.drive) {
            auto &c = *p.drive;
            dir = forward(c.angle() + p.pl.yaw) * cosf(p.pl.pitch) + up * sinf(p.pl.pitch);
            pos = c.body->pos() + up * 6;
            auto hit = p.grid.ray(pos, dir * -1, 31);
            pos -= dir * (hit.ok ? max(1.f, hit.d - 1) : 31);
            if (p.cab) {
                pos = c.body->local({0, c.id == 6 ? 3.35f : 4.65f,
                                     c.id == 5   ? -8.8f
                                     : c.id == 1 ? -8.f
                                                 : -4.7f});
            }
        } else
            pos.y += sinf(p.pl.bob * 2) * .085f;
        if (!menu && cfg.shake)
            pos += jitter(p.fx.shake * .39f);
        cam = {pos, pos + dir, up, menu ? 51.f : float(cfg.fov), CAMERA_PERSPECTIVE};
    }
    void skybox(int w, int h) {
        V d = norm(cam.target - cam.position), s = norm(cross(d, up));
        float y = tanf(cam.fovy * .5f * DEG2RAD);
        set(sky, "look", d);
        set(sky, "side", s * (float(w) / h * y));
        set(sky, "top", cross(s, d) * y);
        Vector2 size{float(w), float(h)};
        SetShaderValue(sky, GetShaderLocation(sky, "size"), &size, SHADER_UNIFORM_VEC2);
        BeginShaderMode(sky);
        DrawRectangle(0, 0, w, h, WHITE);
        EndShaderMode();
    }
    int triangles = 0;
    unsigned revision = 0;
    const Game *previous = nullptr;
    V lastSun{};
    float lastUpdate = -1;
    vector<V> snapshot;
    // Reuse the sun texture when the scene is still. Camera motion alone
    // cannot move world-space shadows. Include angular motion in the key.
    bool shadowChanged(Game &p) {
        bool force = previous != &p || lastSun != sun || revision != p.revision;
        if (!force && cfg.shadow == 1 && clock - lastUpdate < .085f)
            return false;
        vector<V> next;
        auto include = [&](Body &b) {
            next.push_back(b.pos());
            next.push_back(b.dir({0, 0, 5}));
        };
        for (auto &b : p.loose)
            include(*b);
        for (auto &c : p.cars) {
            include(*c->body);
            if (c->tool)
                include(*c->tool);
        }
        if (!force && snapshot.size() == next.size()) {
            bool moved = false;
            for (size_t i = 0; i < next.size(); i++)
                if (len(next[i] - snapshot[i]) > .09f) {
                    moved = true;
                    break;
                }
            if (!moved)
                return false;
        }
        previous = &p;
        revision = p.revision;
        lastSun = sun;
        lastUpdate = clock;
        snapshot = std::move(next);
        return true;
    }
    void landmarks(Game &p) {
        if (!p.state.mode)
            return;
        auto g = p.job().goal;
        auto zone = [](V center, float r, Byte m) {
            for (int j = 0; j < 24; j++) {
                V a = center + forward(j * 2 * PI / 24) * r;
                a.y = 8.18f;
                DrawCube(a, 1.4, .31, 1.4, color(m));
            }
        };
        if (g == MOVE)
            zone(p.exit, 10, Gold);
        if (g == SLALOM) {
            for (auto &m : p.targets)
                if (!m.done)
                    zone(m.p, 10, Gold);
        }
        if (g == SPRINT || g == COLLECT) {
            if (p.complete())
                zone(p.exit, 10, Teal);
            for (auto &a : p.targets)
                if (!a.done) {
                    V v = a.p;
                    orient(v, QuaternionIdentity());
                    block(0, -2.55, 0, 3, .9, 3, Ink);
                    block(0, -.8, 0, 2.4, 2.7, 1.6, Gold);
                    block(0, -.8, 0, 2.6, 1.8, 1.73, Iron);
                    block(.64, 1.28, 0, .16, 2.4, .16, Steel);
                    block(0, -.4, .9, 1.62, .66, .12, Light);
                    block(-.74, .69, 0, .65, .32, .65, Red);
                    rlPopMatrix();
                }
        }
    }

    void scene(Game &p, bool shadows) {
        BeginMode3D(cam);
        flag("depthPass", shadows);
        flag("props", 0);
        if (!shadows && mapSize) {
            rlActiveTextureSlot(10);
            rlEnableTexture(depth.texture.id);
            rlActiveTextureSlot(0);
            flag("shadowMap", 10);
        }
        V f = norm(cam.target - cam.position), r = norm(cross(f, up)), u = cross(r, f);
        float vy = tanf(cam.fovy * DEG2RAD * .5f), vx = vy * frame.texture.width / frame.texture.height;
        for (int k = 0; k < COUNT; k++) {
            auto &mesh = p.chunks[k].mesh;
            if (!mesh.vaoId)
                continue;
            V d = origin(k).v() + V{8, 8, 8} - cam.position;
            float a = dot(f, d);
            if (!shadows && (a < -14 || a > cfg.distance || abs(dot(r, d)) > a * vx + 14 * (1 + vx) ||
                             abs(dot(u, d)) > a * vy + 14 * (1 + vy)))
                continue;
            DrawMesh(mesh, terrain, MatrixIdentity());
            if (!shadows)
                triangles += mesh.triangleCount;
        }
        flag("props", 1);
        BeginShaderMode(shader);
        for (auto &b : p.loose)
            if (len(b->pos() - cam.position) < cfg.distance + 16)
                drawBody(*b);
        for (auto &v : p.cars)
            drawCar(*v);
        landmarks(p);
        EndShaderMode();
        if (!shadows) {
            for (auto &b : p.fx.bits) {
                float t = b.life / b.initial;
                auto c = b.style == 1 ? Fade(b.c, .38f * t) : b.c;
                float s = b.size * (b.style == 1 ? 1 : sat(t * 4));
                DrawCube(b.p, s, s, s, c);
            }
            for (auto &fire : p.fires) {
                V q = fire.p.v() + V{.5, 1, .5};
                float t = 1.5 + sinf(clock * 14 + q.x + q.z) * .6;
                DrawCube(q, 1.48, t * 1.7, 1.48, ORANGE);
                DrawCube(q + up * t, 1, t, 1, YELLOW);
            }
            if (p.placing && p.aim.ok) {
                beam(p.anchor, p.aim.prev.v(), .2, .2, Gold);
            }
            if (p.grab)
                DrawLine3D(p.pl.eye() - up + right(p.pl.yaw), p.grab->pos(), SKYBLUE);
            if (p.state.weather == 2)
                for (int i = 0; i < 580; i++) {
                    V a = cam.position + jitter(38);
                    DrawLine3D(a, a + V{-.3f, 2, 0}, Fade(WHITE, .41));
                }
            DrawPlane({128, 4.25, 128}, {340, 340}, rgb(day > .4f ? 0x397984 : 0x142533));
            for (int i = 0; i < 165; i++) {
                float z = (i * 59) % 261;
                DrawCube({float((i * 47) % 267) + sinf(clock + i), 4.31f, z}, 4, .06, .31, Fade(SKYBLUE, .5f));
            }
        }
        EndMode3D();
    }
    void render(Game &p, bool menu, float dt) {
        triangles = 0;
        clock += dt;
        camera(p, menu);
        int w = max(320, GetScreenWidth() * cfg.scale / 100), h = max(180, GetScreenHeight() * cfg.scale / 100);
        if (frame.texture.width != w || frame.texture.height != h) {
            if (frame.id)
                UnloadRenderTexture(frame);
            frame = LoadRenderTexture(w, h);
            SetTextureFilter(frame.texture, TEXTURE_FILTER_BILINEAR);
        }
        int size = cfg.shadow == 2 ? 2048 : cfg.shadow == 1 ? 1024 : 0;
        if (mapSize != size) {
            if (depth.id)
                UnloadRenderTexture(depth);
            depth = size ? LoadRenderTexture(size, size) : RenderTexture{};
            mapSize = size;
            previous = nullptr;
        }
        float t = (p.state.hour - 6) * PI / 12;
        day = sat(sinf(t) * 1.6f + .19f);
        sun = norm({-cosf(t), max(.26f, sinf(t)), .48f});
        mist = Vector3Lerp({.08, .15, .24}, p.state.weather ? V{.71, .78, .79} : V{.93, .88, .77}, day);
        for (auto s : {shader, sky}) {
            set(s, "eye", cam.position);
            set(s, "sun", sun);
            set(s, "mist", mist);
            number(s, "day", day);
            number(s, "tick", clock);
        }
        set(shader, "focus", {128, 20, 128});
        set(shader, "flame", p.fires.empty() ? V{-55, 0, 0} : p.fires.front().p.v());
        number(shader, "farPlane",
               cfg.distance * (p.state.weather == 1   ? .44f
                               : p.state.weather == 2 ? .65f
                                                      : 1.f));
        flag("quality", cfg.shadow);
        if (size && shadowChanged(p)) {
            BeginTextureMode(depth);
            ClearBackground(WHITE);
            scene(p, true);
            EndTextureMode();
        }
        BeginTextureMode(frame);
        ClearBackground(BLACK);
        skybox(w, h);
        scene(p, false);
        if (!menu && !p.drive) {
            rlDrawRenderBatchActive();
            // The foreground uses a separate short perspective projection.
            rlSetClipPlanes(.065, 40);
            flag("depthPass", 0);
            flag("props", 2);
            BeginShaderMode(shader);
            hands(p);
            EndShaderMode();
            rlSetClipPlanes(.01, 1000);
        }
        EndTextureMode();
    }
    void present() {
        DrawTexturePro(frame.texture, {0, 0, float(frame.texture.width), -float(frame.texture.height)},
                       {0, 0, float(GetScreenWidth()), float(GetScreenHeight())}, {}, 0, WHITE);
    }
};
