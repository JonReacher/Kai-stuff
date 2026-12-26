#pragma once
// Exterior geometry in metres. Each model is built once in local coordinates.
// 17 = crinkled thermal blanket, 18 = sealed glazing. Placards share the
// station font atlas. All other surface IDs match the interior hardware.
namespace lunar_models {
const V snow = rgb(0xdde6e9), frost = rgb(0xa8bdc7), ceramic = rgb(0xe0dbcd), alloy = rgb(0x778b96),
        graphite = rgb(0x283443), rubber = rgb(0x0d141f), lapis = rgb(0x154674), azure = rgb(0x377fa3),
        hazard = rgb(0xf3a63b), scarlet = rgb(0xcb4a32), gold = rgb(0xe4a342), gasket = rgb(0x382d25),
        glass = rgb(0x193852), whiteLamp = rgb(0xd3f5ff), amberLamp = rgb(0xffab44);

// Octagonal pressure shells and nested bezels. Connect sections with a
// narrow bevel, a return lip, or a whole wall using the same eight seams.
struct Profile {
    V p[8];
    Profile(V o, V x, V y, float w, float h, float cut) {
        V a = x * (w * .5f), b = y * (h * .5f);
        V c = a - x * cut, d = b - y * cut;
        p[0] = o - c - b;
        p[1] = o + c - b;
        p[2] = o + a - d;
        p[3] = o + a + d;
        p[4] = o + c + b;
        p[5] = o - c + b;
        p[6] = o - a + d;
        p[7] = o - a - d;
    }
};
void skin(V a, V b, V c, V d, V color, int mat = 14) {
    quad(a, b, c, d, (b - a).cross(d - a).unit(), color, mat);
}
void join(const Profile &a, const Profile &b, V color, int mat = 14) {
    for (int i = 0; i < 8; ++i) {
        int j = (i + 1) & 7;
        skin(a.p[i], a.p[j], b.p[j], b.p[i], color, mat);
    }
}
void lid(const Profile &s, V color, int mat = 14) {
    skin(s.p[0], s.p[1], s.p[2], s.p[7], color, mat);
    skin(s.p[7], s.p[2], s.p[3], s.p[6], color, mat);
    skin(s.p[6], s.p[3], s.p[4], s.p[5], color, mat);
}
void bezel(Rack r, float x, float y, float depth, float w, float h, float corner, float bevel, float relief,
           V frame, V fill, int mat = 14) {
    V o = r.pt(x, y, depth);
    Profile base(o, r.a, Y, w, h, corner);
    Profile face(o + r.b * relief, r.a, Y, w - 2 * bevel, h - 2 * bevel, corner - bevel * .55f);
    join(base, face, frame);
    lid(face, fill, mat);
}

// Open surfaces of revolution. Adjacent bands share their seams, avoiding
// hidden end caps on every rib and suspension joint.
void curvedQuad(V a, V b, V c, V d, V na, V nb, V nc, V nd, V color, int mat, int i, int sides) {
    // Same triangle order as quad(), with independent corner normals.
    if (count + 6 > MAXV)
        fail("Scene vertex limit");
    float u = float(i - 1) / sides, v = float(i) / sides, m = float(mat);
    Vertex A = {a, na, color, {u, 0, m}}, C = {c, nc, color, {v, 1, m}};
    verts[count++] = A;
    verts[count++] = {b, nb, color, {v, 0, m}};
    verts[count++] = C;
    verts[count++] = C;
    verts[count++] = {d, nd, color, {u, 1, m}};
    verts[count++] = A;
}
void sleeve(V a, V b, float r, float end, V color, int mat = 14, int n = 10) {
    V axis = (b - a).unit();
    V u = axis.cross(fabsf(axis.y) > .9f ? X : Y).unit(), v = axis.cross(u);
    V prev = u;
    float slope = (r - end) / (b - a).len();
    for (int i = 1; i <= n; ++i) {
        float t = 2 * PI * i / n;
        V next = u * cosf(t) + v * sinf(t);
        V left = (prev + axis * slope).unit(), right = (next + axis * slope).unit();
        V p = a + prev * r, q = a + next * r, s = b + next * end, e = b + prev * end;
        curvedQuad(p, q, s, e, left, right, right, left, color, mat, i, n);
        prev = next;
    }
}
void tube(V a, V b, float radius, V color, int sides = 8) {
    sleeve(a, b, radius, radius, color, 14, sides);
}
void band(V a, V b, float t, float w, float rad, V col, int mat = 14) {
    V c = mix(a, b, t), d = (b - a).unit() * (w * .5f);
    rod(c - d, c + d, rad, col, mat, 10);
}
// Sweep a hexagonal hose along a planar quadratic bend. At an elbow, both
// spans use the same cross-section so no background shows through the join.
void conduit(V a, V b, V c, float radius, V tint) {
    V u = (b - a).cross(c - b).unit();
    if (u.len() < .99f) {
        tube(a, c, radius, tint, 6);
        return;
    }
    V p = a, n[2][7];
    for (int i = 0; i <= 6; i++) {
        float t = i / 6.f;
        V q = mix(mix(a, b, t), mix(b, c, t), t);
        V v = mix(b - a, c - b, t).unit().cross(u);
        V *from = n[1 - i % 2], *to = n[i % 2];
        for (int j = 0; j <= 6; j++) {
            float phase = j * PI / 3;
            to[j] = u * cosf(phase) + v * sinf(phase);
            if (i && j)
                curvedQuad(p + from[j - 1] * radius, p + from[j] * radius, q + to[j] * radius,
                           q + to[j - 1] * radius, from[j - 1], from[j], to[j], to[j - 1], tint, 14, j, 6);
        }
        p = q;
    }
}
void fixture(Rack r, float x, float y, float d, float w, V tint) {
    r.slab(x, y, d, w, w * .39f, w * .25f, graphite);
    r.face(x, y, d + w * .131f, w * .80f, w * .22f, tint, 3);
    for (int s : signs)
        r.slab(x + w * .276f * s, y, d + w * .146f, w * .042f, w * .27f, w * .05f, alloy);
}

// One spun reflector, stiffening ribs behind the bowl, tripod and feed.
// The optical axis passes through the vertex, with the feed at its focus.
void dish(V vertex, V axis, float radius, int sectors) {
    axis = axis.unit();
    V u = axis.cross(Y).unit(), v = u.cross(axis);
    auto radial = [&](float t) { return u * cosf(t) + v * sinf(t); };
    auto point = [&](V dir, float k) { return vertex + (dir * k + axis * (k * k * .295f)) * radius; };
    int rings = sectors > 20 ? 7 : 4;
    rod(vertex - axis * radius * .18f, vertex + axis * radius * .096f, radius * .201f, alloy, 14, 16);
    for (int j = 0; j < sectors; j++) {
        float t = 2 * PI * j / sectors;
        V a = radial(t), b = radial(t + 2 * PI / sectors);
        for (int k = 0; k < rings; k++) {
            float i = .175f + .825f * k / rings, o = .175f + .825f * (k + 1) / rings;
            V p = point(a, i), q = point(a, o), r = point(b, o), s = point(b, i);
            V panel = j % 3 == 1 ? ceramic : snow;
            skin(p, q, r, s, panel);
            if (sectors > 20 && k == rings - 1) {
                V gap = axis * (radius * .002f);
                skin(point(a, .951f) + gap, q + gap, r + gap, point(b, .951f) + gap, frost);
            }
            if (j % 3 == 0 && sectors > 20)
                tube(p - axis * radius * .036f, q - axis * radius * .036f, .018f * radius, alloy, 6);
        }
        skin(point(a, 1), point(b, 1), point(b, 1) - axis * .049f * radius,
             point(a, 1) - axis * .049f * radius, graphite);
        if (j % 3 == 0) {
            V inner = vertex - axis * .177f * radius, outer = point(a, .91f) - axis * .043f * radius;
            tube(inner, outer, .015f * radius, alloy, 6);
            if (sectors > 20) {
                V c = radial(t + 6 * PI / sectors);
                // Rear space frame ring carries azimuth torque to the rim.
                V rib = mix(inner, outer, .68f);
                V next = mix(inner, point(c, .91f) - axis * .043f * radius, .68f);
                tube(rib, next, .013f * radius, graphite, 6);
                tube(rib, point(c, .874f) - axis * .064f * radius, .008f * radius, alloy, 6);
            }
        }
    }
    V focus = vertex + axis * (radius * .847f);
    for (int j = 0; j < 3; j++) {
        V arm = radial(PI * 2 * j / 3 + PI * .5f);
        V anchor = point(arm, .9f), tip = focus + arm * radius * .084f;
        tube(anchor, tip, radius * .016f, graphite);
        if (sectors > 20) {
            band(anchor, tip, .033f, radius * .072f, radius * .03f, alloy);
            band(anchor, tip, .81f, radius * .093f, radius * .019f, frost);
        }
    }
    rod(focus - axis * radius * .101f, focus + axis * radius * .114f, radius * .10f, gold, 17);
    rod(focus - axis * radius * .125f, focus - axis * radius * .069f, radius * .128f, rubber, 14);
    rod(focus + axis * radius * .10f, focus + axis * radius * .15f, radius * .117f, snow, 14);
}

// LARK 07. Origin is the ground-plane centre of the landing gear. The
// four main bells have a 0.40 m exit radius, at (+/-1.07, .86, +/-1.07).
void engine(V o) {
    auto at = [&](float h) { return o + Y * h; };
    const V steelBlue = rgb(0x435060);
    sleeve(at(1.54f), at(1.392f), .35f, .19f, steelBlue, 14, 20);
    sleeve(at(1.392f), at(1.14f), .19f, .335f, alloy, 14, 20);
    sleeve(at(1.14f), at(.86f), .335f, .40f, steelBlue, 14, 20);
    sleeve(at(.86f), at(1.39f), .374f, .154f, rubber, 14, 20);
    sleeve(at(.86f), at(.868f), .40f, .374f, alloy, 14, 20);
    rod(at(1.40f), at(1.62f), .245f, rubber, 14, 20);
    for (int j = 0; j < 6; j++) {
        float t = j / 5.f, h = .881f + t * .237f, rad = .409f - .056f * t;
        sleeve(at(h), at(h + .012f), rad, rad - .004f, j == 0 ? frost : alloy, 14, 20);
    }
    sleeve(at(1.529f), at(1.448f), .402f, .309f, frost, 14, 20);
    rod(at(1.499f), at(1.574f), .466f, graphite, 14, 16);
    for (int s : signs) {
        V a = at(1.41f) + X * (s * .203f), b = at(1.645f) + X * (s * .4f);
        tube(a, b, .034f, alloy);
        band(a, b, .68f, .093f, .046f, ceramic);
        // Paired propellant inlets on either side of the injector.
        V flange = at(1.428f) + Z * (s * .257f);
        V feed = at(1.561f) + Z * (s * .514f);
        conduit(flange, at(1.334f) + Z * (s * .497f), feed, .042f, s < 0 ? alloy : hazard);
        tube(feed - Y * .053f, feed + Y * .044f, .058f, graphite);
    }
}

void leg(int x, int z) {
    V axis = V{float(x), 0, float(z)}.unit(), tangent = axis.cross(Y);
    V pad = {3.12f * x, 0, 3.12f * z};
    V ankle = pad + Y * .363f, knee = axis * 2.60f + Y * 2.45f;
    rod(pad, pad + Y * .096f, .46f, graphite, 14, 16);
    sleeve(pad + Y * .067f, pad + Y * .244f, .461f, .26f, gold, 17, 16);
    rod(pad + Y * .244f, pad + Y * .366f, .261f, alloy, 14, 16);
    rod(pad + Y * .249f, pad + Y * .291f, .285f, graphite, 14, 16);
    for (int i = 0; i < 6; i++) {
        V dir = axis * cosf(PI * i / 3) + tangent * sinf(PI * i / 3);
        tube(pad + dir * .442f + Y * .104f, pad + dir * .256f + Y * .258f, .016f, alloy, 6);
    }
    rod(ankle - tangent * .252f, ankle + tangent * .252f, .125f, graphite, 14, 12);
    for (int s : signs) {
        rod(ankle + tangent * .24f * s, ankle + tangent * .278f * s, .082f, ceramic, 14, 8);
        V p = axis * 1.87f + tangent * (s * .84f) + Y * 1.61f,
          q = mix(ankle, knee, .235f) + tangent * (s * .076f);
        tube(p, q, .066f, alloy);
        band(p, q, .15f, .122f, .083f, graphite);
        band(p, q, .413f, .742f, .081f, gold, 17);
        band(p, q, .597f, .122f, .084f, graphite);
        V a = knee + tangent * .117f * s, b = axis * 2.09f + tangent * (s * .59f) + Y * 2.91f;
        tube(a, b, .094f, alloy);
        tube(ankle + tangent * .162f * s, mix(ankle, knee, .223f) + tangent * .072f * s, .042f, frost);
        rod(knee + tangent * .203f * s, knee + tangent * .256f * s, .103f, alloy, 14, 8);
    }
    // Sliding piston, crumple sleeve, tie rod and braided hydraulic hose.
    V mid = mix(ankle, knee, .53f);
    tube(ankle, knee, .098f, frost, 12);
    band(ankle, knee, .246f, .24f, .141f, graphite);
    band(ankle, knee, .696f, 1.41f, .148f, snow);
    band(ankle, knee, .817f, .726f, .151f, gold, 17);
    for (int i = 0; i < 5; i++)
        band(ankle, knee, .474f + .031f * i, .044f, .16f, i == 3 ? hazard : graphite);
    band(ankle, knee, .938f, .16f, .177f, graphite);
    rod(knee - tangent * .209f, knee + tangent * .209f, .184f, graphite, 14, 12);
    conduit(knee + tangent * .172f, mid + tangent * .45f, mid + tangent * .12f, .019f, rubber);
    solid(axis * 2.29f + Y * 2.46f, tangent * .534f, Y * .62f, axis * .424f, graphite);
    tube(axis * 2.28f + Y * 2.46f, knee, .157f, alloy);
    for (int s : signs)
        tube(axis * 2.07f + tangent * (s * .28f) + Y * 1.64f, knee + tangent * (s * .147f), .061f, alloy);
}

Profile deck(float y, float side, float front, float cut) {
    return Profile(Y * y, X, Z, 2 * side, 2 * front, cut);
}
void descentStage() {
    for (int x : signs)
        for (int z : signs) {
            leg(x, z);
            engine({1.07f * x, 0, 1.07f * z});
        }
    Profile floor = deck(1.56f, 1.96f, 1.96f, 1.00f), lower = deck(1.78f, 2.12f, 2.12f, 1.13f);
    Profile upper = deck(2.79f, 2.12f, 2.12f, 1.13f), crown = deck(2.97f, 1.96f, 1.96f, 1.f);
    lid(floor, graphite);
    join(floor, lower, graphite);
    join(lower, upper, gold, 17);
    join(upper, crown, alloy);
    lid(crown, graphite);
    join(deck(1.755f, 2.132f, 2.132f, 1.129f), deck(1.835f, 2.132f, 2.132f, 1.129f), rubber);
    join(deck(2.742f, 2.137f, 2.137f, 1.129f), deck(2.792f, 2.137f, 2.137f, 1.129f), graphite);
    // Panel seams, tie-downs, blanket tabs and guarded docking lamps.
    for (int j = 0; j < 8; j++) {
        V p = lower.p[j], q = lower.p[(j + 1) % 8], a = (q - p).unit(), n = Y.cross(a);
        Rack side(mix(p, q, .5f), a);
        float w = (q - p).len();
        for (int i = -2; i <= 2; i++) {
            float x = .19f * w * i;
            side.face(x, .5f, .008f, .178f * w, .839f, i % 2 ? gold : rgb(0xd8953c), 17);
            for (int k : signs)
                side.face(x, .51f + k * .367f, .014f, .076f, .047f, gasket);
        }
        tube(p + n * .024f, p + n * .024f + Y * 1.022f, .039f, graphite);
        if (j % 2)
            continue;
        for (int s : signs) {
            side.slab(.866f * s, .5f, .046f, .127f, .913f, .105f, graphite);
            side.face(.866f * s, .55f, .11f, .071f, .513f, frost);
            fixture(side, .835f * s, .821f, .122f, .32f, whiteLamp);
            side.slab(.868f * s, .118f, .115f, .16f, .131f, .04f, scarlet);
        }
        if (j == 4)
            continue;
        side.slab(0, .533f, .048f, 1.215f, .715f, .093f, rubber);
        side.face(0, .533f, .098f, 1.154f, .65f, snow);
        side.face(0, .761f, .104f, 1.154f, .131f, lapis);
        side.sign(-.22f, .313f, .108f, j == 0 ? "LIFT" : "07", .465f, lapis, 2);
        side.face(.325f, .46f, .108f, .324f, .298f, graphite, 2);
        side.sign(.0f, .737f, .11f, "LUNAR   /   TRANSPORT", .071f, snow, 1);
    }
    // Exposed cross-braces and the centre sensor on the underside.
    for (int s : signs) {
        V u = s < 0 ? X : Z, v = s < 0 ? Z : X;
        for (int j : signs)
            solid(Y * (1.517f + s * .006f) + u * (.43f * j), v * 3.81f, Y * .099f, u * .087f, alloy);
        conduit(Y * 1.57f + u * 1.86f, Y * 1.12f + v * .36f, Y * 1.57f - u * 1.86f, .054f, gold);
    }
    // Short-range altimeters, belly heat shields and tie brackets.
    for (int i = 0; i < 4; i++) {
        V u = i < 2 ? X : Z, v = i < 2 ? Z : X;
        V outward = u * (i % 2 ? 1 : -1);
        V p = outward * 1.681f + Y * 1.528f;
        solid(p, outward * .42f, v * .698f, Y * .146f, gold, 17);
        solid(p - Y * .094f, outward * .341f, v * .581f, Y * .084f, graphite);
        for (int j : signs) {
            V q = p + v * (.187f * j);
            rod(q - Y * .107f, q - Y * .157f, .076f, alloy, 14, 10);
            rod(q - Y * .157f, q - Y * .169f, .053f, whiteLamp, 3, 10);
            solid(p + v * (j * .609f), v * .224f, Y * .121f, outward * .406f, alloy);
            V bolt = p + v * (j * .609f) - Y * .056f;
            rod(bolt, bolt - Y * .053f, .081f, graphite, 14, 6);
        }
        V a = outward * .654f + Y * 1.564f;
        solid(a, outward * .223f, v * .643f, Y * .072f, alloy);
        solid(a - Y * .051f, outward * .146f, v * .536f, Y * .041f, graphite);
    }
    rod(Y * 1.54f, Y * 1.37f, .41f, alloy, 14, 16);
    rod(Y * 1.39f, Y * 1.31f, .307f, rubber, 14, 16);
    rod(Y * 1.31f, Y * 1.28f, .216f, glass, 18, 16);
}
// Faceted bridge with raked, recessed windows. The two centre panes toe in
// at the sill to give the pilot a view of the footpads on final approach.
void canopyPane(V a, V b, V c, V d) {
    V center = (a + b + c + d) * .25f;
    V n = (d - a).cross(b - a).unit();
    V corners[] = {a, b, c, d};
    Profile outer(center, X, Y, 1, 1, .1f), lip = outer, inner = outer;
    for (int i = 0; i < 4; i++) {
        V p = corners[i], q = corners[(i + 1) & 3];
        for (int j = 0; j < 2; j++) {
            V v = mix(p, q, j ? .87f : .13f);
            outer.p[2 * i + j] = v;
            lip.p[2 * i + j] = mix(v, center, .09f) + n * .037f;
            inner.p[2 * i + j] = mix(v, center, .17f) + n * .012f;
        }
    }
    join(outer, lip, frost);
    join(lip, inner, rubber);
    lid(inner, glass, 18);
}
void cabin() {
    Profile waist = deck(2.952f, 1.46f, 1.47f, .79f), low = deck(3.14f, 1.73f, 1.66f, .81f);
    Profile belt = deck(4.336f, 1.73f, 1.66f, .81f), sill = deck(4.52f, 1.685f, 1.606f, .80f);
    Profile brow = deck(5.58f, 1.80f, 1.89f, .865f), roof = deck(5.725f, 1.80f, 1.89f, .865f);
    Profile ridge = deck(6.023f, 1.422f, 1.443f, .72f);
    join(waist, low, graphite);
    join(low, belt, snow, 0);
    join(belt, sill, lapis);
    join(sill, brow, graphite);
    join(brow, roof, snow);
    join(roof, ridge, ceramic, 0);
    lid(ridge, frost);
    join(deck(3.24f, 1.738f, 1.668f, .815f), deck(3.32f, 1.738f, 1.668f, .815f), azure);
    join(deck(4.006f, 1.738f, 1.668f, .815f), deck(4.34f, 1.738f, 1.668f, .815f), lapis);
    join(deck(5.565f, 1.816f, 1.903f, .87f), deck(5.611f, 1.816f, 1.903f, .87f), alloy);
    for (int j = 0; j < 8; j++) {
        int k = (j + 1) & 7;
        V a = sill.p[j], b = sill.p[k], c = brow.p[k], d = brow.p[j];
        V n = (d - a).cross(b - a).unit();
        if (j == 3 || j == 4 || j == 5) {
            auto sample = [&](float x, float y) { return mix(mix(a, b, x), mix(d, c, x), y) + n * .008f; };
            if (j == 4) {
                for (int i = 0; i < 2; i++) {
                    float l = .5f * i + .029f, r = l + .444f;
                    canopyPane(sample(l, .043f), sample(r, .043f), sample(r, .96f), sample(l, .96f));
                }
                tube(sample(.5f, -.14f), sample(.5f, 1.11f), .058f, snow);
            } else {
                canopyPane(sample(j == 3 ? .29f : .055f, .14f), sample(j == 3 ? .945f : .71f, .14f),
                           sample(.948f, .958f), sample(.052f, .958f));
            }
        } else {
            skin(a + n * .016f, b + n * .016f, c + n * .016f, d + n * .016f, j % 2 ? frost : snow, 0);
        }
        V seam = (b - a).unit();
        for (int i = 0; i < 4; i++) {
            float f = (i + .5f) / 4.f;
            plane(mix(brow.p[j], brow.p[k], f) + Y * .109f + n * .006f, seam * .054f, Y * .024f, graphite);
        }
    }
    for (int s : signs) {
        V right = Z * s;
        Rack side(X * (s * 1.8f), right);
        side.slab(.10f * s, 5.035f, .0f, 1.345f, 1.015f, .111f, graphite);
        side.face(.1f * s, 5.035f, .061f, 1.3f, .974f, snow);
        side.sign(.1f * s, 4.821f, .067f, "07", .642f, lapis, 2);
        side.sign(.1f * s, 4.647f, .067f, "L U N A R   L I F T", .083f, graphite, 1);
        side.slab(.1f * s, 5.365f, .071f, 1.428f, .117f, .053f, lapis);
        for (int j : signs)
            side.slab(.1f * s + .579f * j, 4.598f, .08f, .102f, .12f, .122f, alloy);
        side.face(.1f * s, 5.479f, .069f, 1.213f, .013f, azure);
        // Docking lights on the upper corners, red to port.
        fixture(Rack(Z * 1.89f, -X), .813f * s, 5.666f, .033f, .35f, s > 0 ? rgb(0xff493a) : mint);
    }
}
void pressureDoor() {
    Rack r(Z * 1.661f, -X);
    bezel(r, 0, 3.73f, .098f, 1.124f, 1.217f, .197f, .038f, .032f, frost, snow);
    r.face(0, 3.26f, .133f, .708f, .089f, hazard, 5);
    r.sign(0, 3.39f, .138f, "EGRESS", .123f, graphite, 1);
    r.dial(0, 3.914f, .128f, .308f, .036f, alloy, 14, 18);
    r.dial(0, 3.914f, .164f, .254f, .021f, rubber, 14, 18);
    r.dial(0, 3.914f, .185f, .20f, .005f, glass, 18, 18);
    for (int s : signs) {
        r.slab(-.583f, 3.72f + s * .29f, .125f, .178f, .122f, .094f, graphite);
    }
    r.slab(.423f, 3.597f, .148f, .144f, .223f, .091f, graphite);
    r.slab(.347f, 3.62f, .199f, .281f, .073f, .052f, scarlet);
}
void egress() {
    Rack r(Z * 1.661f, -X);
    bezel(r, 0, 3.73f, .011f, 1.303f, 1.384f, .225f, .053f, .085f, alloy, rubber);
    r.face(0, 3.731f, .097f, 1.205f, 1.30f, rubber);
    for (int s : signs) {
        r.slab(.68f * s, 3.731f, .041f, .075f, .762f, .129f, alloy);
        r.dial(.826f * s, 4.185f, .005f, .112f, .066f, graphite, 14, 12);
        r.dial(.826f * s, 4.185f, .071f, .066f, .01f, whiteLamp, 3, 12);
    }
    // Ladder shoulders hinge up at the lip of the sill.
    r.slab(0, 2.985f, .409f, 1.13f, .105f, .79f, alloy);
    r.face(0, 2.985f, .812f, 1.13f, .097f, hazard, 5);
    for (int s : signs) {
        float x = .415f * s;
        V a = r.pt(x, .707f, 1.009f), b = r.pt(x, 2.964f, .748f), c = r.pt(x, 3.423f, .748f);
        tube(a, b, .044f, alloy);
        band(a, b, .01f, .161f, .055f, hazard);
        tube(b, c, .032f, frost);
        band(b, c, .52f, .31f, .039f, hazard);
        tube(c, r.pt(x, 3.193f, .182f), .032f, alloy);
        tube(r.pt(x, 1.935f, .38f), r.pt(x, 1.648f, .91f), .043f, graphite);
        band(a, b, .972f, .093f, .069f, graphite);
    }
    for (int j = 0; j < 8; j++) {
        float t = j / 8.f, h = .714f + t * 2.257f, d = 1.013f - t * .263f;
        r.slab(0, h, d, .825f, .051f, .136f, frost);
        r.face(0, h, d + .072f, .613f, .029f, j == 0 ? hazard : graphite);
        for (int s : signs)
            r.slab(s * .399f, h, d, .118f, .064f, .152f, alloy);
    }
}
// Commuter fleet insignia, stencilled on the two forward cheeks.
void lark(Rack side) {
    auto point = [&](float x, float y) { return side.pt(x, 3.57f + y, .018f); };
    skin(point(-.44f, -.15f), point(-.038f, .123f), point(.427f, .197f), point(-.027f, .038f), lapis);
    skin(point(-.23f, -.157f), point(-.014f, .01f), point(.247f, .092f), point(.006f, -.043f), scarlet);
    side.sign(.06f, 4.136f, .022f, "LARK", .341f, snow, 2, 9, .024f);
    side.sign(0, 3.839f, .014f, "LUNAR LIFT SERVICES", .059f, graphite, 1);
    for (int s : signs) {
        float x = .489f * s;
        side.slab(x, 3.724f, .039f, .083f, .941f, .08f, frost);
        side.slab(x, 3.307f, .102f, .10f, .11f, .052f, alloy);
        side.slab(x, 4.117f, .102f, .10f, .11f, .052f, alloy);
    }
}

// Small hollow attitude thrusters with a dark throat inside the flared skirt.
void vernier(V root, V dir) {
    auto p = [&](float f) { return root + dir * f; };
    rod(p(0), p(.131f), .091f, alloy, 14, 10);
    sleeve(p(.093f), p(.272f), .063f, .121f, graphite);
    sleeve(p(.272f), p(.294f), .122f, .128f, frost);
    sleeve(p(.294f), p(.131f), .128f, .053f, rubber);
}
void thrusters(int x, int z) {
    V pos = {x * 2.044f, 4.365f, z * 1.012f};
    V side = X * x, front = Z * z;
    for (int s : signs) {
        V a = {1.337f * x, 4.35f + .325f * s, 1.15f * z}, b = pos - side * .135f + Y * (s * .094f);
        tube(a, b, .053f, graphite);
        tube(a - front * .429f, b - front * .066f, .038f, alloy);
        band(a, b, .66f, .182f, .067f, gold, 17);
        vernier(pos + Y * (s * .163f), Y * s);
    }
    box(pos, .39f, .37f, .39f, alloy);
    box(pos - Y * .044f, .397f, .181f, .398f, gold, 17);
    vernier(pos + side * .16f, side);
    vernier(pos + front * .16f, front);
}
void propellant(int s) {
    V axis = X * s;
    V o = axis * 1.856f - Z * .064f;
    auto at = [&](float y) { return o + Y * y; };
    sleeve(at(3.036f), at(3.14f), .113f, .33f, ceramic, 14, 18);
    sleeve(at(3.14f), at(3.32f), .33f, .408f, ceramic, 14, 18);
    sleeve(at(3.32f), at(4.173f), .408f, .408f, gold, 17, 18);
    sleeve(at(4.173f), at(4.339f), .408f, .324f, gold, 17, 18);
    sleeve(at(4.339f), at(4.477f), .324f, .127f, gold, 17, 18);
    rod(at(4.477f), at(4.532f), .127f, graphite, 14, 12);
    tube(at(2.86f), at(3.105f), .178f, graphite, 12);
    for (int j : signs) {
        float h = 3.74f + j * .32f;
        rod(at(h - .056f), at(h + .056f), .421f, graphite, 14, 18);
        sleeve(at(h - .024f), at(h + .024f), .423f, .423f, alloy, 14, 18);
        V p = at(3.049f) + Z * (j * .432f);
        tube(p, p + Y * 1.19f, .048f, alloy);
        conduit(p + Y * 1.19f, p + Y * 1.55f + axis * .14f, at(4.509f), .043f, j < 0 ? frost : rubber);
        tube(p, p - axis * .241f - Y * .199f, .041f, graphite);
    }
    Rack side(o + axis * .42f, Z * s);
    side.slab(0, 3.76f, 0, .426f, .329f, .124f, snow);
    side.face(0, 3.844f, .067f, .421f, .076f, s < 0 ? azure : scarlet);
    side.sign(0, 3.669f, .07f, s < 0 ? "OX" : "FUEL", .14f, graphite);
    side.slab(0, 3.391f, .015f, .266f, .176f, .118f, alloy);
    side.dial(0, 3.39f, .07f, .072f, .051f, graphite, 14, 10);
}
void exchangers() {
    Rack aft(-Z * 1.896f, X);
    aft.slab(0, 4.675f, -.123f, 1.622f, 1.986f, .231f, lapis);
    aft.slab(0, 4.26f, .03f, 1.511f, 1.017f, .11f, rubber);
    aft.slab(0, 5.22f, .03f, 1.511f, .741f, .11f, snow);
    aft.sign(0, 5.157f, .09f, "LARK  07", .416f, lapis);
    aft.sign(0, 4.966f, .09f, "LIFT   /   SERVICE", .102f, graphite, 1);
    aft.face(0, 4.249f, .089f, 1.408f, .971f, alloy, 2);
    for (int j = 0; j < 9; j++)
        aft.slab(0, 3.839f + .104f * j, .121f, 1.41f, .03f, .063f, frost);
    for (int s : signs) {
        V p = aft.pt(s * .863f, 3.487f, .181f);
        tube(p, p + Y * 1.797f, .071f, alloy);
        tube(p, p - aft.b * .419f, .071f, alloy);
        band(p, p + Y * 1.797f, .731f, .627f, .095f, gold, 17);
        conduit(p + Y * 1.777f, p + Y * 2.031f, p + Y * 2.031f - aft.b * .43f, .068f, graphite);
        // Insulated spherical reservoirs nested in the cut-away corners.
        V n = V{float(s), 0, -1}.unit();
        V ctr = n * 1.967f + Y * 3.82f;
        for (int i = -4; i < 4; i++) {
            float a = i * PI / 9, b = a + PI / 9;
            sleeve(ctr + Y * (.628f * sinf(a)), ctr + Y * (.628f * sinf(b)), .565f * cosf(a), .565f * cosf(b),
                   ceramic, 14, 16);
        }
        rod(ctr - Y * .052f, ctr + Y * .052f, .582f, azure, 14, 16);
        rod(ctr + Y * .603f, ctr + Y * .689f, .121f, alloy, 14, 12);
        tube(ctr - Y * .811f, ctr - Y * .581f, .154f, alloy, 12);
        conduit(ctr + Y * .666f, ctr + n * .477f + Y * 1.027f, ctr - n * .192f + Y * 1.433f, .046f, gold);
        V a = aft.pt(s * .542f, 3.527f, -.054f);
        conduit(a, a + Y * .149f + aft.b * .22f, a + Y * .539f + aft.b * .195f, .04f, rubber);
        aft.slab(s * .559f, 3.388f, -.138f, .368f, .44f, .21f, graphite);
        aft.face(s * .559f, 3.359f, -.02f, .265f, .09f, hazard, 5);
    }
    fixture(aft, 0, 3.433f, -.102f, .58f, amberLamp);
}
void antenna(V root, float height) {
    auto at = [&](float y) { return root + Y * (height * y); };
    rod(at(0), at(.17f), .091f, graphite, 14, 10);
    sleeve(at(.17f), at(.52f), .066f, .033f, ceramic);
    rod(at(.52f), at(1), .019f, frost, 14, 8);
    rod(at(.96f), at(1), .042f, scarlet, 3, 8);
}
void comms() {
    V apex = Y * 6.02f;
    rod(apex, apex + Y * .167f, .658f, graphite, 14, 24);
    rod(apex + Y * .138f, apex + Y * .234f, .7f, frost, 14, 24);
    rod(apex + Y * .23f, apex + Y * .245f, .512f, rubber, 14, 24);
    rod(apex + Y * .244f, apex + Y * .268f, .411f, ceramic, 14, 18);
    for (int j = 0; j < 6; j++) {
        float a = PI * j / 3;
        V p = apex + (X * cosf(a) + Z * sinf(a)) * .61f;
        box(p + Y * .245f, .089f, .055f, .121f, alloy);
    }
    for (int s : signs) {
        antenna(apex + V{.928f, 0, .627f * s}, s < 0 ? .867f : 1.439f);
        box(apex + V{0, .081f, 1.25f * s}, 1.23f, .221f, .323f, graphite);
        box(apex + V{0, .135f, 1.25f * s}, 1.294f, .116f, .344f, frost);
    }
    V boom = {-.827f, 6.017f, -.171f}, vertex = {-1.114f, 6.768f, .042f};
    V axis = V{.39f, .56f, 1}.unit();
    V hub = vertex - axis * .107f;
    rod(boom, boom + Y * .244f, .197f, alloy, 14, 14);
    for (int s : signs)
        tube(boom + Z * (s * .426f), hub, .057f, frost);
    rod(hub - X * .195f, hub + X * .195f, .107f, graphite, 14);
    dish(vertex, axis, .755f, 18);
}
void lander() {
    descentStage();
    cabin();
    egress();
    for (int s : signs) {
        lark(Rack({s * 1.325f, 0, 1.255f}, (-X + Z * s).unit()));
        propellant(s);
        thrusters(s, 1);
        thrusters(s, -1);
    }
    exchangers();
    comms();
}
// LR 09. The service lock sits at z=0. The four eight-metre pressure
// sections, side windows and rear observation ports line up with station.h.
Profile hull(float z, float offset = 0) {
    return Profile({0, 1.87f, z}, X, Y, 7.28f + 2 * offset, 5.28f + 2 * offset, 1.13f + offset * .59f);
}
void hatch() {
    Rack f({0, 0, 0}, X);
    // Deep pressure seal and layered guide frame around the two leaves.
    auto rim = [&](float w, float h, float corner, float depth) {
        return Profile(f.pt(0, 1.258f, depth), X, Y, w, h, corner);
    };
    auto back = rim(2.906f, 3.231f, .29f, -.067f), fillet = rim(2.769f, 3.09f, .256f, .191f);
    auto outer = rim(2.571f, 2.894f, .19f, .283f), inner = rim(2.406f, 2.729f, .152f, -.048f);
    join(back, fillet, alloy);
    join(fillet, outer, frost);
    join(outer, inner, graphite);
    lid(inner, rubber);
    // The leaves sit forward of the bulkhead, recessed within the guides.
    for (int s : signs) {
        Rack leaf(f.pt(.585f * s, 0, -.042f), X);
        bezel(leaf, 0, 1.312f, .003f, 1.131f, 2.558f, .126f, .037f, .039f, alloy, snow, 0);
        leaf.slab(-.49f * s, 1.317f, .068f, .078f, 2.374f, .053f, graphite);
        leaf.face(.016f * s, 1.325f, .045f, .98f, .267f, lapis);
        leaf.face(.016f * s, 1.127f, .045f, .977f, .043f, azure);
        leaf.sign(.018f * s, 1.276f, .05f, s < 0 ? "L R S" : "0 9", .168f, snow, 2);
        bezel(leaf, .024f * s, 1.894f, .046f, .84f, .627f, .138f, .036f, .048f, alloy, graphite);
        bezel(leaf, .024f * s, 1.894f, .095f, .689f, .482f, .103f, .033f, .024f, rubber, glass, 18);
        leaf.face(.02f * s, 2.308f, .045f, .611f, .013f, alloy);
        leaf.sign(.02f * s, 2.351f, .049f, s < 0 ? "PORT  /  1A" : "STBD  /  1B", .073f, graphite, 1);
        leaf.face(.02f * s, .78f, .045f, .638f, .137f, graphite);
        leaf.sign(.02f * s, .756f, .052f, "KEEP   CLEAR", .071f, hazard, 1);
        bezel(leaf, .02f * s, .354f, .044f, .94f, .442f, .067f, .027f, .041f, graphite, alloy);
        leaf.face(.02f * s, .354f, .09f, .747f, .224f, graphite, 2);
        for (int j = 0; j < 3; j++)
            leaf.slab(.02f * s, .303f + .06f * j, .097f, .773f, .016f, .038f, frost);
        for (int i : signs) {
            leaf.dial(.398f * i, .952f, .044f, .021f, .008f, alloy, 14, 6);
            leaf.dial(.398f * i, 2.405f, .044f, .021f, .008f, alloy, 14, 6);
            leaf.slab(.559f * s, 1.3f + .701f * i, .231f, .163f, .201f, .393f, graphite);
            leaf.face(.559f * s, 1.3f + .701f * i, .432f, .089f, .149f, hazard);
        }
        f.slab(s * 1.345f, 1.254f, .271f, .165f, 2.563f, .099f, graphite);
        f.face(s * 1.345f, 1.254f, .324f, .097f, 2.45f, hazard, 5);
        f.slab(s * 1.229f, 1.254f, .283f, .044f, 2.449f, .071f, alloy);
        for (int j = 0; j < 3; j++) {
            float y = .398f + .894f * j;
            f.slab(s * 1.345f, y, .337f, .17f, .141f, .068f, frost);
            f.dial(s * 1.345f, y, .368f, .042f, .028f, graphite, 14, 6);
        }
    }
    f.slab(0, .016f, .191f, 2.38f, .06f, .469f, alloy);
    f.face(0, .024f, .43f, 2.181f, .042f, hazard, 5);
    f.slab(0, 2.723f, .281f, 2.473f, .187f, .283f, graphite);
    f.face(0, 2.701f, .428f, 2.087f, .055f, whiteLamp, 3);
    plane(f.pt(0, 2.626f, .32f), X * 2.164f, Z * .143f, whiteLamp, 3);
    for (int j = -2; j <= 2; j++)
        f.slab(.432f * j, 2.688f, .419f, .031f, .13f, .039f, alloy);
}
void switchPlate(Rack f) {
    f.slab(1.751f, 1.343f, .188f, .672f, 1.582f, .251f, graphite);
    f.slab(1.751f, 1.368f, .311f, .638f, 1.463f, .049f, alloy);
    f.face(1.751f, 1.859f, .34f, .582f, .25f, lapis);
    f.sign(1.751f, 1.893f, .346f, "TRANSFER", .081f, snow, 1);
    f.sign(1.751f, 1.768f, .346f, "LOCK", .132f, snow, 2, 9, .016f);
    f.face(1.751f, .822f, .34f, .502f, .272f, rubber, 2);
    for (int j = 0; j < 3; j++)
        f.slab(1.751f, .756f + j * .072f, .348f, .512f, .023f, .045f, graphite);
    // Keep the 0.6 m square over this mounting plate clear for the live control.
    f.slab(1.75f, 1.35f, .357f, .68f, .68f, .066f, graphite);
    for (int s : signs)
        for (int t : signs)
            f.dial(1.75f + s * .309f, 1.35f + t * .309f, .391f, .017f, .009f, alloy, 14, 6);
    V p = f.pt(1.75f, .557f, .241f);
    for (int s : signs) {
        V a = p + X * (s * .12f), b = a - Y * .712f;
        tube(a, b, .047f, graphite);
        band(a, b, .28f, .081f, .057f, s < 0 ? azure : alloy);
    }
}
// The graphic register is shared with the bay markings on the side walls.
void bayStencil(Rack r, float x, float y, float d, float w, float h, const char *num, const char *name) {
    r.face(x, y, d, w, h, lapis);
    r.face(x, y + h * .443f, d + .004f, w, .035f * h, azure);
    r.face(x, y - h * .43f, d + .004f, w, .058f * h, azure);
    r.sign(x, y - h * .154f, d + .008f, num, .806f * lo(w, h), snow);
    r.sign(x, y - h * .319f, d + .008f, name, .088f * lo(w, h), snow, 1);
}
void jambs() {
    Rack f({0, 0, 0}, X);
    for (int s : signs) {
        float x = 2.418f * s;
        bezel(f, x, 1.596f, -.069f, 1.987f, 2.982f, .178f, .049f, .17f, alloy, ceramic, 0);
        f.slab(x, 2.79f, .098f, 1.886f, .569f, .117f, lapis);
        f.face(x, 2.459f, .107f, 1.871f, .046f, azure);
        f.face(x, .548f, .109f, 1.849f, .063f, lapis);
        // Paired coolant lines with mounting clamps and elbow returns.
        for (int j = 0; j < 2; j++) {
            float px = s * (3.152f + j * .151f);
            V a = f.pt(px, .662f, .207f), b = f.pt(px, 2.899f, .207f);
            tube(a, b, .067f, j ? alloy : graphite);
            for (int t : signs) {
                V end = t > 0 ? b : a;
                tube(end, end + Z * .183f + Y * (t * .149f), .067f, alloy);
                band(a, b, .5f + t * .388f, .224f, .079f, j ? graphite : azure);
            }
            band(a, b, .318f, .138f, .078f, frost);
        }
        f.slab(s * 3.233f, 1.386f, .274f, .37f, .111f, .061f, frost);
        // A copper bus in the lower service recess.
        f.slab(s * 2.663f, .372f, .137f, 1.14f, .342f, .123f, graphite);
        f.face(s * 2.663f, .377f, .204f, 1.023f, .249f, rubber, 2);
        for (int j = 0; j < 4; j++)
            f.slab(s * 2.663f, .289f + j * .056f, .217f, 1.063f, .019f, .051f, alloy);
        f.slab(s * 2.317f, 2.803f, .171f, 1.452f, .315f, .125f, graphite);
        f.face(s * 2.317f, 2.803f, .239f, 1.334f, .208f, rubber);
        f.sign(s * 2.317f, 2.756f, .249f, s < 0 ? "SERVICE DOCK" : "01  /  EVA", .141f, whiteLamp, 1, 4);
        for (int j : signs)
            f.slab(s * 2.317f + j * .718f, 2.803f, .258f, .051f, .247f, .064f, frost);
    }
    switchPlate(f);
    bezel(f, -2.288f, 1.534f, .102f, 1.468f, 1.792f, .145f, .036f, .089f, frost, alloy);
    bayStencil(f, -2.288f, 1.534f, .196f, 1.296f, 1.616f, "09", "LUNAR RELAY");
    for (int s : signs)
        for (int j : signs)
            f.dial(-2.288f + s * .607f, 1.534f + j * .747f, .207f, .023f, .013f, frost, 14, 8);
    // Reserve emergency oxygen fittings in a shallow, sealed cabinet.
    bezel(f, 2.562f, 1.645f, .103f, .846f, 1.554f, .085f, .045f, .08f, alloy, snow, 0);
    f.face(2.562f, 2.21f, .19f, .674f, .192f, scarlet);
    f.sign(2.562f, 2.174f, .198f, "OXYGEN", .101f, snow, 1);
    for (int j : signs) {
        float y = 1.546f + j * .281f;
        f.dial(2.562f, y, .189f, .227f, .052f, graphite, 14, 18);
        f.dial(2.562f, y, .24f, .177f, .04f, alloy, 14, 18);
        f.dial(2.562f, y, .279f, .121f, .034f, rubber, 14, 12);
        f.dial(2.562f, y, .313f, .09f, .041f, scarlet, 14, 8);
        f.slab(2.562f, y, .36f, .179f, .06f, .042f, ceramic);
    }
    f.face(2.562f, 1.005f, .191f, .659f, .021f, alloy);
    f.sign(2.562f, 1.051f, .196f, "EVA  /  BACKUP", .057f, graphite, 1);
}
void fascia() {
    Rack f({0, 0, 0}, X);
    // Long enamel nameplate between the corner castings, under a drip lip.
    bezel(f, 0, 3.594f, -.071f, 5.9f, 1.087f, .292f, .069f, .227f, alloy, graphite);
    bezel(f, 0, 3.594f, .158f, 5.655f, .886f, .197f, .041f, .062f, frost, lapis);
    f.face(0, 3.288f, .228f, 5.216f, .027f, azure);
    f.sign(-.496f, 3.393f, .232f, "LUNAR RELAY", .604f, snow, 2, 9, .047f);
    f.face(1.477f, 3.593f, .232f, .035f, .49f, frost);
    f.sign(2.026f, 3.368f, .233f, "09", .721f, whiteLamp, 2, 4, .024f);
    f.slab(0, 4.115f, .197f, 5.196f, .172f, .426f, graphite);
    f.slab(0, 4.146f, .227f, 5.236f, .104f, .499f, snow);
    f.slab(0, 3.071f, .079f, 3.134f, .121f, .369f, frost);
    for (int s : signs) {
        float x = s * 2.18f;
        f.slab(x, 4.019f, .323f, .79f, .112f, .193f, alloy);
        f.face(x, 4.007f, .423f, .716f, .037f, whiteLamp, 3);
        plane(f.pt(x, 3.956f, .36f), X * .651f, Z * .085f, whiteLamp, 3);
        f.slab(s * 3.118f, 3.264f, .108f, .464f, .365f, .225f, alloy);
        fixture(f, s * 3.118f, 3.264f, .217f, .468f, amberLamp);
    }
}
void entrance() {
    // A dark edge behind the heavier transverse pressure ring.
    lid(hull(.064f, .002f), graphite);
    join(hull(.066f, .08f), hull(-.082f, .164f), alloy);
    join(hull(-.082f, .164f), hull(-.233f, .164f), graphite);
    join(hull(-.233f, .164f), hull(-.313f, .095f), snow);
    join(hull(-.313f, .095f), hull(-.313f, -.151f), ceramic);
    join(hull(-.313f, -.151f), hull(-.117f, -.219f), alloy);
    join(hull(-.117f, -.219f), hull(.069f, -.219f), rubber);
    hatch();
    jambs();
    fascia();
}
void viewport(Rack side, float w, float h) {
    bezel(side, 0, 0, .008f, w + .407f, h + .425f, .307f, .076f, .168f, alloy, graphite);
    bezel(side, 0, 0, .177f, w + .2f, h + .196f, .211f, .061f, .04f, frost, rubber);
    bezel(side, 0, 0, .224f, w + .032f, h + .022f, .157f, .038f, .037f, rubber, glass, 18);
    for (int s : signs) {
        side.slab(0, s * (h * .5f + .14f), .243f, w - .264f, .117f, .14f, frost);
        side.face(0, s * (h * .5f + .136f), .317f, w - .534f, .041f, lapis);
        V edge = side.pt(s * (w * .5f + .14f), 0, .263f);
        rod(edge - Y * (h * .5f - .079f), edge + Y * (h * .5f - .079f), .042f, alloy, 14, 8);
        for (int j : signs) {
            float x = s * (w * .5f + .092f), y = j * (h * .5f + .058f);
            solid(side.pt(x, y, .24f), (side.a * s - Y * j) * .223f, (side.a * s + Y * j) * .092f,
                  side.b * .126f, graphite);
            side.dial(x, y, .306f, .037f, .016f, frost, 14, 6);
        }
    }
}
void servicePanel(Rack r, int bay, int s) {
    bezel(r, 0, 1.637f, .012f, 1.719f, 1.903f, .154f, .041f, .097f, alloy, snow, 0);
    bezel(r, 0, 1.683f, .11f, 1.511f, 1.435f, .127f, .035f, .048f, graphite, alloy);
    r.face(0, 1.65f, .163f, 1.336f, 1.235f, rubber, 2);
    for (int i = 0; i < 11; i++) {
        float y = 1.121f + i * .109f;
        solid(r.pt(0, y, .201f), r.a * 1.322f, Y * .019f, r.b * .112f + Y * .055f, i % 2 ? frost : alloy);
    }
    for (int j : signs) {
        r.slab(j * .468f, 1.654f, .261f, .041f, 1.283f, .064f, alloy);
        r.face(j * .665f, .826f, .115f, .17f, .068f, scarlet);
    }
    r.sign(0, .793f, .117f,
           s > 0      ? "SERVICE   /   B"
           : bay == 0 ? "24 A   /   BUS"
                      : "SERVICE   /   A",
           .108f, graphite, 1);
}
void utilityBay(Rack r, int bay) {
    bezel(r, 0, 1.544f, .012f, 1.678f, 1.673f, .176f, .052f, .141f, graphite, ceramic, 0);
    for (int j : signs) {
        r.slab(.626f * j, 1.546f, .16f, .131f, 1.547f, .075f, alloy);
        r.slab(.716f * j, 1.892f, .217f, .131f, .137f, .081f, graphite);
        r.dial(.716f * j, 1.892f, .254f, .034f, .022f, frost, 14, 6);
        r.slab(.525f * j, 1.021f, .192f, .214f, .117f, .097f, graphite);
    }
    r.face(0, 2.034f, .158f, 1.087f, .265f, lapis);
    r.sign(0, 1.994f, .167f, bay == 1 ? "AIR     /     IN" : "ACCESS", .123f, snow, 1);
    r.slab(0, 1.472f, .163f, .801f, .674f, .074f, alloy);
    for (int j = 0; j < 3; j++) {
        r.slab(0, 1.278f + .189f * j, .207f, .664f, .151f, .084f, graphite);
        r.face(0, 1.278f + .189f * j, .251f, .571f, .093f, rubber, 2);
    }
    r.face(0, .916f, .159f, .642f, .061f, hazard, 5);
}
void moduleSide(int bay, int s) {
    float z = 4 + 8 * bay;
    Rack r({3.64f * s, 0, z}, Z * s);
    for (int j = 0; j < 4; j++) {
        float x = j * 2.f - 3;
        r.face(x, 1.904f, .006f, 1.969f, 2.839f, (bay + j) % 3 ? snow : ceramic, 0);
        r.face(x, 2.941f, .012f, 1.971f, .456f, lapis);
        r.face(x, 2.618f, .012f, 1.971f, .062f, azure);
        r.face(x, .787f, .012f, 1.973f, .104f, lapis);
        r.slab(x, .431f, .024f, 1.946f, .245f, .15f, graphite);
        r.face(x, .435f, .108f, 1.787f, .128f, alloy, 2);
        if (j < 3)
            r.slab(x + 1, 1.82f, .022f, .054f, 2.923f, .05f, alloy);
    }
    bool port = s == 1 && (bay == 0 || bay == 2);
    if (port) {
        float x = bay == 0 ? -.776f : -.86f;
        viewport(Rack(r.pt(x, bay == 0 ? 1.689f : 1.66f, .05f), r.a), bay == 0 ? 3.11f : 3.73f,
                 bay == 0 ? 1.557f : 1.68f);
    } else {
        servicePanel(Rack(r.pt(-s * 1.201f, 0, .04f), r.a), bay, s);
        utilityBay(Rack(r.pt(s * 1.02f, 0, .04f), r.a), bay);
    }
    float x = s * 2.84f;
    bezel(r, x, 1.768f, .043f, 1.629f, 1.546f, .115f, .042f, .076f, graphite, alloy);
    bayStencil(r, x, 1.768f, .125f, 1.454f, 1.423f, number[bay], labels[bay]);
    r.sign(x, 2.849f, .026f, "LUNAR   RELAY", .166f, snow, 1);
    for (int j : signs) {
        r.slab(x + j * .622f, 1.036f, .151f, .162f, .136f, .071f, alloy);
        fixture(r, j * 3.422f, 3.206f, .167f, .534f, whiteLamp);
        // Recessed tie-downs along the jacket.
        float u = 2.073f * j;
        r.slab(u, .492f, .112f, .413f, .55f, .22f, alloy);
        r.face(u, .492f, .232f, .229f, .421f, rubber);
        r.face(u, .599f, .237f, .182f, .107f, hazard);
    }
    // Exposed thermal buses on the shoulder chamfer.
    for (int j = 0; j < 3; j++) {
        V o = r.pt(0, 3.562f + j * .196f, .036f - j * .194f);
        V a = o - Z * 3.911f, b = o + Z * 3.911f;
        tube(a, b, .123f, j == 0 ? lapis : j == 1 ? graphite : alloy, 10);
        for (int i = 0; i < 4; i++) {
            float t = .08f + .28f * i;
            sleeve(mix(a, b, t), mix(a, b, t + .021f), .138f, .138f, i == 1 ? azure : frost, 14, 10);
        }
        if (bay == 0) {
            V cap = a + Y * .099f - r.b * .737f;
            conduit(a + Z * .133f, a - Z * .267f, cap, .118f, graphite);
            rod(a, a + Z * .163f, .144f, alloy, 14, 12);
        }
    }
    // Silver ground-facing skirt. The leading edge is buried in regolith.
    r.slab(0, .041f, -.195f, 7.593f, .712f, .343f, graphite);
    r.slab(0, .221f, .026f, 7.677f, .117f, .177f, alloy);
}
void hoop(float z) {
    auto band = [&](float u, float v, float r, float q, V col) { join(hull(z + u, r), hull(z + v, q), col); };
    band(-.258f, -.19f, .004f, .224f, graphite);
    band(-.19f, -.102f, .224f, .224f, alloy);
    band(-.102f, .105f, .224f, .224f, lapis);
    band(.105f, .19f, .224f, .224f, alloy);
    band(.19f, .258f, .224f, .004f, graphite);
    for (int s : signs) {
        Rack r({s * 3.866f, 0, z}, Z * s);
        r.slab(0, 1.832f, .034f, .216f, 3.048f, .082f, frost);
        for (int i = 0; i < 4; i++) {
            float h = .485f + i * .893f;
            r.slab(0, h, .032f, .407f, .277f, .171f, alloy);
            r.face(0, h, .124f, .245f, .058f, graphite);
        }
        r.slab(0, .023f, -.161f, .645f, .704f, .581f, graphite);
    }
}
void bays() {
    for (int i = 0; i < 4; i++) {
        float z = 8 * i;
        join(hull(z + .063f), hull(z + 7.939f), frost, 0);
        for (int s : signs)
            moduleSide(i, s);
        if (i)
            hoop(z);
    }
    hoop(31.771f);
    lid(hull(31.941f), ceramic);
    viewport(Rack({0, 1.856f, 31.946f}, -X), 5.72f, 2.347f);
}
// Cast bronze dedication by the dock window. The date and carrier come
// from the crew log and the reference plate inside the service dock.
void dedication() {
    Rack r({3.64f, 1.728f, .832f}, Z);
    V brass = rgb(0xc89954), edge = rgb(0xfcd58a), field = rgb(0x172c41);
    bezel(r, 0, 0, .021f, 1.037f, 1.415f, .085f, .038f, .051f, graphite, brass);
    bezel(r, 0, 0, .073f, .934f, 1.318f, .052f, .021f, .018f, edge, field);
    auto write = [&](float y, const char *words, float scale, int face, float spacing = 0) {
        r.sign(0, y, .098f, words, scale, edge, face, 9, spacing);
    };
    write(.48f, "LUNAR RELAY 09", .084f, 2, .009f);
    write(-.191f, "02 MAR 1996   /   143.6 MHz", .042f, 1);
    write(-.381f, "LEAVE A LIGHT ON", .061f, 2, .007f);
    write(-.473f, "FOR THE NEXT SHIFT", .061f, 2, .007f);
    for (int j : signs) {
        r.face(0, j * .588f, .097f, .679f, .007f, brass);
        for (int k : signs)
            r.dial(j * .403f, k * .581f, .094f, .026f, .019f, brass, 14, 6);
    }
    r.face(0, -.26f, .097f, .734f, .008f, brass);
    // Crescent over the orbital track, with a daylit globe crossing the rim.
    r.dial(-.026f, .15f, .094f, .229f, .007f, edge, 14, 32);
    r.dial(.014f, .181f, .101f, .214f, .004f, field, 14, 32);
    auto orbit = [&](float t) {
        return r.pt(.367f * cosf(t), .138f + .118f * cosf(t) + .054f * sinf(t), .11f);
    };
    V prev = orbit(0);
    for (int j = 1; j <= 32; j++) {
        V q = orbit(2 * PI * j / 32);
        V radial = (q - prev).cross(r.b).unit() * .005f;
        skin(prev - radial, q - radial, q + radial, prev + radial, brass);
        prev = q;
    }
    r.dial(.248f, .18f, .106f, .055f, .007f, brass, 14, 14);
    for (int j : signs) {
        float x = .272f * j, y = .174f - .127f * j;
        r.face(x, y, .103f, .068f, .006f, edge);
        r.face(x, y, .103f, .006f, .069f, edge);
    }
}
void umbilical() {
    Rack r({-3.64f, 0, 1.024f}, -Z);
    bezel(r, 0, 1.604f, .018f, 1.351f, 1.853f, .108f, .04f, .105f, alloy, graphite);
    bezel(r, 0, 1.646f, .124f, 1.196f, 1.627f, .083f, .034f, .04f, frost, snow, 0);
    r.face(0, 2.224f, .169f, 1.081f, .223f, lapis);
    r.sign(0, 2.174f, .177f, "24 A   /   FEED", .112f, snow, 1);
    r.face(0, 1.92f, .169f, .931f, .077f, hazard, 5);
    r.sign(0, 1.792f, .176f, "ISOLATE BEFORE REMOVAL", .062f, graphite, 1);
    // Plug tails disappear into the buried cable bed.
    for (int s : signs) {
        float x = .271f * s;
        r.dial(x, 1.403f, .165f, .226f, .056f, alloy, 14, 16);
        r.dial(x, 1.403f, .221f, .182f, .057f, rubber, 14, 12);
        r.dial(x, 1.403f, .278f, .122f, .052f, graphite, 14, 12);
        V a = r.pt(x, 1.39f, .244f), b = a - Y * 1.582f;
        tube(a, b, .082f, s > 0 ? lapis : rubber, 10);
        band(a, b, .14f, .209f, .105f, alloy);
        band(a, b, .28f, .069f, .094f, s > 0 ? azure : hazard);
        band(a, b, .37f, .091f, .091f, alloy);
        band(a, b, .517f, .236f, .102f, graphite);
        for (int j = 0; j < 4; j++)
            band(a, b, .537f + .018f * j, .014f, .106f, frost);
        r.slab(.577f * s, 2.027f, .152f, .114f, .135f, .095f, alloy);
    }
    r.slab(0, .651f, .186f, 1.138f, .176f, .082f, alloy);
    r.slab(0, .654f, .331f, .951f, .144f, .044f, graphite);
    for (int j = -1; j <= 1; j++)
        r.slab(j * .454f, .653f, .266f, .059f, .144f, .163f, graphite);
}
void handholds() {
    for (int s : signs) {
        Rack r({s * 3.64f, 0, s > 0 ? 5.552f : 4.018f}, Z * s);
        V a = r.pt(0, 1.127f, .219f), b = r.pt(0, 1.983f, .219f);
        tube(a, b, .046f, alloy);
        band(a, b, .5f, .631f, .051f, hazard);
        for (int j : signs) {
            V p = j > 0 ? b : a;
            tube(p, p - r.b * .174f + Y * (j * .106f), .049f, alloy);
            r.slab(0, 1.555f + j * .528f, .101f, .346f, .214f, .137f, graphite);
            for (int k : signs)
                r.dial(.116f * k, 1.555f + j * .528f, .17f, .026f, .011f, frost, 14, 6);
        }
        // Repeated arrows to the transfer lock.
        for (int k = 0; k < 3; k++)
            for (int j : signs)
                plane(r.pt(s * (k - 1) * .178f, 2.929f + j * .058f, .031f), r.a * .076f,
                      Y * (j * .125f) + r.a * (s * .089f), snow);
    }
}
// A steerable eleven-metre Earth link. The fork rotates about the centre
// bearing, with the elevation drive built across the back of the reflector.
void earthLink() {
    V origin = {-13.986f, 0, 17.355f};
    V dir = V{.448f, .587f, -.687f}.unit(), front = V{dir.x, 0, dir.z}.unit(), across = front.cross(Y);
    V pivot = origin + Y * 8.022f;
    V vertex = pivot + dir * .93f;
    auto p = [&](float h) { return origin + Y * h; };
    rod(p(-1.654f), p(.59f), 2.271f, alloy, 14, 18);
    sleeve(p(.59f), p(.953f), 2.31f, 1.938f, graphite, 14, 18);
    sleeve(p(.953f), p(3.826f), 1.938f, 1.437f, snow, 14, 18);
    sleeve(p(2.82f), p(3.419f), 1.644f, 1.527f, lapis, 14, 18);
    sleeve(p(3.826f), p(4.357f), 1.437f, 1.679f, alloy, 14, 18);
    for (int i = 0; i < 9; i++) {
        float t = i * 2 * PI / 9;
        V a = front * cosf(t) + across * sinf(t);
        tube(p(.67f) + a * 2.194f, p(4.346f) + a * 1.588f, .126f, alloy);
        V q = p(4.449f) + a * 1.894f;
        rod(q - Y * .266f, q + Y * .093f, .113f, ceramic, 14, 8);
    }
    // Azimuth race and covered gear motor.
    rod(p(4.333f), p(4.5f), 2.257f, graphite, 14, 18);
    rod(p(4.5f), p(4.78f), 1.96f, frost, 14, 18);
    rod(p(4.78f), p(4.91f), 1.868f, lapis, 14, 18);
    rod(p(4.91f), p(5.09f), 1.936f, graphite, 14, 18);
    rod(pivot - across * 2.13f, pivot + across * 2.13f, .495f, alloy, 14, 14);
    for (int s : signs) {
        V u = across * s;
        V axle = pivot + u * 1.462f;
        for (int t : signs) {
            V q = p(4.969f) + u * 1.247f + front * (t * 1.2f), longitudinal = axle - q;
            solid(mix(q, axle, .5f), longitudinal, across * .678f, across.cross(longitudinal).unit() * .449f,
                  snow);
            tube(q + u * .389f, axle + u * .389f, .105f, alloy);
            tube(q - u * .445f, pivot - front * .474f, .154f, graphite);
        }
        solid(p(5.14f) + u * 1.247f, across * 1.026f, Y * .482f, front * 2.934f, alloy);
        tube(axle, vertex + u * 1.146f, .282f, alloy, 12);
        rod(axle - u * .641f, axle + u * .522f, .722f, graphite, 14, 14);
        rod(axle + u * .522f, axle + u * .731f, .555f, lapis, 14, 14);
        rod(axle + u * .731f, axle + u * .822f, .372f, frost, 14, 14);
        conduit(axle + u * .443f, pivot + u * 3.019f - Y * 3.964f, p(4.45f) + u * 1.836f, .075f, rubber);
    }
    Rack frontDoor(p(.7f) + front * 1.788f, across);
    frontDoor.slab(0, .973f, .025f, 1.522f, 1.838f, .39f, alloy);
    frontDoor.face(0, .973f, .225f, 1.355f, 1.683f, graphite);
    frontDoor.face(0, 1.412f, .233f, 1.153f, .452f, lapis);
    frontDoor.sign(0, 1.314f, .24f, "RF  /  09", .217f, snow, 2);
    frontDoor.face(0, .65f, .231f, .911f, .447f, alloy, 2);
    fixture(frontDoor, 0, 1.912f, .206f, .743f, amberLamp);
    dish(vertex, dir, 5.597f, 36);
    // Insulated waveguide and power feed from Operations.
    for (int s : signs) {
        V a = p(.489f) + Z * (s * .376f) + X * 1.922f, b = {-3.59f, .489f, a.z};
        tube(a, b, .294f, graphite, 10);
        for (int j = 0; j < 4; j++)
            band(a, b, .116f + .259f * j, .181f, .314f, frost);
        tube(a + Y * .256f, b + Y * .256f, .091f, s < 0 ? lapis : alloy);
    }
    for (int j = 0; j < 3; j++)
        box({-10.732f + j * 3.096f, -.421f, origin.z}, .384f, 1.384f, 1.227f, alloy);
}

// Open-cell truss with taper and braces on all three faces.
void tower(V root, float height, float radius, int levels) {
    auto node = [&](int j, int k) {
        float a = 2 * PI * k / 3, t = float(j) / levels;
        return root + Y * (t * height) + (X * sinf(a) + Z * cosf(a)) * (radius * (1 - .67f * t));
    };
    for (int k = 0; k < 3; k++) {
        V a = node(0, k), b = node(levels, k);
        tube(a, b, .078f, ceramic, 8);
        band(a, b, .122f, .41f, .091f, graphite);
        band(a, b, .69f, .586f, .083f, scarlet);
        band(a, b, .928f, .586f, .083f, scarlet);
        for (int j = 0; j < levels; j++) {
            tube(node(j, k), node(j, k + 1), .045f, alloy, 6);
            tube(node(j, k + j % 2), node(j + 1, k + 1 - j % 2), .038f, frost, 6);
        }
    }
    V top = root + Y * height;
    rod(top - Y * .132f, top + Y * .093f, .379f, alloy, 14, 10);
    rod(top + Y * .093f, top + Y * .677f, .105f, frost, 14, 8);
    rod(top + Y * .651f, top + Y * .812f, .115f, rgb(0xff4325), 3, 8);
    for (int s : signs) {
        V p = top - Y * (s == 1 ? .635f : 1.766f), q = p + X * (s * 1.087f);
        tube(p, q, .062f, alloy);
        tube(p - Y * .542f, q - X * (s * .081f), .035f, alloy);
        rod(q - Y * .802f, q + Y * .804f, .106f, snow, 14, 8);
        rod(q - Y * .17f, q + Y * .071f, .136f, graphite, 14, 8);
        conduit(q - Y * .81f, p + X * (s * .774f) - Y * 1.996f, p - Y * .831f, .024f, graphite);
        tube(root + Y * (height * .616f), root + X * (s * 2.264f - root.x), .016f, frost, 6);
        tube(root + Y * (height * .616f), root + Z * (s * 3.524f), .016f, frost, 6);
    }
    rod(root, root + Y * (height * .846f), .126f, graphite, 14, 10);
    rod(root, root + Y * .388f, radius * 1.34f, alloy, 14, 12);
}
void roof() {
    // Guardrails and luminaires along the accessible forward service walk.
    for (int s : signs) {
        V q = {s * 2.224f, 4.429f, .546f};
        for (int j = 0; j < 5; j++) {
            V p = q + Z * (j * 1.537f);
            tube(p, p + Y * .849f, .038f, alloy);
            rod(p, p + Y * .327f, .057f, graphite, 14, 8);
        }
        for (int j = 0; j < 2; j++) {
            V p = q + Y * (.431f + j * .403f);
            rod(p, p + Z * 6.161f, .037f, j ? frost : alloy, 14, 8);
        }
        V p = {s * 2.314f, 4.415f, 1.096f};
        rod(p, p + Y * 1.102f, .108f, graphite, 14, 10);
        rod(p + Y * .658f, p + Y * 1.271f, .07f, snow, 14, 8);
        Rack light(p + Y * 1.242f, (X + Z * (s * .313f)).unit());
        for (int j : signs)
            fixture(light, j * .353f, 0, .091f, .64f, whiteLamp);
        light.slab(0, .141f, .098f, 1.397f, .069f, .298f, alloy);
        antenna(p + Z * .378f, s < 0 ? 2.334f : 1.521f);
    }
    // Primary ranging mast and short-range acquisition dish.
    tower({.918f, 4.491f, 5.591f}, 7.734f, .702f, 8);
    V socket = {-1.413f, 4.468f, 8.949f};
    rod(socket, socket + Y * 1.717f, .312f, alloy, 14, 12);
    rod(socket, socket + Y * .42f, .712f, graphite, 14, 12);
    rod(socket + Y * 1.472f, socket + Y * 1.634f, .563f, graphite, 14, 12);
    V axis = V{-.539f, .739f, -.481f}.unit();
    dish(socket + Y * 1.764f + axis * .197f, axis, 1.651f, 18);
    for (int bay = 1; bay < 4; bay++) {
        float z = 8 * bay + 3.989f;
        box({0, 4.584f, z}, 4.157f, .367f, 3.749f, graphite);
        for (int s : signs) {
            Rack flank({s * 1.479f, 4.618f, z}, Z * s);
            flank.slab(0, .418f, 0, 3.655f, 1.097f, 1.194f, alloy);
            flank.face(0, .454f, .604f, 3.344f, .741f, rubber, 2);
            flank.slab(0, .956f, 0, 3.697f, .187f, 1.222f, snow);
            for (int j = -3; j <= 3; j++)
                flank.slab(j * .547f, .416f, .62f, .103f, 1.021f, .078f, frost);
            flank.slab(0, .439f, .626f, 3.591f, .07f, .077f, alloy);
        }
    }
}
// Each tracking array has eight framed strings of photovoltaic cells.
void solar(V origin, V axis) {
    axis = axis.unit();
    V u = axis.cross(Y).unit(), v = u.cross(axis);
    V o = origin + Y * 4.586f;
    auto at = [&](float x, float y, float z) { return o + u * x + v * y + axis * z; };
    auto beam = [&](float x, float y, float z, float w, float h, float d, V tint) {
        solid(at(x, y, z), u * w, v * h, axis * d, tint, 14);
    };
    V pivot = at(0, 0, -.481f);
    V p = {pivot.x, 0, pivot.z};
    rod(p - Y * 1.846f, p + Y * .351f, 1.046f, graphite, 14, 12);
    sleeve(p + Y * .351f, p + Y * 1.524f, .733f, .322f, alloy, 14, 12);
    tube(p + Y * 1.524f, pivot, .317f, snow, 12);
    rod(p + Y * 2.05f, p + Y * 2.691f, .371f, lapis, 14, 12);
    rod(pivot - u * 1.024f, pivot + u * 1.024f, .388f, alloy, 14, 12);
    for (int s : signs) {
        V a = pivot + u * (s * .864f);
        tube(a, p + Y * 2.731f, .119f, graphite);
        rod(a, a + u * (s * .224f), .401f, graphite, 14, 12);
        tube(a, at(s * 3.237f, 0, -.136f), .118f, alloy);
        beam(s * 1.91f, 0, -.139f, .164f, 5.482f, .181f, alloy);
        for (int j : signs)
            tube(a, at(s * 1.91f, 2.48f * j, -.187f), .08f, alloy);
        conduit(pivot - u * (s * .413f), p - u * (s * 1.413f) + Y * 2.817f, p + Y * 1.354f, .052f, rubber);
    }
    for (int j = 0; j < 4; j++)
        for (int k : signs) {
            float x = (j - 1.5f) * 1.634f, y = k * 1.407f;
            beam(x, y, -.047f, 1.581f, 2.757f, .122f, frost);
            V cell = (j + (k > 0)) % 2 ? rgb(0x172d62) : rgb(0x1c396c);
            plane(at(x, y, .018f), u * 1.484f, v * 2.661f, cell, 14);
            // Fine conductors and wider silver tie bars on the outside edges.
            for (int i = -1; i <= 1; i++)
                plane(at(x + i * .378f, y, .025f), u * .021f, v * 2.646f, azure, 14);
            for (int i = -3; i <= 3; i++)
                plane(at(x, y + i * .332f, .029f), u * 1.478f, v * .019f, i == 0 ? frost : azure, 14);
        }
    for (int j : signs) {
        beam(j * 3.277f, 0, -.052f, .111f, 5.655f, .214f, alloy);
        beam(0, j * 2.809f, -.046f, 6.662f, .126f, .212f, snow);
        for (int k : signs) {
            beam(j * 3.191f, k * 2.716f, .022f, .196f, .215f, .141f, graphite);
            beam(j * 3.217f, k * 2.731f, .093f, .122f, .084f, .04f, hazard);
        }
    }
    beam(0, 0, -.089f, 6.551f, .176f, .261f, ceramic);
    beam(0, 0, -.011f, .167f, 5.73f, .174f, frost);
    beam(0, 0, .064f, .346f, .361f, .156f, alloy);
}
void powerField() {
    V axis = {.292f, .476f, -.835f};
    V row = axis.cross(Y).unit();
    V first = {9.433f, 0, 14.255f};
    for (int i = 0; i < 3; i++) {
        V o = first + row * (7.278f * i);
        solar(o, axis);
        if (i > 0) {
            V a = o + Y * .391f, b = a - row * 7.278f;
            tube(a, b, .161f, graphite);
            tube(a + Y * .171f, b + Y * .171f, .071f, lapis);
            for (int j = 1; j < 4; j++) {
                box(mix(a, b, j * .25f) - Y * .543f, .268f, 1.294f, .339f, alloy);
            }
        }
    }
    V feed = {3.61f, .428f, first.z};
    tube(first + Y * .428f, feed, .192f, graphite);
    tube(first + Y * .624f, feed + Y * .196f, .071f, lapis);
    for (int j = 1; j < 4; j++)
        box(mix(first, feed - Y * .428f, j * .25f) - Y * .097f, .258f, 1.291f, .495f, alloy);
    // A fourth array supplies the radio on an independent run.
    V aux = {-28.697f, 0, 13.957f}, radio = {-14.115f, .251f, 17.355f};
    solar(aux, {.334f, .4f, -.852f});
    V a = aux + Y * .251f;
    tube(a, radio, .139f, graphite);
    tube(a + Y * .133f, radio + Y * .133f, .081f, alloy);
    for (int i = 1; i < 6; i++)
        box(mix(a, radio, float(i) / 6) - Y * .665f, .298f, 1.641f, .571f, alloy);
}
void base() {
    entrance();
    bays();
    dedication();
    umbilical();
    handholds();
    roof();
    earthLink();
    powerField();
}
} // namespace lunar_models
