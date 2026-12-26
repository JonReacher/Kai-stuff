#pragma once
#include "grid.h"
enum Kind { RUBBLE, CRATE, BARREL, CARGO, CAR, IMPLEMENT, AVATAR };
struct Body {
    btDiscreteDynamicsWorld *space;
    btCompoundShape compound;
    vector<std::unique_ptr<btCollisionShape>> children;
    std::unique_ptr<btRigidBody> rb;
    vector<Box> boxes;
    Kind kind = RUBBLE;
    float mass = 0, age = 0;
    Body(btDiscreteDynamicsWorld &w, V p, vector<Box> parts, float kg, Kind k = RUBBLE)
        : space(&w), boxes(std::move(parts)), kind(k), mass(kg) {
        for (auto &b : boxes) {
            auto *shape = new btBoxShape(bv(b.s * .5f));
            children.emplace_back(shape);
            compound.addChildShape(btTransform(btQuaternion::getIdentity(), bv(b.p)), shape);
        }
        btVector3 inertia(0, 0, 0);
        if (kg)
            compound.calculateLocalInertia(kg, inertia);
        rb.reset(new btRigidBody(kg, nullptr, &compound, inertia));
        rb->setWorldTransform(btTransform(btQuaternion::getIdentity(), bv(p)));
        rb->setFriction(.72);
        rb->setDamping(.09, .32);
        rb->setSleepingThresholds(.55, .35);
        if (k == IMPLEMENT) {
            rb->setCollisionFlags(btCollisionObject::CF_KINEMATIC_OBJECT);
            rb->setActivationState(DISABLE_DEACTIVATION);
        }
        rb->setUserPointer(this);
        // Dynamic props, terrain, vehicles and attachments use separate collision groups.
        if (k == CAR)
            space->addRigidBody(rb.get(), 4, -1 ^ 8);
        else if (k == IMPLEMENT)
            space->addRigidBody(rb.get(), 8, 1);
        else
            space->addRigidBody(rb.get());
    }
    ~Body() {
        if (rb->isInWorld())
            space->removeRigidBody(rb.get());
    }
    V pos() const { return rv(rb->getWorldTransform().getOrigin()); }
    Quaternion rot() const { return rq(rb->getWorldTransform().getRotation()); }
    V vel() const { return rv(rb->getLinearVelocity()); }
    V local(V p) const { return rv(rb->getWorldTransform() * bv(p)); }
    V dir(V p) const { return rv(rb->getWorldTransform().getBasis() * bv(p)); }
    void speed(V v) {
        rb->activate();
        rb->setLinearVelocity(bv(v));
    }
    void move(V p, Quaternion q = QuaternionIdentity()) {
        rb->setWorldTransform(btTransform(bq(q), bv(p)));
        rb->activate();
        if (rb->isInWorld())
            space->updateSingleAabb(rb.get());
    }
};
using Ptr = std::unique_ptr<Body>;
struct Trace : btCollisionWorld::ClosestRayResultCallback {
    const btCollisionObject *skip;
    Trace(V a, V b, const Body *ignore)
        : ClosestRayResultCallback(bv(a), bv(b)), skip(ignore ? ignore->rb.get() : nullptr) {}
    bool needsCollision(btBroadphaseProxy *p) const override {
        return p->m_clientObject != skip && ClosestRayResultCallback::needsCollision(p);
    }
    Body *body() { return hasHit() ? (Body *)m_collisionObject->getUserPointer() : nullptr; }
};
struct Chunk {
    Ptr shape;
    Mesh mesh{};
    ~Chunk() {
        if (mesh.vaoId)
            UnloadMesh(mesh);
    }
};
struct World {
    btDefaultCollisionConfiguration config;
    btCollisionDispatcher dispatcher{&config};
    btDbvtBroadphase broad;
    btSequentialImpulseConstraintSolver solver;
    btDiscreteDynamicsWorld space{&dispatcher, &broad, &solver, &config};
    Grid grid, temp;
    std::array<Chunk, COUNT> chunks;
    vector<Ptr> loose;
    unsigned revision = 0;
    int collapsed = 0, destroyed = 0, rebuilt = 0;
    float gravity = 40;
    bool gpu = false;
    World() {
        space.setGravity({0, -gravity, 0});
        space.getSolverInfo().m_numIterations = 8;
    }
    Trace trace(V a, V b, const Body *ignore = nullptr) {
        Trace h(a, b, ignore);
        space.rayTest(bv(a), bv(b), h);
        return h;
    }
    Body *add(V p, vector<Box> boxes, float kg, Kind kind = RUBBLE) {
        loose.emplace_back(new Body(space, p, std::move(boxes), kg, kind));
        return loose.back().get();
    }
    void drop(const vector<I> &part) {
        collapsed += int(part.size());
        if (part.size() < 2 || (part.size() < 20 && loose.size() > 130))
            return;
        V middle{};
        float mass = 0;
        std::set<int> tiles;
        for (I p : part) {
            Byte m = grid.at(p);
            float kg = density[type(m)];
            middle += (p.v() + V{.5, .5, .5}) * kg;
            mass += kg;
            temp.put(p, m, false);
            tiles.insert(p.chunk());
        }
        middle = middle / mass;
        vector<Box> boxes;
        for (int k : tiles)
            for (Box b : pack(temp, k, true)) {
                b.p -= middle;
                boxes.push_back(b);
            }
        for (I p : part)
            temp.put(p, 0, false);
        add(middle, std::move(boxes), mass)->rb->setAngularVelocity(bv(jitter(.075)));
    }
    void flush(bool initial = false) {
        if (initial)
            for (int k = 0; k < COUNT; k++) {
                if (grid.filled[k])
                    grid.dirty.insert(k);
            }
        else if (!grid.edits.empty())
            grid.detach([&](auto &v) { drop(v); });
        vector<int> todo(grid.dirty.begin(), grid.dirty.end());
        grid.dirty.clear();
        rebuilt = int(todo.size());
        if (!rebuilt)
            return;
        revision++;
        vector<VertexData> mesh(rebuilt);
        vector<std::future<void>> jobs;
        if (gpu) {
            int nw = rebuilt >= 10 ? 3 : 1;
            auto generate = [&](int n) {
                for (int i = n; i < rebuilt; i += nw)
                    mesh[i] = grid.mesh(todo[i]);
            };
            for (int n = 1; n < nw; n++)
                jobs.emplace_back(std::async(std::launch::async, generate, n));
            generate(0);
            for (auto &j : jobs)
                j.get();
        }
        for (int i = 0; i < rebuilt; i++) {
            int k = todo[i];
            auto &c = chunks[k];
            c.shape.reset();
            if (c.mesh.vaoId)
                UnloadMesh(c.mesh);
            c.mesh = gpu ? mesh[i].upload() : Mesh{};
            if (grid.filled[k]) {
                auto boxes = pack(grid, k);
                V o = origin(k).v();
                for (auto &b : boxes)
                    b.p -= o;
                c.shape.reset(new Body(space, o, std::move(boxes), 0));
            }
        }
        if (!initial)
            for (auto &b : loose)
                b->rb->activate();
    }
    // Rasterize only a struck loose section into its own local grid, cut
    // material there and refit each fragment at the parent's world pose.
    int fracture(Body &b, V point, int tool) {
        V low{1e4, 1e4, 1e4};
        for (auto &q : b.boxes)
            low = Vector3Min(low, q.p - q.s * .5f);
        V aim = rv(b.rb->getWorldTransform().inverse() * bv(point)) - low;
        vector<I> kept;
        int broken = 0;
        for (auto &q : b.boxes) {
            I start = cell(q.p - q.s * .5f - low + V{.1, .1, .1}), size = cell(q.s + V{.1, .1, .1});
            Type t = type(q.m);
            float radius = tool == 3 ? 9.4f : tool == 0 ? 2.6f : tool == 2 ? 1.05f : 1.7f;
            bool allowed = tool == 4 || (t != METAL && (t != CEMENT || tool == 2 || tool == 3));
            if (tool == 1)
                allowed = t == TIMBER || t == POLY || t == BOARD;
            for (int x = 0; x < size.x; x++)
                for (int y = 0; y < size.y; y++)
                    for (int z = 0; z < size.z; z++) {
                        I p = start + I{x, y, z};
                        V d = p.v() + V{.5, .5, .5} - aim;
                        if (allowed && len(d) <= radius) {
                            broken++;
                            continue;
                        }
                        if (p.valid()) {
                            temp.put(p, q.m, false);
                            kept.push_back(p);
                        }
                    }
        }
        if (!broken) {
            for (auto p : kept)
                temp.put(p, 0, false);
            return 0;
        }
        for (auto start : kept) {
            if (!temp.at(start))
                continue;
            vector<I> island{start};
            temp.visited[start.idx()] = 1;
            V center{};
            float kg = 0;
            std::set<int> tiles;
            for (size_t i = 0; i < island.size(); i++) {
                I p = island[i];
                float weight = density[type(temp.at(p))];
                center += (p.v() + V{.5, .5, .5}) * weight;
                kg += weight;
                tiles.insert(p.chunk());
                for (auto a : adjacent) {
                    I n = p + a;
                    if (temp.at(n) && !temp.visited[n.idx()]) {
                        temp.visited[n.idx()] = 1;
                        island.push_back(n);
                    }
                }
            }
            center = center / kg;
            // Other islands can share the same chunk. Use a clean tile for packing.
            vector<Box> boxes;
            for (int tile : tiles) {
                auto *ptr = &temp.data[tile * CS];
                Byte saved[CS];
                memcpy(saved, ptr, CS);
                for (int j = 0; j < CS; j++)
                    if (!temp.visited[tile * CS + j])
                        ptr[j] = 0;
                for (auto q : pack(temp, tile, true)) {
                    q.p -= center;
                    boxes.push_back(q);
                }
                memcpy(ptr, saved, CS);
            }
            for (auto p : island) {
                temp.put(p, 0, false);
                temp.visited[p.idx()] = 0;
            }
            if (island.size() < 2)
                continue;
            V position = b.local(low + center);
            Body *piece = add(position, std::move(boxes), kg);
            piece->move(position, b.rot());
            piece->speed(b.vel());
            piece->rb->setAngularVelocity(b.rb->getAngularVelocity());
        }
        b.age = 1001;
        if (b.rb->isInWorld())
            space.removeRigidBody(b.rb.get());
        destroyed += broken;
        return broken;
    }
    int cut(V p, float r, int power, int filter = -1) {
        // Power 1 is blunt, 2 is masonry, 3 is a concentrated steel cutter.
        int hits = 0;
        I center = cell(p);
        int a = int(ceilf(r));
        for (int y = -a; y <= a; y++)
            for (int z = -a; z <= a; z++)
                for (int x = -a; x <= a; x++) {
                    I c = center + I{x, y, z};
                    Byte m = grid.at(c);
                    if (!m || c.y <= 0)
                        continue;
                    Type t = type(m);
                    if (filter == PANE && t != PANE)
                        continue;
                    if ((filter == TIMBER && t != TIMBER && t != BOARD && t != POLY) ||
                        (filter == SOIL && t != SOIL))
                        continue;
                    if ((t == METAL && power < 3) || (t == CEMENT && power < 2))
                        continue;
                    float radius = r;
                    if (t == CEMENT && power == 2)
                        radius *= .7f;
                    if (t == MASONRY)
                        radius *= rnd(.72, 1.12) * (power == 1 ? .62 : 1);
                    if (t == PANE)
                        radius *= 1.6f;
                    if (x * x + y * y + z * z > radius * radius)
                        continue;
                    grid.put(c, Air);
                    hits++;
                }
        destroyed += hits;
        return hits;
    }
};
struct Input {
    float f = 0, r = 0;
    bool jump = false, run = false, duck = false;
};
struct Player {
    Ptr body;
    bool crouch = false, ground = false;
    float yaw = 0, pitch = 0, bob = 0;
    V foot() const { return body->pos() - up * (crouch ? 2.25f : 3.5f); }
    V eye() const { return foot() + up * (crouch ? 3.8f : 6.25f); }
    V look() const { return forward(yaw) * cosf(pitch) + up * sinf(pitch); }
    void spawn(World &w, V feet, bool low = false) {
        crouch = low;
        float h = low ? 4.5f : 7.f;
        body.reset(new Body(w.space, feet + up * (h * .5f), {{{}, {2.55f, h, 2.55f}, Wood}}, 78, AVATAR));
        body->rb->setAngularFactor(0);
        body->rb->setFriction(0);
        body->rb->setActivationState(DISABLE_DEACTIVATION);
    }
    void step(World &w, float dt, Input in) {
        if (in.duck != crouch) {
            V p = foot();
            bool free = true;
            if (crouch)
                for (int x : {-1, 0, 1})
                    for (int z : {-1, 0, 1})
                        if (w.grid.ray(p + V{float(x), 4, float(z)}, up, 3.1f).ok)
                            free = false;
            if (free) {
                V v = body->vel();
                spawn(w, p, in.duck);
                body->speed(v);
            }
        }
        V v = body->vel(), p = foot();
        ground = false;
        for (int x : {-1, 1})
            for (int z : {-1, 1}) {
                V s = p + V{float(x), .36f, float(z)};
                if (w.trace(s, s - up * .65f, body.get()).hasHit())
                    ground = true;
            }
        V wish = norm(forward(yaw) * in.f + right(yaw) * in.r);
        V target = wish * (crouch ? 9.f : in.run ? 30.f : 18.f);
        float blend = sat(dt * (ground ? 23.f : 6.f));
        v.x += (target.x - v.x) * blend;
        v.z += (target.z - v.z) * blend;
        if (ground && in.jump)
            v.y = 18;
        else if (ground && len(wish) > 0) {
            V edge = p + wish * 1.75f;
            if (w.grid.at(edge + up * .42f) && !w.grid.ray(edge + up * 1.2f, up, crouch ? 4.4f : 7.f).ok)
                body->move(body->pos() + up * 1.04f);
            bob += len(target) * dt * .59f;
        }
        body->speed(v);
    }
};
