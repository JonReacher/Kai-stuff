#pragma once
#include <raylib.h>
#include <raymath.h>
#include <rlgl.h>
#include <btBulletDynamicsCommon.h>
#include <algorithm>
#include <array>
#include <vector>
#include <deque>
#include <string>
#include <memory>
#include <map>
#include <set>
#include <cstdint>
#include <cstdlib>
#include <cstdio>
#include <cstring>
#include <cmath>
#include <chrono>
#include <fstream>
#include <filesystem>
#include <random>
#include <future>
#include <stdexcept>
using std::abs;
using std::max;
using std::min;
using std::string;
using std::vector;
using V = Vector3;
using Byte = uint8_t;
constexpr V up{0, 1, 0};
inline V norm(V a) {
    return Vector3Normalize(a);
}
inline float len(V a) {
    return Vector3Length(a);
}
inline float dot(V a, V b) {
    return Vector3DotProduct(a, b);
}
inline V cross(V a, V b) {
    return Vector3CrossProduct(a, b);
}
inline float sat(float x) {
    return std::clamp(x, 0.f, 1.f);
}
inline V forward(float a) {
    return {sinf(a), 0, -cosf(a)};
}
inline V right(float a) {
    return {cosf(a), 0, sinf(a)};
}
inline int fl(float a) {
    return int(floorf(a));
}
inline Color rgb(unsigned n) {
    return {Byte(n >> 16), Byte(n >> 8), Byte(n), 255};
}
inline Color tint(Color c, float k) {
    return {Byte(min(255.f, c.r * k)), Byte(min(255.f, c.g * k)), Byte(min(255.f, c.b * k)), c.a};
}
inline btVector3 bv(V v) {
    return {v.x, v.y, v.z};
}
inline V rv(btVector3 v) {
    return {v.x(), v.y(), v.z()};
}
inline btQuaternion bq(Quaternion q) {
    return {q.x, q.y, q.z, q.w};
}
inline Quaternion rq(btQuaternion q) {
    return {q.x(), q.y(), q.z(), q.w()};
}
std::mt19937 gen(9447);
float rnd(float a = 0, float b = 1) {
    return a + (b - a) * float(gen() % 100000) * .00001f;
}
V jitter(float r) {
    return {rnd(-r, r), rnd(-r, r), rnd(-r, r)};
}
double stamp() {
    return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count();
}
enum Type { EMPTY, TIMBER, CEMENT, MASONRY, PANE, METAL, BOARD, POLY, SOIL };
enum Mat : Byte {
    Air,
    Wood,
    Oak,
    Paint,
    Crete,
    White,
    Brick,
    Glass,
    Steel,
    Iron,
    Wall,
    Plastic,
    Dirt,
    Grass,
    Road,
    Teal,
    Rust,
    Gold,
    Slate,
    Tile,
    Moss,
    Pine,
    Light,
    Red,
    Ink,
    Sand,
    Blue,
    Stone,
    Char,
    Copper,
    Cream,
    Clay,
    MatCount
};
struct Substance {
    Type type;
    unsigned hex;
};
const Substance palette[] = {{EMPTY, 0},         {TIMBER, 0xc58752}, {TIMBER, 0x855139},  {TIMBER, 0xe4d6b9},
                             {CEMENT, 0x959897}, {CEMENT, 0xd0d2c6}, {MASONRY, 0xb75c40}, {PANE, 0x5996a4},
                             {METAL, 0x536775},  {METAL, 0x273746},  {BOARD, 0xe1d7bd},   {POLY, 0xd15b29},
                             {SOIL, 0x795543},   {SOIL, 0x829358},   {CEMENT, 0x485361},  {TIMBER, 0x227e7d},
                             {METAL, 0xc9552c},  {METAL, 0xf8b431},  {TIMBER, 0x405364},  {MASONRY, 0x904637},
                             {TIMBER, 0x4e784e}, {TIMBER, 0x28584b}, {POLY, 0xffdf92},    {POLY, 0xd33421},
                             {POLY, 0x1f2e37},   {SOIL, 0xc7ac81},   {POLY, 0x347ba8},    {MASONRY, 0x8b8174},
                             {TIMBER, 0x473636}, {TIMBER, 0xe56d3b}, {BOARD, 0xf6edcb},   {BOARD, 0xb08c77}};
static_assert(sizeof(palette) / sizeof(*palette) == MatCount);
Color color(Byte m) {
    return rgb(palette[m].hex);
}
Type type(Byte m) {
    return palette[m].type;
}
bool burns(Byte m) {
    return type(m) == TIMBER || type(m) == POLY;
}
const float density[] = {0, 5, 24, 14, 4, 42, 2, 3, 10};
const char *types[] = {"", "Wood", "Concrete", "Brick", "Glass", "Steel", "Drywall", "Plastic", "Dirt"};
// One cell is 25 cm. Tiles are stored contiguously in 16^3 chunks.
constexpr int N = 256, H = 80, S = 16, CS = S * S * S, NC = N / S, COUNT = NC * NC * (H / S), TOTAL = N * N * H,
              G = 8;
