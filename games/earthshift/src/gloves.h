#pragma once
// A loft follows the joint centres. The cross section is oval at the cuff,
// flatter over the palm and round at the phalanges. Sizes are in metres.
namespace suit {
const V canvas = rgb(0xc5b99c), leather = rgb(0x564f43), pad = rgb(0x262e32), thread = rgb(0xe7d4ab),
        band = rgb(0xe77023);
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
void digit(V a, V b, V c, V tip, V across, float r, bool thumb = false) {
    V d1 = (b - a).unit(), d2 = (c - b).unit(), d3 = (tip - c).unit();
    // Continuous under-glove, double-layer knuckles and a rubber fingertip.
    loft({{a - d1 * r * .65f, r * .34f, r * .4f},
          {a, r, r},
          {b, r * .88f, r * .88f},
          {c, r * .81f, r * .82f},
          {tip, r * .68f, r * .72f},
          {tip + d3 * r * .56f, .001, .001}},
         across, leather, 9);
    padPiece(a, b - d1 * r * .25f, across, r * 1.026, r * 1.06, canvas);
    padPiece(b + d2 * r * .18f, c - d2 * r * .17f, across, r * .94, r * .96, thumb ? canvas : rgb(0x998c73));
    padPiece(c + d3 * r * .14f, tip, across, r * .91, r * .9, pad);
    rod(b - d1 * r * .39, b - d1 * r * .26, r * 1.016, thread, 15, 9);
}
void sleeve(V wrist, V end, V reference, float scale) {
    V axis = (end - wrist).unit(), side = axis.cross(reference).unit(), across = side.cross(axis);
    float k = scale;
    auto at = [&](float v) { return wrist + axis * (k * v); };
    loft({{at(-.054), .034f * k, .033f * k},
          {wrist, .049f * k, .044f * k},
          {at(.053), .059f * k, .054f * k},
          {at(.10), .067f * k, .062f * k},
          {at(.163), .078f * k, .073f * k},
          {at(.275), .088f * k, .076f * k},
          {end, .096f * k, .091f * k}},
         across, canvas, 14);
    // Pressure seal, anodised wrist lock and a hi-vis fabric band.
    for (int j = 0; j < 3; j++)
        rod(at(-.008 + j * .013), at(.001 + j * .013), (.052 + j * .002) * k, pad, 15, 16);
    rod(at(.029), at(.076), .068 * k, ink, 0, 20);
    rod(at(.033), at(.044), .070 * k, steel, 0, 20);
    rod(at(.048), at(.064), .071 * k, band, 0, 20);
    rod(at(.069), at(.079), .070 * k, steel, 0, 20);
    for (int j = 0; j < 4; j++) {
        float v = .098f + j * .034f, r = (.071f + j * .005f) * k;
        loft({{at(v - .013), r * .90f, r * .89f},
              {at(v), r * 1.04f, r},
              {at(v + .011), r, r * .93f},
              {at(v + .015), r * .91f, r * .90f}},
             across, j == 1 ? band : canvas, 14);
    }
    float len = (end - wrist).len() / k;
    for (float t = .232f; t < len - .048f; t += .053f) {
        float r = (.09f + .007f * (t - .23f) / len) * k;
        V wrinkle = side * (.006f * sinf(t * 65) * k);
        loft({{at(t - .019), r * .94f, r * .88f},
              {at(t) + wrinkle, r * 1.06f, r * .98f},
              {at(t + .009), r * 1.04f, r * .94f},
              {at(t + .028), r * .95f, r * .89f}},
             across, rgb(0xacaa96), 14);
    }
    if (len > .34f) {
        rod(at(.26), at(.31), .096 * k, pad, 15, 16);
        rod(at(.265), at(.272), .097 * k, thread, 15, 16);
        rod(at(.292), at(.304), .097 * k, band, 15, 16);
    }
    casting(at(.055) + across * (.069 * k), axis * (.061 * k), side * (.073 * k), across * (.025 * k),
            .006 * k, iron);
    plane(at(.055) + across * (.082 * k), axis * (.028 * k), side * (.054 * k), black);
    for (int j = -1; j <= 1; j++)
        plane(at(.055) + across * (.083 * k) + side * (j * .014 * k), axis * (.015 * k), side * (.007 * k),
              j == 1 ? amber : mint, 3);
}
V elbow(int side) {
    return eye + right * (side < 0 ? -.57f : .41f) - up * .49f + forward * .17f;
}
// top points along the handle towards the index finger. out points from
// the grip to the back of the hand. curl points towards the knuckles.
void grip(V center, V top, V out, V curl, float radius, int side, float scale = 1, float closed = 1,
          float trigger = 0) {
    top = top.unit();
    out = (out - top * out.dot(top)).unit();
    curl = (curl - out * curl.dot(out) - top * curl.dot(top)).unit();
    float k = scale, r = radius / k;
    auto h = [&](float u, float o, float c) { return center + (top * u + out * o + curl * c) * k; };
    V wrist = h(-.018, r + .034, -.068);
    sleeve(wrist, elbow(side), out, k);
    loft({{h(-.018, r + .033, -.086), .034f * k, .029f * k},
          {wrist, .049f * k, .033f * k},
          {h(-.005, r + .023, -.033), .063f * k, .035f * k},
          {h(0, r + .019, .009), .06f * k, .029f * k},
          {h(0, r + .014, .029), .044f * k, .016f * k}},
         top, canvas, 14);
    for (int j = 0; j < 4; j++) {
        float u = .0415f - j * .0276f, bend = closed;
        float sz = j == 3 ? .87f : j == 2 ? .967f : 1.f;
        float extension = j == 0 ? trigger : 0;
        V a = h(u, r + .019, .011);
        V b = h(u, r * .74f + .007 + .022 * (1 - bend), r + .014 + extension);
        V c = h(u, -r * .64f * bend + .025 * (1 - bend), r + .013 + .03 * (1 - bend) + extension);
        V d =
            h(u, -r * bend - .012 + .046 * (1 - bend), r * (1 - bend) + .007 + .044 * (1 - bend) + extension);
        digit(a, b, c, d, top, .0146f * k * sz);
        padPiece(h(u * .89f - .006, r + .047, -.045), h(u, r + .045, .001), top, .0115 * k, .0065 * k, pad);
        padPiece(h(u, r + .040, .008), h(u, r + .032, .022), top, .011 * k, .004 * k, leather);
    }
    // Opposed thumb on the camera-facing side of each handle.
    V a = h(.015, r + .01, -.048), b = h(.045, .006, -r - .022);
    V c = h(.048, -r * .82, -r - .014), d = h(.033, -r - .013, -.002);
    digit(a, b, c, d, top, .0205f * k, true);
    rod(h(-.052, r + .046, -.047), h(.045, r + .046, -.047), .002 * k, thread, 15, 8);
}
// Index extension for switches and pushbuttons. The remaining fingers close
// against the palm while the fingertip follows the moving cap.
void point(V tip, V outward, V lateral, float press) {
    V d = (-outward - lateral * .32f + Y * (.36f + .09f * press)).unit();
    V a = d.cross(Y).unit();
    if (a.dot(lateral) < 0)
        a = -a;
    V n = d.cross(a).unit();
    if (n.y < 0)
        n = -n;
    float k = 1.17f;
    auto h = [&](float x, float y, float z) { return tip + (a * x + n * y + d * z) * k; };
    V wrist = h(.042, -.036, -.202);
    sleeve(wrist, elbow(1), n, k);
    loft({{h(.042, -.037, -.227), .033f * k, .024f * k},
          {wrist, .048f * k, .030f * k},
          {h(.041, -.023, -.15), .063f * k, .036f * k},
          {h(.042, -.018, -.104), .059f * k, .032f * k},
          {h(.04, -.02, -.085), .038f * k, .016f * k}},
         a, canvas, 14);
    digit(h(0, 0, -.107), h(-.005, .009, -.066), h(-.002, .006, -.032), h(0, 0, -.008), a, .0158 * k);
    for (int i = 1; i < 4; i++) {
        float x = i * .0275f;
        digit(h(x, -.01, -.106), h(x, -.035, -.076), h(x, -.068, -.089), h(x, -.068, -.117), a,
              (.016f - i * .0007f) * k);
    }
    for (int j = 0; j < 4; j++) {
        float x = j * .0275f;
        padPiece(h(x, .007, -.153), h(x, .012, -.114), a, .012 * k, .007 * k, pad);
    }
    digit(h(-.004, -.031, -.169), h(-.03, -.046, -.139), h(-.022, -.068, -.115), h(-.006, -.068, -.097), n,
          .019 * k, true);
}
} // namespace suit
// A short lean moves the camera into reach. It does not move the collision
// body, change the original aim, or let the operator cross a closed door.
void contactView() {
    if (!hand.active())
        return;
    int t = hand.task;
    V point = jobs[t].p;
    V normal = breaker(t) || t == GARDEN || t == RADIO ? X : t == VALVE ? -X : -Z;
    V lateral = Y.cross(-normal);
    float range = t == VALVE ? 1.27f : t == RELAY ? 1.02f : .88f;
    if (t == VALVE)
        point = point - X * .11 - Y * .123;
    if (t == RELAY)
        point.y = 1.17;
    if (t >= GARDEN)
        point.y += .19;
    V target =
        point + normal * range - lateral * (t == RELAY ? .36f : .182f) + Y * (t >= GARDEN ? .33f : .185f);
    float blend = hand.weight();
    V dir = mix(forward, (point - target).unit(), blend).unit();
    eye = mix(eye, target, blend);
    forward = dir;
    right = Y.cross(forward).unit();
    up = forward.cross(right);
    focal += (1.58f - focal) * blend;
}
void reachGlove() {
    int t = hand.task;
    if (t < 0)
        return;
    float grasp = smooth(clamp((hand.age - .12f) / .30f)) * smooth(clamp(1 - hand.exit / .245f));
    if (grasp < .01f)
        return;
    float open = smooth(clamp((hand.age - .31f) / .125f)) * smooth(clamp(1 - hand.exit / .095f));
    V from = eye + forward * .43f + right * .235f - up * .47f;
    auto reach = [&](V p) { return mix(from, p, grasp) + right * (.09f * sinf(grasp * PI)); };
    if (t == RELAY) {
        suit::grip(reach(leverHandle()), -X, -Z, Y, .058f, 1, 1.46, open);
    } else if (t == VALVE) {
        suit::grip(reach(spinner()), X, -Z, Y, .041f, 1, 1.39, open);
    } else {
        V outward = t == START ? -Z : X;
        V contact = breaker(t) ? switchFace(t) : buttonFace(t);
        suit::point(reach(contact), outward, Y.cross(-outward), pressDepth(t));
    }
}
