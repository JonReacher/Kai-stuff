#pragma once
#include "jobs.h"
namespace fs = std::filesystem;
namespace storage {
fs::path folder;
void setup(bool testing = false) {
    const char *local = getenv("LOCALAPPDATA");
    if (!local)
        local = getenv("HOME");
    folder = testing ? fs::path("rivetfall-tests") : local ? fs::path(local) / "Rivetfall" : fs::path("Saves");
    std::error_code ec;
    fs::create_directories(folder, ec);
}
struct File {
    vector<Byte> data;
    size_t cur = 0;
    template <class T> void put(const T &v) {
        static_assert(std::is_trivially_copyable_v<T>);
        auto ptr = (const Byte *)&v;
        data.insert(data.end(), ptr, ptr + sizeof(v));
    }
    template <class T> T get() {
        if (cur + sizeof(T) > data.size())
            throw std::runtime_error("Truncated");
        T v;
        memcpy(&v, &data[cur], sizeof(T));
        cur += sizeof(T);
        return v;
    }
    int count(int bound) {
        int n = get<int>();
        if (n < 0 || n > bound)
            throw std::runtime_error("Invalid count");
        return n;
    }
    uint32_t sum() const {
        uint32_t h = 2166136261u;
        for (auto b : data)
            h = (h ^ b) * 16777619u;
        return h;
    }
    bool save(string name) {
        auto path = folder / name, tmp = folder / (name + ".new"), bak = folder / (name + ".bak");
        try {
            std::ofstream f(tmp, std::ios::binary | std::ios::trunc);
            uint32_t head[] = {0x52495606, sum()};
            f.write((char *)head, 8);
            f.write((char *)data.data(), data.size());
            f.close();
            File check;
            if (!f || !check.read(tmp))
                return false;
            if (fs::exists(path)) {
                if (check.read(path)) {
                    fs::remove(bak);
                    fs::rename(path, bak);
                } else
                    fs::remove(path);
            }
            fs::rename(tmp, path);
            return true;
        } catch (...) {
            return false;
        }
    }
    bool read(fs::path path) {
        std::ifstream f(path, std::ios::binary | std::ios::ate);
        auto n = f.tellg();
        if (!f || n < 8 || n > 64000000)
            return false;
        f.seekg(0);
        uint32_t head[2];
        f.read((char *)head, 8);
        data.resize(size_t(n) - 8);
        f.read((char *)data.data(), data.size());
        cur = 0;
        return f && head[0] == 0x52495606 && head[1] == sum();
    }
    bool open(string name) { return read(folder / name) || read(folder / (name + ".bak")); }
};
string slot(int s) {
    return "yard" + std::to_string(s + 1) + ".bin";
}
bool exists(int s) {
    std::error_code ec;
    return fs::exists(folder / slot(s), ec) || fs::exists(folder / (slot(s) + ".bak"), ec);
}
bool preferences() {
    File f;
    f.put(cfg);
    f.put(profile);
    return f.save("profile.bin");
}
void restore() {
    File f;
    if (f.open("profile.bin") && f.data.size() == sizeof(Settings) + sizeof(Profile)) {
        cfg = f.get<Settings>();
        profile = f.get<Profile>();
        if (cfg.res < 0 || cfg.res > 3 || cfg.scale < 40 || cfg.scale > 150 || cfg.fov < 40 || cfg.fov > 115)
            cfg = Settings{};
        if (profile.mission < 0 || profile.mission >= CAMPAIGNS || profile.last > 2 || profile.last < -1)
            profile = Profile{};
    }
}
void putPose(File &f, Body &b) {
    f.put(b.pos());
    f.put(b.rot());
    f.put(b.vel());
    f.put(rv(b.rb->getAngularVelocity()));
}
void getPose(File &f, Body &b) {
    V pos = f.get<V>();
    auto rot = f.get<Quaternion>();
    V v = f.get<V>(), ang = f.get<V>();
    if (!(len(pos) < 1e6 && len(v) < 1e5 && len(ang) < 1e5))
        throw std::runtime_error("Invalid pose");
    b.move(pos, rot);
    b.speed(v);
    b.rb->setAngularVelocity(bv(ang));
}
bool save(Game &p, int id) {
    if (p.state.mode)
        return false;
    p.flush();
    File f;
    f.put(p.state);
    f.put(p.spawn);
    f.put(p.pl.foot());
    f.put(p.pl.yaw);
    f.put(p.pl.pitch);
    f.put(p.pl.crouch);
    f.put(p.destroyed);
    f.put(p.collapsed);
    f.put(p.uses);
    for (int i = 0; i < TOTAL;) {
        int j = i + 1;
        Byte m = p.grid.data[i];
        while (j < TOTAL && j - i < 65535 && p.grid.data[j] == m)
            j++;
        f.put(uint16_t(j - i));
        f.put(m);
        i = j;
    }
    f.put(int(p.fires.size()));
    for (auto q : p.fires)
        f.put(q);
    f.put(int(p.loose.size()));
    for (auto &ptr : p.loose) {
        Body &b = *ptr;
        f.put(int(b.kind));
        f.put(b.mass);
        f.put(b.age);
        f.put(int(b.boxes.size()));
        for (auto box : b.boxes)
            f.put(box);
        putPose(f, b);
    }
    f.put(int(p.cars.size()));
    for (auto &v : p.cars) {
        f.put(v->id);
        f.put(v->hp);
        f.put(v->lift);
        f.put(v->reach);
        putPose(f, *v->body);
        f.put(v.get() == p.drive);
    }
    if (!f.save(slot(id)))
        return false;
    profile.last = id;
    preferences();
    return true;
}
std::unique_ptr<Game> load(int id, bool gpu = true) {
    try {
        File f;
        if (!f.open(slot(id)))
            return {};
        auto fresh = std::make_unique<Game>();
        Game &p = *fresh;
        p.gpu = gpu;
        p.state = f.get<State>();
        if (p.state.mode || unsigned(p.state.map) >= 5 || unsigned(p.state.tool) >= 8)
            return {};
        p.spawn = f.get<V>();
        V foot = f.get<V>();
        p.pl.yaw = f.get<float>();
        p.pl.pitch = f.get<float>();
        p.pl.spawn(p, foot, f.get<bool>());
        p.destroyed = f.get<int>();
        p.collapsed = f.get<int>();
        p.uses = f.get<int>();
        for (int i = 0; i < TOTAL;) {
            int n = f.get<uint16_t>();
            Byte m = f.get<Byte>();
            if (n == 0 || i + n > TOTAL || m >= MatCount)
                return {};
            memset(&p.grid.data[i], m, n);
            if (m)
                for (int k = i; k < i + n; k++)
                    p.grid.filled[k / CS]++;
            i += n;
        }
        for (int i = f.count(300); i--;) {
            auto q = f.get<Fire>();
            if (!q.p.valid())
                return {};
            p.fires.push_back(q);
        }
        for (int i = f.count(25000); i--;) {
            auto k = Kind(f.count(CARGO));
            float mass = f.get<float>(), age = f.get<float>();
            vector<Box> boxes;
            if (!(mass > 0 && mass < 1e10))
                return {};
            for (int j = f.count(200000); j--;) {
                auto b = f.get<Box>();
                if (b.m >= MatCount || !(b.s.x > 0 && b.s.y > 0 && b.s.z > 0))
                    return {};
                boxes.push_back(b);
            }
            if (boxes.empty())
                return {};
            auto *b = p.add({}, std::move(boxes), mass, k);
            b->age = age;
            getPose(f, *b);
        }
        for (int i = f.count(500); i--;) {
            auto *c = p.vehicle(f.count(6), {});
            c->hp = f.get<float>();
            c->lift = f.get<float>();
            c->reach = f.get<float>();
            getPose(f, *c->body);
            c->pose();
            if (f.get<bool>()) {
                float a = p.pl.yaw, t = p.pl.pitch;
                p.ride(c);
                p.pl.yaw = a;
                p.pl.pitch = t;
            }
        }
        if (f.cur != f.data.size())
            return {};
        p.flush(true);
        return fresh;
    } catch (...) {
        return {};
    }
}
} // namespace storage
