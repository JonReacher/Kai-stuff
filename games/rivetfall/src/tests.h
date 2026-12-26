#pragma once
#include "storage.h"
#include "check.h"
void equipmentTests() {
    auto fp = std::make_unique<Game>();
    Game &p = *fp;
    p.fill(0, 0, 0, 100, 8, 100, Dirt);
    for (int i = 0; i < 4; i++)
        p.fill(10 + i * 12, 8, 25, 9, 14, 2, i == 0 ? Wood : i == 1 ? Crete : i == 2 ? Steel : Glass);
    p.flush(true);
    auto target = [&](int t, int x) {
        p.pl.spawn(p, {float(x) + .5f, 8, 34});
        p.switchTool(t);
        p.cooldown = 0;
    };
    target(SAWTOOL, 14);
    p.tools(.1, true, true, false);
    p.flush();
    require(!p.grid.at(I{14, 14, 26}) && !p.grid.at(I{14, 16, 26}) && p.grid.at(I{15, 14, 26}),
            "saw leaves a narrow vertical kerf");
    target(BORER, 26);
    p.tools(.1, true, true, false);
    p.flush();
    require(!p.grid.at(I{26, 14, 26}) && p.grid.at(I{26, 14, 25}) && p.grid.at(I{27, 14, 26}),
            "drill bores one concrete cell");
    target(TORCH, 38);
    p.tools(.1, true, true, false);
    require(p.grid.at(I{38, 14, 26}) == Steel, "cutter needs sustained contact");
    for (int i = 0; i < 7; i++) {
        p.cooldown = 0;
        p.tools(.1, true, false, false);
    }
    p.flush();
    require(!p.grid.at(I{38, 14, 26}), "cutter severs steel");
    target(SLEDGE, 50);
    int n = p.destroyed;
    p.tools(.1, true, true, false);
    p.flush();
    require(p.destroyed - n > 80, "glass fragments");
    p.ignite({12, 14, 26});
    for (int i = 0; i < 18; i++)
        p.fireStep(.14f);
    require(p.fires.size() > 1, "fire spreads on wood");
    target(EXTINGUISH, 12);
    p.tools(.1, true, true, false);
    require(p.fires.size() < 2, "extinguisher puts out nearby flames");
    p.fires.clear();
    p.ignite({23, 14, 26});
    require(p.fires.empty(), "concrete cannot ignite");
    p.build({true, {15, 15, 26}, {15, 15, 27}, {}, 8, Wood});
    p.build({true, {15, 7, 39}, {15, 8, 39}, {}, 13, Dirt});
    p.flush();
    require(p.grid.at(I{15, 15, 27}) == Wood && p.grid.at(I{15, 8, 39}) == Wood,
            "built ramp survives support test");
    auto *crate = p.prop({78, 8, 20}, CRATE);
    target(GRAB, 78);
    p.pl.pitch = -.33;
    p.tools(.1, true, true, false);
    require(p.grab == crate, "grabber acquires wooden crate");
    p.tools(.1, true, false, true);
    require(!p.grab && len(crate->vel()) > 20, "physical throw");
    auto b = p.add({72, 12, 72}, {{{}, {19, 2, 2}, Wood}}, 380);
    size_t prev = p.loose.size();
    require(p.fracture(*b, b->pos(), 0) > 0 && p.loose.size() == prev + 2, "fallen section can split again");
    p.state.frozen = true;
    V before = crate->pos();
    for (int i = 0; i < 10; i++)
        p.tick(.016, {}, {}, 0, 0, 0);
    require(len(crate->pos() - before) < .001, "freeze holds moving bodies");
    p.state.frozen = false;
    p.state.infinite = false;
    p.state.ammo = 1;
    target(LAUNCHER, 26);
    p.pl.pitch = 0;
    p.tools(.1, true, true, false);
    require(p.state.ammo == 0, "limited ammo consumed");
    auto *exc = p.vehicle(3, {63, 8, 58});
    exc->step(p, .1, {0, 0, 0, 1});
    require(p.grid.at(I{63, 7, 42}) == 0, "excavator bucket removes soil");
}

