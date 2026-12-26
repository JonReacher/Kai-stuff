#pragma once
// Bake a small world-space light field from the actual structure once per
// load. The four channels store ambient clearance, overhead visibility and
// bounce from the window and service lamps. Smooth interpolation keeps the
// contact shading stable through low resolutions and camera movement.
namespace lighting {
constexpr int w = 56, h = 32, d = 256;
constexpr int cells = w * h * d;
constexpr U target = 0x806f;
U field;
B occupied[cells], illumination[cells][4];
int at(int x, int y, int z) {
    return x + w * (y + h * z);
}
void mark(V p) {
    int x = int(p.x * 8 + 28), y = int(p.y * 8 + 2), z = int(p.z * 8);
    if (unsigned(x) < w && unsigned(y) < h && unsigned(z) < d)
        occupied[at(x, y, z)] = 1;
}
void capture() {
    for (int i = 0; i < count; i += 3) {
        int m = int(verts[i].uv.z);
        if (m == 3 || m == 4 || m == 8 || m == 9 || m == 16)
            continue;
        V o = verts[i].p, a = verts[i + 1].p - o, b = verts[i + 2].p - o;
        V n = a.cross(b);
        if (n.dot(n) < .0001f)
            continue;
        int slices = int(hi(a.len(), b.len()) * 11 + 1);
        for (int j = 0; j <= slices; ++j) {
            float t = float(j) / slices;
            V p = o + a * t, delta = b * (1 - t);
            int length = int(delta.len() * 11 + 1);
            delta = delta * (1.f / length);
            for (int k = 0; k <= length; ++k)
                mark(p + delta * float(k));
        }
    }
}
void finish() {
    // Sparse samples of the surrounding solid angle. Near occluders have
    // much more weight than obstructions on the opposite side of a cabin.
    constexpr int rays[] = {
        1,         w,         w * h,         1 + w,         1 - w,         1 + w * h,    1 - w * h,
        w + w * h, w - w * h, 1 + w + w * h, 1 - w + w * h, 1 + w - w * h, 1 - w - w * h};
    for (int z = 0; z < d; ++z) {
        int t = z % 64;
        int lz = t < 32 ? 16 : 48;
        for (int y = 0; y < h; ++y)
            for (int x = 0; x < w; ++x) {
                int loc = at(x, y, z);
                B *channels = illumination[loc];
                int coverage = 0, horizon = 0;
                if (x >= 3 && x < w - 3 && y >= 3 && y < h - 3 && z >= 3 && z < d - 3) {
                    for (int r : rays) {
                        for (int f : signs) {
                            int step = r * f;
                            coverage += occupied[loc + step]       ? 5
                                        : occupied[loc + step * 2] ? 3
                                        : occupied[loc + step * 3] ? 1
                                                                   : 0;
                        }
                    }
                    if (occupied[loc])
                        coverage += 28;
                    // Soft penumbra from the recessed strips. Stop underneath
                    // the lamp housing so the grille cannot occlude itself.
                    int samples = int(hi(0, 24 - y));
                    int ax = (27 - x) * 256 / (samples + 1), az = (lz - t) * 256 / (samples + 1);
                    for (int k = 1; k < samples; ++k)
                        horizon += occupied[at(x + (ax * k + 128) / 256, y + k, z + (az * k + 128) / 256)];
                }
                channels[0] = B(255 * clamp(1 - coverage * .0106f, .08f, 1.f));
                channels[1] = B(255 * clamp(1 - horizon * .31f, .24f, 1.f));
                // Reflections beside a recessed fluorescent and the two
                // equipment shelves. These do not flicker with head motion.
                float dx = (x - 27.5f) * .125f, py = (y - 1.5f) * .125f, dz = (t + .5f) * .125f;
                float edge = sq(2.14f - fabsf(dx)) + sq(py - 2.51f);
                float spread = sq(hi(0, fabsf(dz - 4.f) - 1.39f));
                float wall = 1.f / (1.f + 2.8f * (edge + spread));
                float window = sq(dx - 2.92f) + sq(py - 1.69f) + sq(hi(0, fabsf(dz - 3.22f) - 1.26f));
                channels[2] = B(255.f / (1.f + .547f * window));
                channels[3] = B(255 * wall);
            }
    }
    glGenTextures(1, &field);
    glActiveTexture(33984 + 6);
    glBindTexture(target, field);
    glVolume(w, h, d, illumination);
    glTexParameteri(target, 10241, 9729);
    glTexParameteri(target, 10240, 9729);
    const int axes[] = {10242, 10243, 32882};
    for (int wrap : axes)
        glTexParameteri(target, wrap, 33071);
    glActiveTexture(33984);
}
} // namespace lighting
