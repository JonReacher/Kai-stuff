#pragma once
#include "physics.h"
struct Spec {
    const char *name;
    float mass, power, top, steer, grip, width, length;
    Byte paint;
};
const Spec fleet[] = {
    {"Pickup", 1950, 32, 69, 1.52, 7, 8, 16, Copper},    {"Delivery van", 2550, 24, 59, 1.28, 6, 8, 18, Cream},
    {"Forklift", 4300, 21, 33, 2.1, 11, 7, 10, Gold},    {"Excavator", 9500, 15, 22, 1.22, 10, 10, 14, Gold},
    {"Bulldozer", 13400, 22, 32, 1.1, 13, 11, 16, Rust}, {"Dump truck", 8600, 20, 44, 1.13, 7, 11, 21, Gold},
    {"Sports car", 1280, 50, 95, 1.88, 9, 8, 16, Red}};
struct Drive {
    float throttle = 0, turn = 0, lift = 0, reach = 0;
    bool brake = false;
};
struct Vehicle {
    int id;
    Ptr body, tool;
    float hp = 100, lift = 0, reach = .45f, roll = 0, steer = 0, hitDelay = 0;
    std::array<float, 4> spring{};
    Vehicle(World &w, int num, V floorPos, float yaw = 0) : id(num) {
        auto s = fleet[id];
        float z = id == 5 ? -5 : id <= 1 ? -1 : 0;
        vector<Box> boxes{{{0, .25, 0}, {s.width, 2.8f, s.length}, s.paint},
                          {{0, 2.6f, z}, {s.width - .7f, id == 6 ? 1.9f : 4.f, s.length * .45f}, Glass}};
        body.reset(new Body(w.space, floorPos + up * 2.6f, boxes, s.mass, CAR));
        body->move(body->pos(), QuaternionFromAxisAngle(up, -yaw));
        body->rb->setAngularFactor({0, 1, 0});
        body->rb->setFriction(.18);
        body->rb->setActivationState(DISABLE_DEACTIVATION);
        vector<Box> parts;
        if (id == 2)
            for (float x : {-2.f, 2.f})
                parts.push_back({{x, 0, 0}, {1, .52f, 7}, Steel});
        if (id == 3)
            parts.push_back({{}, {6, 3, 3}, Iron});
        if (id == 4)
            parts.push_back({{}, {15, 5, 1.4f}, Gold});
        if (id == 5)
            parts.push_back({{}, {10, 1, 11}, Iron});
        if (!parts.empty()) {
            tool.reset(new Body(w.space, body->pos(), parts, 0, IMPLEMENT));
            pose();
        }
    }
    V front() { return body->dir({0, 0, -1}); }
    float angle() {
        V d = front();
        return atan2f(d.x, -d.z);
    }
    V tip() {
        if (id == 2)
            return {0, -2.2f + lift * 12, -9};
        if (id == 3)
            return {0, -2.7f + lift * 15, -10 - reach * 11};
        if (id == 5)
            return {0, 2.05f + lift * 3, 4};
        return {0, .05f + lift * 6, -9.25f};
    }
    void pose() {
        if (tool)
            tool->move(
                body->local(tip()),
                QuaternionMultiply(body->rot(), QuaternionFromAxisAngle({1, 0, 0}, id == 5 ? lift * .82f : 0)));
    }
    int step(World &w, float dt, Drive d) {
        auto &b = *body;
        auto s = fleet[id];
        float L = s.length, W = s.width;
        float speed = dot(b.vel(), front());
        roll += speed * dt / 1.6f;
        V side = b.dir({1, 0, 0});
        int contacts = 0;
        // Four damped suspension rays. A yaw-only chassis keeps controls stable on rubble.
        for (int i = 0; i < 4; i++) {
            V from = b.local({(i & 1 ? 1 : -1) * W * .43f, 1, (i & 2 ? 1 : -1) * L * .32f});
            auto hit = w.trace(from, from - up * 5, &b);
            float dist = hit.m_closestHitFraction * 5;
            spring[i] = std::clamp(dist - 3.6f, -.73f, .7f);
            if (hit.hasHit() && dist < 4.35) {
                float load = std::clamp(w.gravity + (3.6f - dist) * 112 - b.vel().y * 16, 0.f, 290.f);
                b.rb->applyCentralForce(bv(up * (s.mass * load * .25f)));
                contacts++;
            }
        }
        steer += (d.turn - steer) * sat(dt * 10);
        if (contacts) {
            float turn = steer * s.steer * (speed < -.5 ? 1 : -1) * (.1f + .9f * sat(abs(speed) * .11f));
            if (id == 3 || id == 4)
                turn = -steer * s.steer;
            b.rb->setAngularVelocity({0, turn, 0});
            float accel = d.throttle * s.power * (.36f + .64f * hp / 100);
            if (d.throttle * speed < 0)
                accel *= 2;
            if (speed > s.top && accel > 0)
                accel = 0;
            if (speed < -.48f * s.top && accel < 0)
                accel = 0;
            float drag = d.brake ? 6.f : d.throttle == 0 ? 1.46f : .18f;
            b.rb->applyCentralForce(
                bv((front() * (accel - speed * drag) - side * (dot(b.vel(), side) * s.grip)) * s.mass));
        }
        lift = sat(lift + dt * d.lift * .65f);
        reach = sat(reach + dt * d.reach * .67f);
        pose();
        int broken = 0;
        hitDelay -= dt;
        if (id == 3 && (d.reach || d.lift || abs(speed) > 2) && lift < .8f && hitDelay < 0) {
            broken = w.cut(tool->pos(), 3.85f, 2);
            hitDelay = .08f;
        }
        if ((abs(speed) > 10 || (id == 4 && abs(speed) > 3)) && hitDelay <= 0) {
            int strong = (abs(speed) * s.mass > 100000 || id == 4) ? 2 : 1;
            float edge = speed > 0 ? (id == 4 ? 9.8f : L * .5f) : -L * .5f;
            for (float x = -(id == 4 ? 6 : W * .46f); x < W * .55f + 1; x += 1.65f)
                for (float h = -1.6f; h < (id == 6 ? 3.4f : 4.8f); h += 1.8f) {
                    V p = b.local({x, h, -edge}) + front() * speed * dt;
                    if (p.y >= G && w.grid.at(p))
                        broken += w.cut(p, 2.1f, strong);
                }
            if (broken) {
                hp = max(0.f, hp - min(16.f, broken * 110.f / s.mass));
                b.speed(b.vel() * (id == 4 ? .94f : .79f));
                hitDelay = .046f;
            }
        }
        return broken;
    }
};
