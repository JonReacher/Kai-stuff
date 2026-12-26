#pragma once
// A fine, walkable patch in the center and stretched cells at the horizon.
// The collision height and the tread decals interpolate the very triangles
// sent to the graphics card. No height queries require a GPU readback.
namespace eva {
struct Crater {
    float x, z, r, d;
};
constexpr Crater craters[] = {
    {-13, -9, 4, 1.14f},     {-5, -19, 3.01f, .73f}, {-27, -19, 10.2f, 2.7f}, {-15, -39, 7, 1.37f},
    {-9, -31, 3.4f, 1.29f},  {-31, -48, 9, 2.07f},   {19, -10, 5, 1.37f},     {27, -24, 7, 1.66f},
    {20, -42, 3.5f, .91f},   {8, -51, 4.5f, .87f},   {6, -8, 1.7f, .34f},     {-6, -4.5f, 1.92f, .35f},
    {-10, -24, 1.44f, .29f}, {-10, 3, 1.5f, .24f},   {-25, 2, 3.4f, 1.07f},   {7, 4.2f, 1.61f, .29f},
    {44, -33, 13, 3.8f},     {-29, -68, 21, 4.2f},   {27, -70, 7.5f, 1.8f},   {64, -70, 24, 5.2},
    {68, -73, 8, 1.7},       {97, -92, 12, 2.8},     {116, -25, 24, 7.87},    {42, -105, 16, 4.62},
    {89, -132, 33, 8.82},    {-3, -96, 22, 6.12},    {-42, -141, 17, 4.71},   {-92, -117, 38, 10.2},
    {-116, -67, 21, 5.77},   {-57, -35, 15, 4.15},   {-53, -52, 8, 2.23},     {-68, -6, 11, 2.47},
    {-125, 29, 27, 7.52},    {-67, 36, 32, 8.78},    {0, 61, 18, 4.32},       {60, 33, 15, 4.27},
    {91, 71, 26, 8.1},       {114, 51, 6, 1.67},     {49, 4, 9.25, 1.88}};
float grain(float x, float z, float s) {
    return noise(2048 + x * s, 1536 + z * s, 512) - .5f;
}
float field(float x, float z) {
    float radius = sqrtf(sq(x) + sq(z + 16));
    float far = smooth((radius - 35) / 48);
    float soil = .55f * grain(x, z, .136f) + .25f * grain(z, x, .32f) + .083f * grain(x, z, 1.29f) +
                 .065f * grain(z, x, 2.12f);
    float rim = smooth((radius - 143) / 52);
    soil += far * (1.46f + 5.2f * grain(x, z, .041f) + 1.7f * grain(z, x, .12f) + 4.8f * grain(x, z, .018f)) +
            rim * (4.6f + 13.7f * grain(x, z, .031f));
    for (auto c : craters) {
        float d = sq((c.x - x) / c.r) + sq((c.z - z) / c.r);
        if (d >= 3.24f)
            continue;
        float r = sqrtf(d) + grain(z, x, lo(.34f, 1.91f / c.r)) * .117f;
        soil += c.d * (.43f * sq(1 - smooth(fabsf(r - 1) / .47f)) - 1.16f * (1 - smooth((r - .12f) / .94f)));
    }
    // Graded pads around the building, the cable trench and touchdown zone.
    for (V post : sites) {
        float d = sq(x - post.x) + sq(z - post.z);
        if (d < 676)
            soil = post.y + (soil - post.y) * smooth((sqrtf(d) - 5.3f) / 20.7f);
    }
    float level = smooth(hi(fabsf(x) - 4.7f, -z - 2.5f) / 3);
    level = hi(level, smooth((z - 32.f) / 5.f));
    level *= smooth((sqrtf(sq(x - parking.x) + sq(z - parking.z)) - 2.4f) / 4.f);
    level *= smooth(hi(fabsf(x + 2.5f) - 29.f, fabsf(z - 16.f) - 7.f) / 6.f);
    float lane = smooth((fabsf(x + z * .1667f) - 2.9f) / 3.8f);
    level *= hi(lane, smooth((fabsf(z + 11.f) - 11) / 3));
    level *= smooth((sqrtf(sq(x - padCenter.x) + sq(z - padCenter.z)) - 7.4f) / 5);
    return level * soil + .023f * grain(x, z, .88f) * (1 - level);
}
// Nonuniform grid. Dense around the pressure hull, wider intervals on
// the plains and a final apron of mountains beyond radio range. All 58,081
// samples fit in a single 16-bit vertex address space, except for 0xffff.
constexpr int extent = 120, side = 2 * extent + 1, tileSize = 16, across = (side - 1) / tileSize;
static_assert(side * side < visibility::maxShortVertices);
Vertex points[side][side];
bool gridReady;
Vertex &node(int i, int j) {
    return points[i + extent][j + extent];
}
float coord(int i) {
    int n = abs(i);
    float x = n <= 48    ? n * .72f
              : n <= 72  ? 34.56f + (n - 48) * 1.22f
              : n <= 104 ? 63.84f + (n - 72) * 2.24f
                         : 135.52f + (n - 104) * 3.2f + .281f * sq(n - 104);
    return i < 0 ? -x : x;
}
float indexAt(float p) {
    float x = fabsf(p);
    float n = x < 34.56f ? x / .72f : x < 63.84f ? 48 + (x - 34.56f) / 1.22f : 72 + (x - 63.84f) / 2.24f;
    if (x > 135.52f) {
        // Invert just the last, quadratically stretched strip. Sample
        // within its actual grid edges, not on the analytic parabola.
        int i = int(lo(119, 104 + (sqrtf(10.24f + 1.124f * (x - 135.52f)) - 3.2f) / .562f));
        n = i + (x - coord(i)) / (coord(i + 1) - coord(i));
    }
    return p < 0 ? -n : n;
}
float grade(float x, float z) {
    float u = indexAt(x), v = indexAt(z + 16);
    int i = int(floorf(u)), j = int(floorf(v));
    if (i < -extent || j < -extent || i >= extent || j >= extent)
        return field(x, z);
    u -= i;
    v -= j;
    auto sample = [](int x, int z) { return gridReady ? node(x, z).p.y : field(coord(x), coord(z) - 16); };
    if (u + v < 1)
        return sample(i, j) * (1 - u - v) + sample(i + 1, j) * u + sample(i, j + 1) * v;
    return sample(i + 1, j + 1) * (u + v - 1) + sample(i, j + 1) * (1 - u) + sample(i + 1, j) * (1 - v);
}

struct Tile {
    visibility::Bounds box;
    int first, boulders, rocks, pebbles, step, stop;
};
Tile tiles[across * across];
Batch dust, rubble;

// Only the two small index lists change as a player moves. Loading and
// recycling them uses the existing frame scratch space, never new GL names.
void terrainBuffer(Batch &b, Vertex *data, int size, bool shortIndices) {
    glGenVertexArrays(1, &b.vao);
    glBindVertexArray(b.vao);
    glGenBuffers(1, &b.buf);
    glBindBuffer(BUFFER, b.buf);
    glBufferData(BUFFER, size * sizeof(Vertex), data, 35044);
    vertexLayout();
    glGenBuffers(1, &b.elements);
    glBindBuffer(34963, b.elements);
    b.indexType = shortIndices ? 5123 : 5125;
}
template <class Index> void terrainList(Batch &b, Index *start, int n) {
    b.count = b.solid = n;
    glBindVertexArray(b.vao);
    glBufferData(34963, n * sizeof(Index), start, 35048);
}
void selectTiles() {
    bool groundDirty = false, rockDirty = false;
    for (auto &tile : tiles) {
        int step = 0, stop = tile.first;
        if (visibility::view.visible(tile.box)) {
            auto a = tile.box.low, b = tile.box.high;
            float dx = hi(0, hi(eye.x - b.x, a.x - eye.x)), dz = hi(0, hi(eye.z - b.z, a.z - eye.z));
            float d = dx * dx + dz * dz;
            step = d < sq(quality ? 29 : 20) ? 1 : d < sq(quality ? 77 : 54) ? 2 : d < sq(145) ? 4 : 8;
            stop = d < sq(quality ? 26 : 17)   ? tile.pebbles
                   : d < sq(quality ? 65 : 48) ? tile.rocks
                                               : tile.boulders;
        }
        groundDirty |= step != tile.step;
        rockDirty |= stop != tile.stop;
        tile.step = step;
        tile.stop = stop;
    }
    if (groundDirty) {
        auto start = reinterpret_cast<unsigned short *>(verts), out = start;
        for (int id = 0; id < across * across; ++id) {
            int step = tiles[id].step;
            if (!step)
                continue;
            int a = id / across * tileSize, b = id % across * tileSize;
            auto seam = [&](int other) {
                if (other < 0 || other >= across * across)
                    return step;
                int n = tiles[other].step;
                return n > 0 && n < step ? n : step;
            };
            int left = a ? seam(id - across) : step, right = seam(id + across);
            int top = b ? seam(id - 1) : step, bottom = (id + 1) % across ? seam(id + 1) : step;
            for (int i = 0; i < tileSize; i += step)
                for (int j = 0; j < tileSize; j += step) {
                    int k = (a + i) * side + b + j, x = k + side * step, z = k + step, q = x + step;
                    int l = i == 0 ? left : step, r = i + step == tileSize ? right : step;
                    int u = j == 0 ? top : step, v = j + step == tileSize ? bottom : step;
                    if (l == step && r == step && u == step && v == step) {
                        *out++ = k;
                        *out++ = z;
                        *out++ = x;
                        *out++ = x;
                        *out++ = z;
                        *out++ = q;
                    } else {
                        // Stitch every fine edge to a coarser cell without
                        // skirts, T-junctions, or cracks across a crater rim.
                        int center = (q + k) / 2;
                        auto fan = [&](int origin, int inc, int stride) {
                            for (int n = 0; n < step; n += stride) {
                                *out++ = center;
                                *out++ = origin + inc * n;
                                *out++ = origin + inc * (n + stride);
                            }
                        };
                        fan(k, 1, l);
                        fan(z, side, v);
                        fan(q, -1, r);
                        fan(x, -side, u);
                    }
                }
        }
        terrainList(dust, start, out - start);
    }
    if (rockDirty) {
        auto start = reinterpret_cast<unsigned *>(verts), out = start;
        for (auto &tile : tiles)
            for (int i = tile.first; i < tile.stop; ++i)
                *out++ = i;
        terrainList(rubble, start, out - start);
    }
}
void tri(V a, V b, V c, V tint, int mat = 20) {
    if (count + 3 > MAXV)
        fail("Terrain vertex limit");
    V n = (b - a).cross(c - a).unit();
    if (n.y < 0)
        n = -n;
    V uv{0, 0, float(mat)};
    verts[count++] = {a, n, tint, uv};
    verts[count++] = {b, n, tint, uv};
    verts[count++] = {c, n, tint, uv};
}
void stone(V pos, float r) {
    int sides = r < .22f ? 4 : 7;
    float h = r * (.42f + .61f * rnd()), shift = rnd() * 7;
    V longAxis = X * cosf(shift) + Z * sinf(shift);
    V shortAxis = Y.cross(longAxis) * (.62f + .34f * rnd());
    V tip = pos + Y * h + longAxis * (r * (rnd() - .5f) * .32f);
    V top[7], bottom[7];
    V c = rgb(0xa6a4a1) * (.56f + .48f * rnd());
    for (int i = 0; i < sides; ++i) {
        float a = (i + rnd() * .46f) * PI * 2 / sides;
        V span = (longAxis * cosf(a) + shortAxis * sinf(a)) * r * (.79f + .29f * rnd());
        bottom[i] = pos + span - Y * (r * .26f);
        top[i] = pos + span * (.41f + .56f * rnd()) + Y * h * (.41f + .57f * rnd());
    }
    for (int i = 0; i < sides; ++i) {
        int j = (i + 1) % sides;
        tri(top[i], top[j], tip, c);
        tri(bottom[i], top[i], top[j], c);
        tri(bottom[i], top[j], bottom[j], c);
    }
}
bool reserved(float x, float z) {
    if ((fabsf(x) < 4.4f && z > -.9f && z < 33) || (fabsf(x + z * .1667f) < 1.52f && z > -22 && z < 1) ||
        sq(x - padCenter.x) + sq(z - padCenter.z) < 53 || sq(x - parking.x) + sq(z - parking.z) < 6)
        return true;
    for (auto p : sites)
        if (sq(x - p.x) + sq(z - p.z) < 28)
            return true;
    return false;
}
void makeTerrain() {
    for (int i = -extent; i <= extent; ++i)
        for (int j = -extent; j <= extent; ++j) {
            float x = coord(i), z = coord(j) - 16;
            auto &p = node(i, j);
            p.p = {x, field(x, z), z};
            p.uv = {x, z, 19};
            float tint = .64f + .206f * grain(x, z, .23f) + .115f * grain(z, x, .64f);
            p.c = V{1, .995f, .99f} * tint;
        }
    for (int i = -extent; i <= extent; ++i)
        for (int j = -extent; j <= extent; ++j) {
            V dx = node(i < extent ? i + 1 : i, j).p - node(i > -extent ? i - 1 : i, j).p;
            V dz = node(i, j < extent ? j + 1 : j).p - node(i, j > -extent ? j - 1 : j).p;
            node(i, j).n = dz.cross(dx).unit();
        }
    gridReady = true;
    terrainBuffer(dust, points[0], side * side, true);
    U save = seed;
    seed = 204715;
    int k = 0;
    for (int a = -extent; a < extent; a += tileSize)
        for (int b = -extent; b < extent; b += tileSize) {
            auto &tile = tiles[k++];
            float x0 = coord(a), z0 = coord(b) - 16;
            float x1 = coord(a + tileSize), z1 = coord(b + tileSize) - 16;
            tile.box = {node(a, b).p, node(a, b).p};
            for (int i = a; i <= a + tileSize; ++i)
                for (int j = b; j <= b + tileSize; ++j)
                    tile.box.add(node(i, j).p);
            auto rock = [&](float x, float z, float size) {
                V pos = {x, grade(x, z), z};
                stone(pos, size);
                V half{size * 1.2f, size * 1.2f, size * 1.2f};
                tile.box.add(pos - half);
                tile.box.add(pos + half);
            };
            tile.first = count;
            for (auto r : boulders) {
                if (r.x < x0 || r.x >= x1 || r.z < z0 || r.z >= z1)
                    continue;
                rock(r.x, r.z, r.r);
            }
            tile.boulders = count;
            for (auto r : boulders) {
                if (r.x < x0 || r.x >= x1 || r.z < z0 || r.z >= z1)
                    continue;
                for (int p = 0; p < 9; ++p) {
                    float angle = 6.283f * rnd(), d = r.r * (.6f + rnd() * 1.36f);
                    rock(r.x + d * cosf(angle), r.z + d * sinf(angle), r.r * (.093f + sq(rnd()) * .226f));
                }
            }
            int n = (x1 - x0) * (z1 - z0) > 310 ? 52 : 31;
            for (int i = 0; i < n; ++i) {
                if (i == n / 3)
                    tile.rocks = count;
                float x = x0 + (x1 - x0) * rnd(), z = z0 + (z1 - z0) * rnd();
                if (reserved(x, z))
                    continue;
                float r = (i < n / 3 ? .114f : .037f) + sq(rnd()) * (i < n / 3 ? .18f : .132f);
                rock(x, z, r);
                if (i % 9 == 0)
                    for (int j = 0; j < 3; ++j)
                        rock(x + (rnd() - .5f) * 1.4f, z + (rnd() - .5f) * 1.4f, r * (.15f + .34f * rnd()));
            }
            tile.pebbles = count;
            tile.stop = count;
        }
    seed = save;
    terrainBuffer(rubble, verts, count, false);
    auto indices = reinterpret_cast<unsigned *>(verts);
    for (int i = 0; i < count; ++i)
        indices[i] = i;
    terrainList(rubble, indices, count);
    count = 0;
}
} // namespace eva
