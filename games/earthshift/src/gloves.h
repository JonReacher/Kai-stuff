#pragma once
// A loft follows the joint centres. The cross section is oval at the cuff,
// flatter over the palm and round at the phalanges. Sizes are in metres.
namespace suit {
const V canvas = rgb(0xf2f5f6), lining = rgb(0xaab3b4), thread = rgb(0xdee6ee), rubber = rgb(0x617077),
        seal = rgb(0x505d62), seam = rgb(0x717e80);
struct Loop {
    V p;
    float w, h;
};
template <int N> void loft(const Loop (&path)[N], V guide, V tint, int sides = 10, int mat = 15) {
    Vertex old[16], next[16];
    if (count + 6 * (N - 1) * sides > MAXV)
        fail("Glove vertex limit");
    for (int i = 0; i < N; i++) {
        const auto &prev = path[i ? i - 1 : 0], &cur = path[i], &after = path[i == N - 1 ? i : i + 1];
        V d = after.p - prev.p, axis = d.unit();
        V side = axis.cross(guide);
        if (side.len() < .01f)
            side = axis.cross(fabsf(axis.y) > .8f ? X : Y);
        side = side.unit();
        V across = side.cross(axis);
        float slope = clamp(((prev.w + prev.h) - (after.w + after.h)) * .5f / hi(.0001f, d.len()), -2, 2);
        for (int j = 0; j < sides; j++) {
            float angle = 2 * PI * j / sides, c = cosf(angle), s = sinf(angle);
            V p = cur.p + across * (cur.w * c) + side * (cur.h * s);
            V n = (across * (c * cur.h) + side * (s * cur.w)).unit() + axis * slope;
            next[j] = {p, n.unit(), tint, {float(j) / sides, float(i) / (N - 1), float(mat)}};
        }
        if (i)
            for (int j = 0; j < sides; j++) {
                int k = (j + 1) % sides;
                verts[count++] = old[j];
                verts[count++] = next[j];
                verts[count++] = next[k];
                verts[count++] = old[j];
                verts[count++] = next[k];
                verts[count++] = old[k];
            }
        memcpy(old, next, sizeof(Vertex) * sides);
    }
}
void padPiece(V a, V b, V wide, float w, float h, V color) {
    V d = (b - a).unit();
    loft({{a - d * h * .55f, .001, .001},
          {a, w * .87f, h * .92f},
          {mix(a, b, .39), w, h},
          {b, w * .91f, h * .91f},
          {b + d * h * .55f, .001, .001}},
         wide, color, 8);
}
// All poses use the same joint layout. The joint targets can be blended
// in world space without swapping meshes or hiding a hand between uses.
struct Finger {
    V a, b, c, d;
};
struct Pose {
    V wrist, across, out;
    Finger fingers[5];
    float scale;
};
struct Mount {
    Pose pose;
    bool valid;
};
Mount mounts[2];
void begin() {
    mounts[0].valid = mounts[1].valid = false;
}
Pose blend(Pose p, const Pose &goal, float weight) {
    if (weight <= 0)
        return p;
    if (weight >= 1)
        return goal;
    auto joint = [&](V &v, V to) { v = mix(v, to, weight); };
    joint(p.wrist, goal.wrist);
    joint(p.across, goal.across);
    joint(p.out, goal.out);
    p.scale += (goal.scale - p.scale) * weight;
    for (int i = 0; i < 5; i++) {
        auto &f = p.fingers[i];
        auto &g = goal.fingers[i];
        joint(f.a, g.a);
        joint(f.b, g.b);
        joint(f.c, g.c);
        joint(f.d, g.d);
    }
    return p;
}
Pose handlePose(V center, V top, V out, V curl, float radius, float k, float closed, float trigger = 0) {
    top = top.unit();
    out = (out - top * out.dot(top)).unit();
    curl = (curl - out * curl.dot(out) - top * curl.dot(top)).unit();
    float r = radius / k;
    auto h = [&](float x, float y, float z) { return center + (top * x + out * y + curl * z) * k; };
    Pose p = {h(-.016, r + .034, -.084), top, out, {}, k};
    for (int j = 0; j < 4; j++) {
        float u = .0414f - j * .0276f, bend = closed, e = j == 0 ? trigger : 0;
        float offset = j == 3 ? -.012f : j == 1 ? .004f : 0;
        p.fingers[j] = {h(u, r + .019, .014 + offset),
                        h(u, .74f * r + .007 + .022 * (1 - bend), r + .014 + e + offset),
                        h(u, -r * .64f * bend + .025 * (1 - bend), r + .013 + .03 * (1 - bend) + e + offset),
                        h(u, -r * bend - .012 + .046 * (1 - bend),
                          r * (1 - bend) + .007 + .044 * (1 - bend) + e + offset)};
    }
    p.fingers[4] = {h(.015, r + .01, -.053), h(.045, .006, -r - .022), h(.048, -r * .82, -r - .014),
                    h(.033, -r - .013, -.002)};
    return p;
}
void grip(V center, V top, V out, V curl, float radius, int side, float scale = 1, float closed = 1,
          float trigger = 0) {
    mounts[side > 0] = {handlePose(center, top, out, curl, radius, scale, closed, trigger), true};
}
// The resting hands follow the torso with small counter-swings at each step.
// Lowering the gaze brings the back of the gloves into view.
Pose relaxed(int side) {
    float phase = g.step * PI / .83f, motion = bobScale;
    float swing = side * g.move * sinf(phase) * motion;
    float breath = sinf(g.signal * 1.92f + .35f * side) * motion;
    float lift = clamp(-g.pitch * .74f) * .038f - .031f * g.focus;
    V wrist =
        eye + right * (side * (.261f + .009f * breath) - g.turnSpeed * .008f * motion) +
        forward * (.373f + .054f * swing) +
        up * (-.259f + .009f * side + lift + .009f * swing + .005f * breath - g.tiltSpeed * .006f * motion);
    V along = (forward - right * (.37f * side) + up * (.125f + .07f * swing)).unit();
    V out = (up * .87 + right * (.47 * side)).unit();
    V across = along.cross(out).unit() * side;
    out = across.cross(along) * side;
    auto f = [&](float u, float y, float z) { return wrist + across * u + out * y + along * z; };
    Pose p = {wrist, across, out, {}, 1.055};
    for (int j = 0; j < 4; j++) {
        float u = .043 - j * .0285f, s = j == 3 ? .805f : j == 2 ? .962f : j == 1 ? 1.04f : 1.f;
        float flex = .012f * j + .005f * breath + .005f * swing;
        float base = .101f + (s - 1) * .07f;
        p.fingers[j] = {f(u, 0, base), f(u * 1.052f, -.005f - flex * .45f, base + .044f * s),
                        f(u * 1.09f, -.023f - flex * .80f, base + (.071f - flex * .47f) * s),
                        f(u * 1.10f, -.048f - flex, base + (.081f - flex * .82f) * s)};
    }
    p.fingers[4] = {f(.028, -.016, .03), f(.061, -.035, .052), f(.078, -.05, .083), f(.071, -.068, .111)};
    return p;
}
Pose pointPose(V tip, V normal, float press) {
    V lateral = Y.cross(-normal);
    V d = (-normal - lateral * .25f + Y * (.245f + .075f * press)).unit();
    V a = d.cross(Y).unit();
    V n = a.cross(d).unit();
    float k = 1.078;
    auto h = [&](float x, float y, float z) { return tip + (a * x + n * y + d * z) * k; };
    Pose p = {h(-.042, -.036, -.202), a, n, {}, k};
    p.fingers[0] = {h(0, 0, -.106), h(.002, .008, -.066), h(.002, .005, -.032), h(0, 0, -.008)};
    for (int j = 1; j < 4; j++) {
        float x = -j * .0275f, dz = -.007 * (j - 1);
        p.fingers[j] = {h(x, -.008, -.102 + dz), h(x, -.027, -.067 + dz), h(x, -.06, -.067 + dz),
                        h(x, -.077, -.092 + dz)};
    }
    p.fingers[4] = {h(.004, -.031, -.169), h(.034, -.046, -.139), h(.029, -.068, -.115),
                    h(.008, -.072, -.097)};
    return p;
}
Pose controlPose(int t) {
    bool held = body.engaged == t;
    if (t == CASSETTE || t == COMMISSION)
        return handlePose(fixture(t), Z, X, Y, t == CASSETTE ? .023f : .041f, 1.1f, held ? 1.f : .65f);
    if (t == PLUG)
        return handlePose(fixture(t) - Z * .024, Y, X, Z, .054, 1.10, held ? 1.f : .6f);
    if (t == TUNE) {
        float a = -2.25f + .90f * g.dial;
        return pointPose(fixture(t) - X * .049 + (Y * cosf(a) - Z * sinf(a)) * .072, -X, 0);
    }
    if (t == VALVE || t == RELAY) {
        V point = t == VALVE ? spinner() : leverHandle();
        V standOff = surfaceNormal(t) * (held ? 0.f : .028f);
        return handlePose(point + standOff, -X, -Z, Y, t == VALVE ? .041f : .058f, 1.13f, held ? 1.f : .65f);
    }
    V normal = surfaceNormal(t);
    return pointPose(fixture(t) + normal * (held ? 0.f : .038f), normal,
                     t >= GARDEN && t <= START ? pressDepth(t) : 0.f);
}
void digit(const Finger &f, V across, float r, bool thumb) {
    V a = f.a, b = f.b, c = f.c, d = f.d;
    V first = (b - a).unit(), middle = (c - b).unit(), end = (d - c).unit();
    // A single insulated shell narrows at the flexion creases. The soft
    // overglove wraps around a lighter grey reinforced fingertip.
    loft({{a - first * r, .48f * r, .6f * r},
          {a, r, 1.03f * r},
          {mix(a, b, .34f), r * 1.04f, r},
          {b - first * r * .36f, r * .95f, r * .95f},
          {b, r * .86f, r * .86f},
          {b + middle * r * .34f, r * .952f, r * .948f},
          {c - middle * r * .29f, r * .911f, r * .887f},
          {c, r * .78f, r * .8f},
          {c + end * r * .31f, r * .86f, r * .86f},
          {d, r * .71f, r * .70f},
          {d + end * r * .54f, .001, .001}},
         across, canvas, 10);
    padPiece(c + end * r * .47f, d, across, r * .88f, r * .877f, thumb ? lining : rubber);
    rod(b - first * r * .14f, b + middle * r * .085f, r * .922f, seam, 15, 10);
    rod(c - middle * r * .13f, c + end * r * .05f, r * .84f, seam, 15, 10);
}
// Analytic elbow solve with an outward pole, followed by a continuous
// pressure garment from the shoulder through the elbow to the wrist.
void sleeve(V wrist, V normal, int side, float k) {
    V shoulder = eye + right * (side * .229) - Y * .243f - forward * .057f;
    V span = wrist - shoulder, dir = span.unit();
    V pole = right * (.62f * side) - Y + forward * .06;
    pole = (pole - dir * pole.dot(dir)).unit();
    float length = span.len();
    float bend = sqrtf(hi(.0016f, .354f * .354f - length * length * .25f));
    V elbow = mix(shoulder, wrist, .515f) + pole * bend;
    V axis = (elbow - wrist).unit();
    V tangent = axis.cross(normal);
    if (tangent.len() < .035f)
        tangent = axis.cross(right);
    tangent = tangent.unit();
    V across = tangent.cross(axis);
    auto at = [&](float x) { return wrist + axis * x; };
    float len = (elbow - wrist).len();
    float r = .078f * k;
    // Oblique folds with different pitches break up the cylindrical sleeve.
    loft({{at(-.027), .037f * k, .035f * k},
          {wrist, .047f * k, .042f * k},
          {at(.035), .052f * k, .048f * k},
          {at(.069), .061f * k, .057f * k},
          {at(.093), .071f * k, .067f * k},
          {at(len * .39f), r * .944f, r * .897f},
          {at(len * .49f) + tangent * .003f, r * 1.026f, r * .957f},
          {at(len * .59f), r * .97f, r * .955f},
          {at(len * .72f), r * 1.095f, r},
          {at(len * .81f), r * 1.02f, r * .98f},
          {elbow, r * 1.1f, r * 1.05f},
          {mix(elbow, shoulder, .32f), r * 1.18f, r * 1.12f},
          {shoulder, r * 1.28f, r * 1.24f}},
         across, canvas, 14);
    for (int j = 0; j < 5; j++) {
        float t = .099f + j * (len - .133f) / 5.f;
        float rad = r * (.93f + j * .033f);
        V off = tangent * (sinf(33 * t) * .005) + across * (.004 * cosf(t * 45));
        loft({{at(t - .014), rad * .89f, rad * .87f},
              {at(t) + off, rad * 1.025f, rad * .989f},
              {at(t + .007) + off, rad, rad * .961f},
              {at(t + .018), rad * .938f, rad * .88f}},
             across, j == 0 ? thread : canvas, 12);
    }
    rod(at(.013), at(.071), .060 * k, seal, 0, 16);
    rod(at(.022), at(.063), .064 * k, lining, 15, 18);
    rod(at(.029), at(.056), .065 * k, canvas, 15, 18);
    for (int i = 0; i < 16; i++) {
        float a = PI * i / 8;
        V offset = (across * cosf(a) + tangent * sinf(a)) * (.065f * k);
        rod(at(.031) + offset, at(.054) + offset, .0016, seam, 15, 5);
    }
    rod(at(.071), at(.079), .065 * k, seam, 15, 18);
    // Twin stitched felled seam and an ivory pressure-lock latch.
    for (int s : signs) {
        V a = at(.082) + across * (r * .849f) + tangent * (s * .006);
        for (int i = 1; i <= 7; i++) {
            float t = i / 7.f;
            V b = at(.082 + (len - .10) * t) + across * (r * (.871f + t * .205f)) + tangent * (s * .006);
            rod(a, b, .0023, lining, 15, 5);
            a = b;
        }
    }
    V clasp = at(.043) + across * (.063 * k);
    casting(clasp, axis * .047, tangent * .058, across * .012, .004, lining);
    plane(clasp + across * .0065, axis * .022, tangent * .037, seal);
    for (int j = -1; j <= 1; j++)
        plane(clasp + across * .007 + tangent * (j * .011), axis * .016, tangent * .006, thread, 15);
}
void draw(const Pose &p, int side) {
    float k = p.scale;
    V a = p.across.unit(), n = p.out.unit();
    V front = (p.fingers[0].a + p.fingers[3].a) * .5f;
    V along = (front - p.wrist).unit();
    V mid = mix(p.wrist, front, .55);
    sleeve(p.wrist, n, side, k);
    loft({{p.wrist - along * .024, .036f * k, .029f * k},
          {p.wrist, .045f * k, .034f * k},
          {mix(p.wrist, front, .22), .052f * k, .034f * k},
          {mid, .060f * k, .036f * k},
          {mix(p.wrist, front, .87), .061f * k, .03f * k},
          {front, .057f * k, .023f * k},
          {front + along * .012, .04f * k, .009f * k}},
         a, canvas, 14);
    // Padded metacarpals with twin rows of stitching across the back.
    for (int j = 0; j < 4; j++) {
        auto &f = p.fingers[j];
        float w = j == 3 ? .896f : j == 2 ? .962f : 1.f;
        digit(f, a, .0149f * k * w, false);
        V start = mix(p.wrist, f.a, .40f) + n * (.030f * k);
        V end = mix(p.wrist, f.a, .91f) + n * (.024f * k);
        padPiece(start, end, a, .0125 * k, .0076 * k, thread);
        rod(start + n * .007f, end + n * .006f, .0012, lining, 15, 5);
        padPiece(end + n * .001, mix(f.a, f.b, .43) + n * .012, a, .013, .006, lining);
        for (int i = 0; i < 5; i++) {
            V q = mix(start, end, .2f * i) + a * .008 + n * .005;
            rod(q, q + along * .004, .001, seal, 15, 4);
        }
    }
    for (int j = 0; j < 2; j++) {
        V pos = mix(p.wrist, front, .276f + .05f * j) + n * (.034f * k);
        rod(pos - a * (.036 * k), pos + a * (.036 * k), .0016, seam, 15, 6);
    }
    V patch = mid + n * (.039 * k);
    plane(patch, a * .061, along * .021, seal);
    for (int j = 0; j < 6; j++)
        plane(patch + n * .0007 + a * (.008 * j - .02), a * .004, along * (j % 2 ? .01 : .015),
              j == 0 ? stripe : thread);
    digit(p.fingers[4], n, .0202f * k, true);
}
void drawBody() {
    for (int side : signs) {
        Pose p = relaxed(side);
        auto &m = mounts[side > 0];
        if (m.valid) {
            float raise = kit.lift > .01f ? kit.lift : g.tool;
            p = blend(p, m.pose, smooth(raise * 2.7f));
        }
        if (side > 0 && body.total > 0) {
            float sum = hi(0, 1 - body.total);
            for (int t = SIX; t < NTASK; t++) {
                float w = body.reach[t];
                if (!w)
                    continue;
                sum += w;
                p = blend(p, controlPose(t), w / sum);
            }
        }
        draw(p, side);
    }
}
} // namespace suit