struct I {
    int x = 0, y = 0, z = 0;
    I operator+(I a) const { return {x + a.x, y + a.y, z + a.z}; }
    I operator-(I a) const { return {x - a.x, y - a.y, z - a.z}; }
    I operator*(int k) const { return {x * k, y * k, z * k}; }
    V v() const { return {float(x), float(y), float(z)}; }
    bool valid() const { return unsigned(x) < N && unsigned(y) < H && unsigned(z) < N; }
    int chunk() const { return (x >> 4) + (z >> 4) * NC + (y >> 4) * NC * NC; }
    int idx() const { return chunk() * CS + (x & 15) + ((z & 15) << 4) + ((y & 15) << 8); }
};
I cell(V a) {
    return {fl(a.x), fl(a.y), fl(a.z)};
}
I origin(int k) {
    return {k % NC * S, k / (NC * NC) * S, (k / NC % NC) * S};
}
constexpr I axis[] = {{1, 0, 0}, {0, 1, 0}, {0, 0, 1}};
constexpr I adjacent[] = {{1, 0, 0}, {-1, 0, 0}, {0, 0, 1}, {0, 0, -1}, {0, 1, 0}, {0, -1, 0}};
struct Box {
    V p, s;
    Byte m;
};
struct VertexData {
    vector<float> pos, normals, uv;
    vector<Byte> colors;
    void vert(V p, V n, Byte m, int ao) {
        auto c = tint(color(m), 1 - ao * .115f);
        pos.insert(pos.end(), {p.x, p.y, p.z});
        normals.insert(normals.end(), {n.x, n.y, n.z});
        uv.insert(uv.end(), {float(type(m)), float(m)});
        colors.insert(colors.end(), {c.r, c.g, c.b, c.a});
    }
    void quad(V p, V u, V v, V n, Byte m, int oc, int dir) {
        V q[] = {p, p + u, p + u + v, p + v};
        for (int i : {0, 1, 2, 0, 2, 3}) {
            int a = dir == 1 ? i : (4 - i) % 4;
            vert(q[a], n, m, (oc >> (2 * a)) & 3);
        }
    }
    Mesh upload() {
        Mesh mesh{};
        if (pos.empty())
            return mesh;
        auto copy = [](auto &v) {
            size_t n = sizeof(v[0]) * v.size();
            void *data = MemAlloc(n);
            memcpy(data, v.data(), n);
            return data;
        };
        mesh.vertexCount = int(pos.size() / 3);
        mesh.triangleCount = mesh.vertexCount / 3;
        mesh.vertices = (float *)copy(pos);
        mesh.normals = (float *)copy(normals);
        mesh.texcoords = (float *)copy(uv);
        mesh.colors = (Byte *)copy(colors);
        UploadMesh(&mesh, false);
        MemFree(mesh.vertices);
        MemFree(mesh.normals);
        MemFree(mesh.texcoords);
        MemFree(mesh.colors);
        mesh.vertices = mesh.normals = mesh.texcoords = nullptr;
        mesh.colors = nullptr;
        return mesh;
    }
};
struct Hit {
    bool ok = false;
    I c{}, prev{};
    V p{};
    float d = 0;
    Byte m = 0;
};
struct Grid {
    vector<Byte> data = vector<Byte>(TOTAL), visited = vector<Byte>(TOTAL);
    std::array<int, COUNT> filled{};
    std::set<int> dirty;
    vector<I> edits;
    Byte at(I p) const { return p.valid() ? data[p.idx()] : 0; }
    Byte at(V p) const { return at(cell(p)); }
    void put(I p, Byte m, bool record = true) {
        if (!p.valid())
            return;
        Byte &old = data[p.idx()];
        if (old == m)
            return;
        filled[p.chunk()] += int(!!m) - int(!!old);
        if (record) {
            if (!m)
                edits.push_back(p);
            for (int x : {-1, 1})
                for (int y : {-1, 1})
                    for (int z : {-1, 1}) {
                        I n = p + I{x, y, z};
                        if (n.valid())
                            dirty.insert(n.chunk());
                    }
        }
        old = m;
    }
    Hit ray(V p, V v, float far) const {
        I c = cell(p), prev = c;
        float t = 0;
        int step[3];
        float next[3], delta[3];
        for (int i = 0; i < 3; i++) {
            float d = dot(v, axis[i].v()), q = dot(p, axis[i].v());
            step[i] = d > 0 ? 1 : -1;
            delta[i] = fabsf(d) < 1e-7f ? 1e9f : 1 / fabsf(d);
            next[i] = fabsf(d) < 1e-7f ? 1e9f : (d > 0 ? floorf(q) + 1 - q : q - floorf(q)) * delta[i];
        }
        while (t <= far) {
            Byte m = at(c);
            if (m)
                return {true, c, prev, p + v * t, t, m};
            int k = next[0] < next[1] ? 0 : 1;
            if (next[2] < next[k])
                k = 2;
            t = next[k];
            next[k] += delta[k];
            prev = c;
            c = c + axis[k] * step[k];
        }
        return {};
    }
    // Search each cut fringe, stopping as soon as a route to bedrock or a
    // proven grounded search is found. A failed search contains the whole island.
    template <class F> void detach(F island) {
        vector<I> stack, seen, touched;
        vector<I> cuts;
        cuts.swap(edits);
        for (I e : cuts)
            for (I dir : adjacent) {
                I start = e + dir;
                if (!at(start) || visited[start.idx()])
                    continue;
                bool stable = false;
                stack.clear();
                seen.clear();
                auto mark = [&](I p) {
                    visited[p.idx()] = 1;
                    stack.push_back(p);
                    seen.push_back(p);
                };
                mark(start);
                while (!stack.empty() && !stable) {
                    I p = stack.back();
                    stack.pop_back();
                    if (p.y == 0) {
                        stable = true;
                        break;
                    }
                    for (I d : adjacent) {
                        I a = p + d;
                        if (!at(a))
                            continue;
                        Byte id = visited[a.idx()];
                        if (id == 2) {
                            stable = true;
                            break;
                        }
                        if (!id)
                            mark(a);
                    }
                }
                if (stable) {
                    for (I p : seen) {
                        visited[p.idx()] = 2;
                        touched.push_back(p);
                    }
                } else {
                    island(seen);
                    for (I p : seen) {
                        put(p, 0);
                        visited[p.idx()] = 0;
                    }
                }
            }
        edits.clear();
        for (I p : touched)
            visited[p.idx()] = 0;
    }
    // Merge coplanar faces with matching material and four corner occlusion values.
    VertexData mesh(int k) const {
        VertexData out;
        if (!filled[k])
            return out;
        I o = origin(k);
        for (int d = 0; d < 3; d++)
            for (int sign : {-1, 1}) {
                I u = axis[(d + 1) % 3], v = axis[(d + 2) % 3], n = axis[d] * sign;
                for (int layer = 0; layer < S; layer++) {
                    I base = o + axis[d] * layer;
                    int mask[S][S] = {};
                    for (int j = 0; j < S; j++)
                        for (int i = 0; i < S; i++) {
                            I p = base + u * i + v * j;
                            Byte m = data[p.idx()];
                            I t = p + n;
                            if (!m || at(t))
                                continue;
                            int oc = 0;
                            for (int a = 0; a < 4; a++) {
                                I l = u * ((a == 1 || a == 2) ? 1 : -1), r = v * (a >= 2 ? 1 : -1);
                                int x = !!at(t + l), y = !!at(t + r);
                                oc |= (x && y ? 3 : x + y + !!at(t + l + r)) << (a * 2);
                            }
                            mask[j][i] = m | (oc << 8);
                        }
                    for (int j = 0; j < S; j++)
                        for (int i = 0; i < S; i++) {
                            int id = mask[j][i];
                            if (!id)
                                continue;
                            int w = 1, h = 1;
                            while (i + w < S && mask[j][i + w] == id)
                                w++;
                            for (; j + h < S; h++) {
                                int a = 0;
                                while (a < w && mask[j + h][i + a] == id)
                                    a++;
                                if (a < w)
                                    break;
                            }
                            for (int b = 0; b < h; b++)
                                for (int a = 0; a < w; a++)
                                    mask[j + b][i + a] = 0;
                            out.quad((base + u * i + v * j + (sign > 0 ? n : I{})).v(), u.v() * w, v.v() * h,
                                     n.v(), id & 255, id >> 8, sign);
                        }
                }
            }
        return out;
    }
};
// Greedily pack solid volumes, independently from the visible surface.
vector<Box> pack(const Grid &g, int k, bool byMaterial = false) {
    Byte buf[CS];
    memcpy(buf, &g.data[k * CS], CS);
    vector<Box> boxes;
    for (int y = 0; y < S; y++)
        for (int z = 0; z < S; z++)
            for (int x = 0; x < S; x++) {
                int i = y * 256 + z * 16 + x;
                Byte m = buf[i];
                if (!m)
                    continue;
                auto matches = [&](int a) { return byMaterial ? buf[a] == m : buf[a] != 0; };
                int w = 1, h = 1, l = 1;
                while (x + w < S && matches(i + w))
                    w++;
                auto row = [&](int a) {
                    for (int q = 0; q < w; q++)
                        if (!matches(a + q))
                            return false;
                    return true;
                };
                while (z + l < S && row(i + l * 16))
                    l++;
                for (; y + h < S; h++) {
                    int q = 0;
                    while (q < l && row(i + h * 256 + q * 16))
                        q++;
                    if (q < l)
                        break;
                }
                for (int b = 0; b < h; b++)
                    for (int j = 0; j < l; j++)
                        memset(buf + i + b * 256 + j * 16, 0, w);
                V s = I{w, h, l}.v();
                boxes.push_back({(origin(k) + I{x, y, z}).v() + s * .5f, s, m});
            }
    return boxes;
}
