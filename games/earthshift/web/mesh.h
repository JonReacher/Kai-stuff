#pragma once
// Small, ordered groups of triangles from the immutable station. Filtering an
// index list retains the original draw order and leaves the vertex data on
// the GPU. The index buffer changes only when a group enters or leaves view.
namespace visibility {
// Each group starts and ends on a triangle boundary. Keeping the source
// order matters for overlaid signs and small, coplanar details.
constexpr int groupSize = 36;
constexpr int maxShortVertices = 65535; // WebGL 2 reserves index 0xffff for primitive restart

struct Bounds {
    V low, high;
    void add(V p) {
        low = {lo(low.x, p.x), lo(low.y, p.y), lo(low.z, p.z)};
        high = {hi(high.x, p.x), hi(high.y, p.y), hi(high.z, p.z)};
    }
};

struct Plane {
    V n;
    float offset;

    void set(V normal, V origin) {
        n = normal;
        offset = normal.dot(origin) - .0001f;
    }
    bool excludes(Bounds b) const {
        V support{n.x < 0 ? b.low.x : b.high.x, n.y < 0 ? b.low.y : b.high.y, n.z < 0 ? b.low.z : b.high.z};
        return n.dot(support) < offset;
    }
};

struct Aperture {
    Plane planes[4];
    bool excludes(Bounds box) const {
        for (auto &p : planes)
            if (p.excludes(box))
                return true;
        return false;
    }
};
struct Frustum {
    Aperture camera, through[3];
    V origin;
    bool active, insideStation;

    void prepare(V eye, V forward, V right, V up, float xScale, float yScale) {
        origin = eye;
        active = insideStation = true;
        camera.planes[0].set(forward - right * xScale, eye);
        camera.planes[1].set(forward + right * xScale, eye);
        camera.planes[2].set(forward - up * yScale, eye);
        camera.planes[3].set(forward + up * yScale, eye);
        // Planes of a conservative cone from the camera through each open
        // bulkhead. The posts bound the opening to +/-1.12 m and 2.626 m high.
        for (int i = 0; i < 3; i++) {
            float z = 8.f * (i + 1) - eye.z;
            float d = fabsf(z), sign = z < 0 ? -1 : 1;
            auto &q = through[i].planes;
            q[0].set({d, 0, (1.14f + eye.x) * sign}, eye);
            q[1].set({-d, 0, (1.14f - eye.x) * sign}, eye);
            q[2].set({0, d, (.03f + eye.y) * sign}, eye);
            q[3].set({0, -d, (2.65f - eye.y) * sign}, eye);
        }
    }
    bool visible(Bounds box) const {
        if (camera.excludes(box))
            return false;
        if (!insideStation)
            return true;
        for (int i = 0; i < 3; i++) {
            float z = (i + 1) * 8.f;
            // Inside the throat the portal can intersect the near plane.
            // Skip its cone entirely, including the degenerate eye.z == z case.
            if (fabsf(origin.z - z) < .1f)
                continue;
            if ((origin.z < z ? box.low.z > z : box.high.z < z) && through[i].excludes(box))
                return false;
        }
        return true;
    }
} view;

struct Group {
    Bounds box;
    int first, size;
    bool visible;
};
struct Mesh {
    unsigned short *source, *dest;
    Group *groups;
    int end[3], n;

    static Mesh *build(Vertex *v, const U *indices, int solid, int all, int depth) {
        auto *m = (Mesh *)calloc(1, sizeof(Mesh));
        int total = all + depth;
        if (!m)
            fail("No room index storage");
        m->groups = (Group *)calloc(total / groupSize + 3, sizeof(Group));
        m->source = (unsigned short *)malloc(sizeof(unsigned short) * total * 2);
        if (!m->groups || !m->source)
            fail("No room index storage");
        m->dest = m->source + total;
        int cursor = 0;
        int lengths[] = {solid, all, total};
        for (int pass = 0; pass < 3; ++pass) {
            while (cursor < lengths[pass]) {
                Group &g = m->groups[m->n++];
                g.first = cursor;
                g.box.low = g.box.high = v[indices[cursor]].p;
                int stop = cursor + groupSize;
                while (cursor < lengths[pass] && cursor < stop) {
                    m->source[cursor] = (unsigned short)indices[cursor];
                    g.box.add(v[indices[cursor]].p);
                    cursor++;
                }
                g.size = cursor - g.first;
                g.visible = true;
            }
            m->end[pass] = m->n;
        }
        return m;
    }
    bool update(int &solid, int &all, int &depth) {
        bool dirty = false;
        for (int i = 0; i < n; ++i) {
            bool visible = view.visible(groups[i].box);
            dirty |= visible != groups[i].visible;
            groups[i].visible = visible;
        }
        if (!dirty)
            return false;
        int cursor = 0, i = 0, counts[3];
        for (int pass = 0; pass < 3; ++pass) {
            for (; i < end[pass]; i++) {
                Group &g = groups[i];
                if (g.visible) {
                    memcpy(dest + cursor, source + g.first, g.size * sizeof(unsigned short));
                    cursor += g.size;
                }
            }
            counts[pass] = cursor;
        }
        solid = counts[0];
        all = counts[1];
        depth = counts[2] - all;
        return true;
    }
};

// Compare the exact attributes in six word loads. This avoids a byte-wise
// libc call per candidate on WASM while keeping hard edges and UV seams.
bool sameVertex(const Vertex &a, const Vertex &b) {
    uint64_t x[6], y[6];
    static_assert(sizeof(a) == sizeof(x));
    memcpy(x, &a, sizeof(a));
    memcpy(y, &b, sizeof(b));
    uint64_t diff = 0;
    for (int i = 0; i < 6; i++)
        diff |= x[i] ^ y[i];
    return !diff;
}
// A direct-mapped cache bounds the CPU work even on a pathological mesh.
struct VertexCache {
    int cache[4096] = {}, unique = 0;

    int insert(Vertex *verts, int i) {
        // Match by position first, then check all attributes. The hash
        // collision case simply emits an extra vertex.
        U xyz[3];
        memcpy(xyz, &verts[i].p, sizeof(xyz));
        U key = (xyz[0] * 73856093u + xyz[1] * 19349663u + xyz[2] * 83492791u) >> 20;
        int hit = cache[key] - 1;
        if (hit >= 0 && sameVertex(verts[i], verts[hit]))
            return hit;
        verts[unique] = verts[i];
        cache[key] = unique + 1;
        return unique++;
    }
};

// Controls, instruments and suit joints emit new triangles each frame.
// Reuse the index scratch space but start a fresh cache with each pose.
unsigned short stream[maxShortVertices];
int indexStream(Vertex *verts, int &count, int &solid) {
    VertexCache cache;
    int first = 0, written = 0;
    for (int pass = 0; pass < 2; pass++) {
        int end = pass ? count : solid;
        while (first < end) {
            int stop = first + groupSize;
            if (stop > end)
                stop = end;
            if (view.active) {
                Bounds box = {verts[first].p, verts[first].p};
                for (int j = first + 1; j < stop; ++j)
                    box.add(verts[j].p);
                if (!view.visible(box)) {
                    first = stop;
                    continue;
                }
            }
            for (; first < stop; ++first)
                stream[written++] = (unsigned short)cache.insert(verts, first);
        }
        if (!pass)
            solid = written;
    }
    count = written;
    return cache.unique;
}
} // namespace visibility