void simulationTests() {
    coreTests();
    equipmentTests();
    storage::setup(true);
    auto game = std::make_unique<Game>();
    Game &p = *game;
    p.begin(0, 0, false);
    auto reset = p.grid.data;
    p.pl.spawn(p, {80, 8, 169});
    p.pl.yaw = 0;
    p.pl.pitch = 0;
    for (int i = 0; i < 14; i++)
        p.tick(1.f / 60, {}, {}, false, false, false);
    p.pl.spawn(p, {50, 8, 171.25});
    p.tick(1.f / 60, {}, {}, true, true, false);
    require(p.destroyed > 0, "sledgehammer strike removes voxels in play");
    auto *v = p.vehicle(0, {51, 8, 207});
    p.ride(v);
    int before = p.destroyed;
    for (int i = 0; i < 154; i++)
        p.tick(1.f / 60, {}, Drive{1}, false, false, false);
    printf("Vehicle z %.2f, %d broken\n", v->body->pos().z, p.destroyed - before);
    require(v->body->pos().z < 161 && p.destroyed > before && v->hp < 100,
            "pickup drives through shutter and takes damage");
    p.ride(nullptr);
    p.prop({120, 8, 201}, BARREL);
    p.state.gravity = 21;
    p.ignite({42, 9, 178});
    require(storage::save(p, 2) && storage::save(p, 2), "save and rotate backup");
    auto check = [&](const char *s) {
        auto r = storage::load(2, false);
        require(r && r->grid.data == p.grid.data && r->cars.size() == p.cars.size() &&
                    r->cars.back()->hp == v->hp && len(r->cars.back()->body->pos() - v->body->pos()) < .01 &&
                    p.loose.size() == r->loose.size() && r->state.gravity == 21 &&
                    r->fires.size() == p.fires.size(),
                s);
    };
    check("round trip world, damage, props, fire, vehicles");
    std::ofstream(storage::folder / storage::slot(2), std::ios::trunc) << "broken";
    check("corrupt primary recovered from backup");
    p.quench({42, 10, 178}, 8);
    require(p.fires.empty(), "suppression");
    for (int i = 0; i < 5; i++) {
        auto x = std::make_unique<Game>();
        x->begin(0, i, false);
        auto &grid = x->grid;
        for (int y = 1; y < H; y++)
            for (int z = 0; z < N; z++)
                for (int a = 0; a < N; a++) {
                    I pos{a, y, z};
                    I below = pos - I{0, 1, 0};
                    if (grid.at(pos) && !grid.at(below))
                        grid.edits.push_back(below);
                }
        int unsupported = 0;
        grid.detach([&](const vector<I> &cells) { unsupported += cells.size(); });
        require(unsupported == 0, "all starting structures grounded");
        if (i == 0)
            require(x->grid.data == reset, "sandbox reset");
        require(!x->grid.at(x->pl.eye()) && x->grid.at(x->pl.foot() - up * .5f), "spawn on terrain");
        printf("%s: %zu cars, %d tiles\n", maps[i], x->cars.size(), x->rebuilt);
    }
    for (int mode : {1, 2})
        for (int i = 0; i < (mode == 1 ? CAMPAIGNS : CHALLENGES); i++) {
            auto x = std::make_unique<Game>();
            Game &g = *x;
            g.begin(mode, i, false);
            auto goal = g.job().goal;
            if (goal == DEMOLISH || goal == SAFE || goal == MINIMUM) {
                for (int a : {42, 67})
                    for (int b : {178, 199})
                        g.cut({float(a), 12, float(b)}, 3, 1);
                g.flush();
                require(g.collapsed > 1800, "lookout collapses");
            }
            if (goal == SPRINT || goal == COLLECT) {
                for (auto m : g.targets) {
                    g.pl.spawn(g, m.p - up * 3);
                    require(g.collect(), "radio in accessible cell");
                }
                g.pl.spawn(g, g.exit);
            }
            if (goal == SLALOM) {
                g.ride(g.cars[0].get());
                for (auto m : g.targets) {
                    g.drive->body->move(m.p);
                    g.updateJob(.1);
                }
            }
            if (goal == SCORE) {
                g.triggerExplosion({56, 10, 161});
                g.elapsed = 60;
            }
            if (goal == MOVE)
                g.cargo()->move(g.exit + up * 4);
            g.updateJob(.1);
            require(g.result == 1, g.job().name);
        }
    {
        auto fp = std::make_unique<Game>();
        auto &a = *fp;
        a.begin(1, 2, false);
        a.ride(a.cars[3].get());
        float high = 0;
        for (int i = 0; i < 420 && !a.result; i++) {
            Drive d;
            d.throttle = i < 55 || i > 145;
            d.brake = i >= 55 && i <= 145;
            d.lift = i > 70 && i < 118;
            a.tick(1.f / 60, {}, d, 0, 0, 0);
            a.updateJob(1.f / 60);
            high = max(high, a.cargo()->pos().y);
        }
        require(high > 16 && a.result == 1, "drive, brake, lift and deliver cargo with forklift");
    }
    require(profile.unlocked == CAMPAIGNS && storage::preferences(), "campaign progress persisted");
    auto f = std::make_unique<Game>();
    f->begin(1, 3, false);
    f->cut({61, 16, 161}, 6, 2);
    f->updateJob(.1);
    require(f->result < 0, "protected zone failure");
}
