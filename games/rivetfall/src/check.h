#pragma once
#include "physics.h"
void require(bool v, const char *s) {
    if (!v)
        throw std::runtime_error(s);
    printf("PASS  %s\n", s);
}
void coreTests() {
    World w;
    auto &g = w.grid;
    auto box = [&](int x, int y, int z, int a, int b, int c, int m) {
        for (int i = x; i < x + a; i++)
            for (int j = y; j < y + b; j++)
                for (int k = z; k < z + c; k++)
                    g.put({i, j, k}, m, false);
    };
    box(0, 0, 0, 128, 8, 128, Dirt);
    box(40, 8, 40, 2, 12, 2, Wood);
    box(33, 20, 33, 16, 2, 16, Brick);
    box(56, 8, 32, 1, 18, 64, Crete);
    box(48, 8, 65, 4, 5, 1, Steel);
    box(61, 8, 40, 1, 4, 1, Glass);
    w.flush(true);
    auto h = g.ray({39, 12, 41}, {1, 0, 0}, 40);
    require(h.ok && h.m == Wood && h.c.x == 40, "first-person ray traverses cells");
    require(g.mesh(I{40, 0, 40}.chunk()).pos.size() < 5000, "greedy surface mesh");
    require(w.cut({56, 12, 39}, 2, 1) == 0 && w.cut({48, 9, 65}, 1, 2) == 0, "material resistance");
    require(w.cut({48, 9, 65}, 1, 3) > 0 && w.cut({56, 15, 59}, 1.6, 2) > 0,
            "precision and arbitrary wall openings");
    w.flush();
    require(w.rebuilt < 16 && w.loose.empty(), "local remesh and connected structure stays up");
    w.cut(h.p, 2.4, 1);
    w.flush();
    require(w.collapsed >= 512 && !w.loose.empty(), "disconnected roof becomes compound rigid body");
    float high = w.loose.front()->pos().y;
    Player pl;
    pl.spawn(w, {24, 8, 80});
    for (int i = 0; i < 120; i++) {
        pl.step(w, 1.f / 60, {1});
        w.space.stepSimulation(1.f / 60, 1);
    }
    require(w.loose.front()->pos().y < high - 4, "gravity and ground collision");
    require(pl.foot().z < 55 && abs(pl.foot().y - 8) < .2, "player walks on voxel terrain");
    pl.step(w, 1.f / 60, {0, 0, true});
    w.space.stepSimulation(1.f / 60, 1);
    require(pl.foot().y > 8.1, "jump");
    auto t = stamp();
    int faces = 0;
    for (int i = 0; i < 100; i++) {
        V p{float(5 + (i % 10) * 12), 7, float(5 + i / 10 * 12)};
        w.cut(p, 3, 1);
        auto todo = g.dirty;
        w.flush();
        for (int k : todo)
            faces += int(g.mesh(k).pos.size() / 18);
    }
    printf("100 excavations + remesh + collision rebuild %.2f ms, %d quads, %d removed\n", 1000 * (stamp() - t),
           faces, w.destroyed);
}
