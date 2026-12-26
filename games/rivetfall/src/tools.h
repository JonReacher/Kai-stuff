#pragma once
#include "yard.h"
#include "effects.h"
enum Tool { SLEDGE, SAWTOOL, BORER, LAUNCHER, TORCH, EXTINGUISH, PLANK, GRAB };
const char *names[] = {"Sledgehammer",   "Power saw",    "Drill",        "Demolition launcher",
                       "Thermal cutter", "Extinguisher", "Construction", "Physics grabber"};
struct Settings {
    int preset = 1, res = 1, window = 0, distance = 240, shadow = 1, particles = 800, debris = 28, detail = 1,
        scale = 100, vsync = 1, limit = 120;
    int volume = 76, fx = 85, amb = 55, sense = 10, fov = 72, shake = 1;
    int keys[13] = {KEY_W, KEY_S,   KEY_A, KEY_D, KEY_SPACE, KEY_LEFT_SHIFT, KEY_LEFT_CONTROL,
                    KEY_E, KEY_TAB, KEY_R, KEY_F, KEY_Q,     KEY_C};
} cfg;
struct Fire {
    I p;
    float time;
};
struct State {
    int map = 0, mode = 0, job = 0, ammo = 12, tool = 0, weather = 0, hour = 15;
    bool frozen = false, spread = true, infinite = true;
    float speed = 1, gravity = 40;
};
struct Play : Yard {
    State state;
    Player pl;
    Effects fx;
    vector<Fire> fires;
    bool cab = false;
    Vehicle *drive = nullptr;
    Body *grab = nullptr;
    V anchor{}, spawn{118, 8.1, 209};
    bool placing = false;
    float cooldown = 0, swing = 0, heat = 0, footstep = 0, hitFlash = 0, fireTick = 0, messageTime = 0,
          grabRange = 12;
    int uses = 0;
    I heating{-1, -1, -1};
    string message;
    Hit aim;
    void say(string s) {
        message = s;
        messageTime = 2;
    }
    void ignite(I p) {
        if (fires.size() >= 260 || !burns(grid.at(p)))
            return;
        for (auto &f : fires)
            if (f.p.idx() == p.idx())
                return;
        fires.push_back({p, rnd(2, 5)});
    }
    void quench(V p, float radius) {
        fires.erase(
            std::remove_if(fires.begin(), fires.end(), [&](auto &f) { return len(f.p.v() - p) < radius; }),
            fires.end());
    }
    void fireStep(float dt) {
        fireTick -= dt;
        if (fireTick > 0)
            return;
        fireTick = .13f;
        float close = 200;
        for (int i = int(fires.size()) - 1; i >= 0; i--) {
            auto f = fires[i];
            I p = f.p;
            V c = p.v() + V{.5, .8, .5};
            bool wet = p.y <= 4 || (state.weather == 2 && !grid.ray(c + up, up, 75).ok);
            if (!burns(grid.at(p)) || (wet && rnd() < .24f)) {
                fires[i] = fires.back();
                fires.pop_back();
                continue;
            }
            close = min(close, len(c - audio.ear));
            fires[i].time -= .13f;
            fx.emit(c, up * 5 + jitter(1), rnd(.7, 1.5), rnd(1.5, 3.6), rgb(0x46464b), 1);
            if (state.spread && rnd() < .54f)
                ignite(p + adjacent[gen() % 6]);
            if (f.time < 0) {
                grid.put(p, Air);
                destroyed++;
                fx.burst(c, Char, 2);
                fires[i] = fires.back();
                fires.pop_back();
            }
        }
        audio.loop(FLAME, .7f * sat(1 - close / 65.f));
    }
    void triggerExplosion(V p) {
        int n = cut(p, 9.4f, 2);
        fx.burst(p, Brick, 55);
        fx.shake = 1;
        hitFlash = .25;
        audio.play(BOOM, p, 2);
        if (!n)
            say("No breakable material in range");
        for (int i = 0; i < 240; i++)
            ignite(cell(p + norm(jitter(1)) * rnd(7, 11)));
        for (auto &b : loose) {
            if (!b->rb->isInWorld())
                continue;
            V v = b->pos() - p;
            if (len(v) < 32)
                b->speed(b->vel() + (norm(v) + up * .5f) * ((32 - len(v)) * min(3.f, 320 / b->mass)));
        }
        for (auto &b : cars)
            if (len(b->body->pos() - p) < 16)
                b->hp = max(0.f, b->hp - 27);
    }
    void switchTool(int t) {
        grab = nullptr;
        placing = false;
        heat = 0;
        state.tool = (t + 8) % 8;
    }
    void build(Hit h) {
        if (!h.ok || h.d > 42) {
            say("Aim at a surface within 10 m");
            return;
        }
        V p = h.prev.v();
        if (!placing) {
            anchor = p;
            placing = true;
            return;
        }
        V d = p - anchor;
        int n = int(ceilf(len(d) * 2));
        if (n > 88 || n < 1) {
            say("Span must be 0.25 to 11 m");
            return;
        }
        I side = abs(d.x) > abs(d.z) ? I{0, 0, 1} : I{1, 0, 0};
        // Fill consecutive axial steps so even a diagonal ramp stays six-connected.
        I last = cell(anchor);
        auto row = [&](I a) {
            for (int x = -2; x <= 2; x++) {
                I q = a + side * x;
                if (q.y > 0 && !grid.at(q) && len(q.v() - pl.body->pos()) > 2.6)
                    grid.put(q, Wood);
            }
        };
        for (int i = 0; i <= n; i++) {
            I to = cell(anchor + d * (float(i) / n) + V{.5, .5, .5});
            row(last);
            last.x = to.x;
            row(last);
            last.y = to.y;
            row(last);
            last = to;
            row(last);
        }
        // Include all new cells in the support check, even if the first mount was removed.
        for (int i = 0; i <= n; i++)
            grid.edits.push_back(cell(anchor + d * (float(i) / n)) + I{0, 1, 0});
        placing = false;
        audio.play(CRACK, h.p);
    }
    void tools(float dt, bool use, bool tap, bool alt) {
        V o = pl.eye(), dir = pl.look();
        int t = state.tool;
        aim = grid.ray(o, dir, 180);
        auto tr = trace(o, o + dir * 180, pl.body.get());
        Body *b = tr.body();
        float dist = tr.m_closestHitFraction * 180;
        bool dynamic = b && b->mass > 0 && (!aim.ok || dist < aim.d);
        if (alt && t == PLANK) {
            placing = false;
            return;
        }
        if (grab && (!use || t != GRAB))
            grab = nullptr;
        if (!use) {
            heat = 0;
            return;
        }
        if (t == GRAB) {
            if (!grab && tap) {
                if (dynamic && b->kind != CAR && dist < 24 && b->mass < 510) {
                    grab = b;
                    grabRange = std::clamp(dist, 8.f, 21.f);
                    uses++;
                } else
                    say("Aim at a loose object under 510 kg");
            }
            if (grab) {
                V delta = o + dir * grabRange - grab->pos();
                if (alt) {
                    grab->speed(dir * (42 * min(1.f, 130 / grab->mass)));
                    grab = nullptr;
                } else if (len(delta) > 18)
                    grab = nullptr;
                else {
                    V force = delta * 65 - grab->vel() * 13 + up * gravity;
                    float cap = 27000 / grab->mass;
                    grab->rb->activate();
                    grab->rb->applyCentralForce(
                        bv(force * (grab->mass * min(1.f, cap / max(1.f, len(force))))));
                    grab->rb->setAngularVelocity(grab->rb->getAngularVelocity() * .88f);
                }
            }
            return;
        }
        if (t == PLANK) {
            if (tap) {
                build(aim);
                uses++;
            }
            return;
        }
        if (t == TORCH && dynamic && dist < 14) {
            I now = cell(rv(tr.m_hitPointWorld));
            if (!heating.valid() || heating.idx() != now.idx()) {
                heat = 0;
                heating = now;
            }
            heat += dt;
            fx.emit(rv(tr.m_hitPointWorld), jitter(8) + up * 5, .2, .45, ORANGE, 2);
        } else if (t == TORCH && !dynamic && aim.ok && aim.d <= 14) {
            if (!heating.valid() || heating.idx() != aim.c.idx()) {
                heating = aim.c;
                heat = 0;
            }
            heat += dt;
            fx.emit(aim.p, jitter(9) + up * 5, .16, .38, ORANGE, 2);
        } else
            heat = 0;
        if (cooldown > 0)
            return;
        const float delay[] = {.46f, .078f, .095f, .88f, .085f, .08f};
        cooldown = delay[t];
        swing = 1;
        uses++;
        if (t == EXTINGUISH) {
            for (int i = 0; i < 16; i++)
                fx.emit(o + dir * 2 - up * 1.4f, (dir + jitter(.14)) * 41, .58, .92, WHITE, 1);
            for (float d = 3; d < min(38.f, aim.ok ? aim.d + 3 : 38.f); d += 4)
                quench(o + dir * d, 6);
            audio.play(HISS, o, .38);
            return;
        }
        if (t == LAUNCHER) {
            if (!state.infinite && state.ammo == 0) {
                say("Launcher empty");
                return;
            }
            if (!state.infinite)
                state.ammo--;
            if (dynamic && b->kind == RUBBLE)
                fracture(*b, rv(tr.m_hitPointWorld), LAUNCHER);
            triggerExplosion(dynamic ? rv(tr.m_hitPointWorld) : aim.ok ? aim.p : o + dir * 110);
            return;
        }
        audio.play(t == SLEDGE    ? THUD
                   : t == SAWTOOL ? SAW
                   : t == BORER   ? DRILL
                                  : CUTTER,
                   o, t == SLEDGE ? .52f : .29f);
        float range = t == SLEDGE ? 13 : 14;
        if (dynamic && dist < range) {
            if (t == TORCH && heat < .45f)
                return;
            heat = 0;
            b->speed(b->vel() + dir * min(28.f, 1750 / b->mass));
            fx.burst(rv(tr.m_hitPointWorld), b->boxes[0].m, 5);
            for (auto &c : cars)
                if (c->body.get() == b)
                    c->hp = max(0.f, c->hp - 3);
            if (b->kind == BARREL) {
                b->kind = RUBBLE;
                triggerExplosion(b->pos());
            } else if (b->kind == CRATE) {
                b->age = 1000;
                b->kind = RUBBLE;
            } else if (b->kind == RUBBLE) {
                fracture(*b, rv(tr.m_hitPointWorld), t);
            }
            return;
        }
        if (!aim.ok || aim.d > range)
            return;
        auto p = aim.c;
        Byte m = aim.m;
        V c = p.v() + V{.5, .5, .5};
        int changed = 0;
        if (t == SLEDGE)
            changed = cut(c, 2.65f, 1);
        if (t == BORER)
            changed = cut(c, .48f, 2);
        if (t == SAWTOOL)
            for (int h = -2; h <= 2; h++)
                changed += cut(c + up * h, .55, 1, TIMBER);
        if (t == TORCH) {
            if (burns(m) && heat > .14)
                ignite(p);
            if (heat < (type(m) == METAL ? .63f : .31f))
                return;
            heat = 0;
            changed = cut(c, 1.6f, 3);
            if (burns(m))
                for (auto d : adjacent)
                    ignite(p + d * 2);
        }
        if (type(m) == PANE && changed)
            changed += cut(c, 4.25, 1, PANE);
        if (changed) {
            fx.shake = t == SLEDGE ? .39 : .09;
            hitFlash = .12f;
            if (t == SLEDGE && changed > 8 && loose.size() < 100) {
                float size = rnd(.68, 1.25);
                add(aim.p - dir, {{{}, {size, size, size}, m}}, density[type(m)])->speed(jitter(6) - dir * 4);
            }
        }
        fx.burst(aim.p, m, changed ? min(22, changed + 3) : 3);
        audio.play(type(m), aim.p, t == SLEDGE ? .95f : .34f);
    }
    Vehicle *nearCar() {
        Vehicle *result = nullptr;
        float d = 15;
        for (auto &c : cars) {
            float a = len(pl.foot() - c->body->pos());
            if (a < d) {
                d = a;
                result = c.get();
            }
        }
        return result;
    }
    void ride(Vehicle *car) {
        grab = nullptr;
        placing = false;
        if (car) {
            space.removeRigidBody(pl.body->rb.get());
            drive = car;
            pl.yaw = 0;
            pl.pitch = -.27;
        } else if (drive) {
            auto &b = *drive->body;
            V p = b.pos() + up * 6;
            for (int sign : {1, -1}) {
                V s = b.local({float(sign * 9), -2, 0});
                if (!grid.ray(s, up, 8).ok) {
                    p = s;
                    break;
                }
            }
            pl.spawn(*this, p);
            pl.yaw = drive->angle();
            pl.pitch = 0;
            drive = nullptr;
        }
    }
    void impact() {
        // Only high impulse contacts between heavy falling sections and terrain cut voxels.
        int count = 0;
        for (int i = 0; i < dispatcher.getNumManifolds() && count < 6; i++) {
            auto *m = dispatcher.getManifoldByIndexInternal(i);
            auto *a = (Body *)m->getBody0()->getUserPointer(), *b = (Body *)m->getBody1()->getUserPointer();
            if (!a || !b || min(a->mass, b->mass) > 0)
                continue;
            Body *obj = a->mass ? a : b;
            if (obj->kind != RUBBLE && obj->kind != CARGO)
                continue;
            for (int j = 0; j < m->getNumContacts(); j++) {
                auto &p = m->getContactPoint(j);
                if (p.getAppliedImpulse() < max(80.f, obj->mass * 3.6f))
                    continue;
                V point = rv(p.getPositionWorldOnB());
                audio.play(obj->mass > 650 ? FALL : ROCK, point, .54f);
                if (obj->mass > 650 && point.y > G + 1)
                    cut(point, 2.8f, 1);
                fx.burst(point, obj->boxes.front().m, 6);
                count++;
                break;
            }
        }
    }
    void tick(float dt, Input in, Drive wheel, bool use, bool tap, bool alt) {
        cooldown -= dt;
        swing = max(0.f, swing - dt * 4);
        messageTime -= dt;
        hitFlash -= dt;
        gravity = state.gravity;
        space.setGravity({0, -gravity, 0});
        fx.budget = cfg.particles;
        audio.ear = drive ? drive->body->pos() : pl.eye();
        audio.side = right(pl.yaw + (drive ? drive->angle() : 0));
        audio.inside = grid.ray(audio.ear, up, 65).ok;
        audio.loop(WIND, audio.inside ? .12f : .37f);
        audio.loop(ENGINE, drive ? .74f : 0, drive ? .85f + len(drive->body->vel()) * .035f : 1.f);
        if (!drive) {
            pl.step(*this, dt, in);
            tools(dt, use, tap, alt);
            footstep -= dt;
            if ((in.r || in.f) && pl.ground && footstep <= 0) {
                Byte m = grid.at(pl.foot() - up * .24f);
                audio.play(type(m), pl.foot(), .18f, .64f);
                audio.play(STEP, pl.foot(), .24f);
                footstep = in.run ? .28f : .4f;
            }
        }
        if (!state.frozen) {
            for (auto &c : cars) {
                if (c->step(*this, dt, c.get() == drive ? wheel : Drive{})) {
                    fx.burst(c->body->pos() + c->front() * 8, Brick, 20);
                    audio.play(ROCK, c->body->pos());
                    fx.shake = .34;
                }
                if (c->body->pos().y < -30)
                    c->body->move(spawn + V{11, 4, 0});
            }
            fireStep(dt);
        }
        int prev = collapsed;
        flush();
        if (collapsed - prev > 40) {
            audio.play(FALL, loose.empty() ? audio.ear : loose.back()->pos(), 1.3f);
            fx.shake = .48;
        }
        if (!state.frozen) {
            space.getSolverInfo().m_numIterations = cfg.detail ? 9 : 5;
            space.stepSimulation(dt, 8, 1.f / (cfg.detail ? 90 : 60));
            impact();
        } else if (!drive) {
            // Step the player against the frozen world without integrating loose bodies.
            btTransform t = pl.body->rb->getWorldTransform(), end = t;
            end.setOrigin(t.getOrigin() + bv(pl.body->vel() * dt));
            btBoxShape s({1.18f, pl.crouch ? 2.1f : 3.34f, 1.18f});
            struct Sweep : btCollisionWorld::ClosestConvexResultCallback {
                const void *who;
                Sweep(const void *w, btVector3 a, btVector3 b) : ClosestConvexResultCallback(a, b), who(w) {}
                bool needsCollision(btBroadphaseProxy *p) const override { return p->m_clientObject != who; }
            } cb(pl.body->rb.get(), t.getOrigin(), end.getOrigin());
            space.convexSweepTest(&s, t, end, cb);
            pl.body->move(rv(t.getOrigin().lerp(end.getOrigin(), cb.m_closestHitFraction)));
            pl.body->rb->clearForces();
            pl.body->speed(pl.body->vel() - up * pl.body->vel().y);
        }
        if (!drive && pl.foot().y < -15)
            pl.spawn(*this, spawn + up * 4);
        fx.step(grid, dt, gravity);
        for (int i = int(loose.size()) - 1; i >= 0; i--) {
            auto &b = *loose[i];
            if (!state.frozen)
                b.age += dt;
            if ((b.kind == RUBBLE && (b.age > 900 || (b.mass < 380 && b.age > cfg.debris))) ||
                b.pos().y < -30) {
                if (grab == &b)
                    grab = nullptr;
                loose.erase(loose.begin() + i);
            }
        }
    }
};
