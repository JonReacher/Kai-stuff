#pragma once
// Glasshouse rack inserts. Units and the local frame match expansion().
// 21 is a two-sided blade. U spans the blade with the vein at .5,
// V runs from the petiole (0) to the tip (1). Backlight the leaf edges.
// 22 is berry skin. U wraps the fruit once, V is 0 at the calyx, 1 at
// the lower tip. A staggered seed pattern can follow those coordinates.
namespace botany {
enum Crop { Basil, Chives, Strawberry, Mint, Calendula };
struct Label {
    const char *id, *name, *species, *variety;
    V accent;
    Crop crop;
};
const Label labels[] = {
    {"A1", "SWEET BASIL", "Ocimum basilicum", "GENOVESE", rgb(0x98c254), Basil},
    {"A2", "CHIVES", "Allium schoenoprasum", "STARO", rgb(0xb097d1), Chives},
    {"A3", "STRAWBERRY", "Fragaria x ananassa", "SEASCAPE", rgb(0xf77254), Strawberry},
    {"B1", "STRAWBERRY", "Fragaria x ananassa", "TRISTAR", rgb(0xf25943), Strawberry},
    {"B2", "SPEARMINT", "Mentha spicata", "KENTUCKY COLONEL", rgb(0x57c7a7), Mint},
    {"B3", "CALENDULA", "Calendula officinalis", "ORANGE KING", rgb(0xffb441), Calendula}};
const V stalk = rgb(0x578631), shoot = rgb(0x91b745), fiber = rgb(0x604234);
const float spiral = 2.39996323f; // Golden angle in radians

void triangle(Vertex a, Vertex b, Vertex c) {
    if (count + 3 > MAXV)
        fail("Glasshouse mesh overflow");
    verts[count++] = a;
    verts[count++] = b;
    verts[count++] = c;
}
void facet(V a, V b, V c, V color) {
    V n = (b - a).cross(c - a).unit();
    triangle({a, n, color, {.5f, 0, 14}}, {b, n, color, {0, 1, 14}}, {c, n, color, {1, 1, 14}});
}
V ringPoint(V u, V v, float t) {
    return u * cosf(t) + v * sinf(t);
}
// Hollow, uncapped sections hide the ends inside stems or sockets.
void tube(V a, V b, float radius, V tint, int sides = 3) {
    V axis = (b - a).unit(), u = axis.cross(fabsf(axis.y) < .8f ? Y : X).unit(), v = axis.cross(u);
    V p = u * radius;
    for (int i = 1; i <= sides; i++) {
        V q = ringPoint(u, v, 2 * PI * i / sides) * radius;
        quad(a + p, b + p, b + q, a + q, (p + q).unit(), tint, 14);
        p = q;
    }
}

// A leaf is folded on its midrib and bowed from root to tip. Midrib
// normals stay continuous across the two halves. The larger blades have
// extra shoulder sections, while each sepal uses just four triangles.
void blade(V root, V offset, V across, float width, float arch, float roll, V tint, int rings = 2) {
    Vertex last[3];
    for (int j = 0; j <= rings + 1; j++) {
        float t = float(j) / (rings + 1);
        V span = (across + Y * (roll * (1.9f * t - .39f))).unit();
        V center = root + offset * t + (Y * arch + across * (width * roll * .31f)) * (4 * t * (1 - t));
        V n = span.cross(offset + Y * (arch * 4 * (1 - 2 * t))).unit();
        V color = tint * (.77f + .31f * t);
        Vertex mid = {center, n, color, {.5f, t, 21}};
        if (!j) {
            last[1] = mid;
            continue;
        }
        if (j == rings + 1) {
            triangle(last[0], last[1], mid);
            triangle(last[1], last[2], mid);
            break;
        }
        float w = width * (rings == 1   ? 1.f
                           : rings == 2 ? (j == 1 ? .96f : .78f)
                           : j == 1     ? .65f
                           : j == 2     ? 1.f
                                        : .857f);
        Vertex row[3];
        row[1] = mid;
        for (int k : signs) {
            V p = center + span * (k * w) - n * (w * .27f);
            row[k + 1] = {p, (n + span * (k * .49f)).unit(), color * .96f, {.5f + .5f * k, t, 21}};
        }
        if (j == 1) {
            triangle(last[1], row[1], row[0]);
            triangle(last[1], row[2], row[1]);
        } else
            for (int i = 0; i < 2; i++) {
                int outer = i * 2;
                Vertex a = last[outer], b = row[outer];
                auto strip = [&](Vertex p, Vertex q, Vertex v) {
                    if (i)
                        triangle(p, v, q);
                    else
                        triangle(p, q, v);
                };
                strip(a, last[1], mid);
                if (rings == 3) {
                    // Scallop the edges of each strawberry leaflet and mint leaf.
                    Vertex tooth = {mix(a.p, b.p, .336f) - span * (w * .155f * (outer - 1)),
                                    mix(a.n, b.n, .336f).unit(), color * .848f, mix(a.uv, b.uv, .336f)};
                    strip(a, mid, tooth);
                    strip(tooth, mid, b);
                } else
                    strip(a, mid, b);
            }
        for (int k = 0; k < 3; k++)
            last[k] = row[k];
    }
}

struct Bed {
    Rack r;
    const Label &label;
    uint32_t state;
    Bed(int s, int j)
        : r({2.755f * s, 0, 25.98f + 1.82f * j}, -Z * s), label(labels[(s < 0 ? 0 : 3) + j]),
          state(71161u + uint32_t(s + 1) * 9277u + uint32_t(j) * 8161u) {}
    // Local sequence makes tray construction independent of visibility order.
    float random(float a = 0, float b = 1) {
        state ^= state << 13;
        state ^= state >> 17;
        state ^= state << 5;
        return a + (b - a) * (state & 65535) / 65535.f;
    }
    V direction(float phase) { return ringPoint(r.a, r.b, phase); }
    float level(bool rear) { return rear ? (label.crop == Strawberry ? 1.322f : 1.162f) : 1.065f; }
    float depth(bool rear) { return rear ? -.181f : label.crop == Basil ? .101f : .174f; }
    V socket(int k, bool rear) {
        float x = .467f * k + (rear ? (k == 0 ? .106f : -.055f) : 0);
        return r.pt(x, level(rear), depth(rear));
    }
    // Shorten shoots near the wall and the transfer pipe. The shutoff
    // panel in front of A1 needs an extra hand's breadth of space.
    float reach(V p, V d, float len) {
        V local = p - r.o;
        float x = d.dot(r.a), z = d.dot(r.b), u = local.dot(r.a), v = local.dot(r.b);
        float front = label.crop == Basil ? .327f : .486f;
        if (x < -.03f)
            len = lo(len, (-.777f - u) / x);
        if (x > .03f)
            len = lo(len, (.777f - u) / x);
        if (z < -.03f)
            len = lo(len, (-.399f - v) / z);
        if (z > .03f)
            len = lo(len, (front - v) / z);
        return hi(.047f, len);
    }
    void tag() {
        V accent = label.accent;
        r.slab(0, 2.435f, .486f, 1.458f, .151f, .034f, ink);
        r.face(-.568f, 2.435f, .508f, .231f, .12f, accent, 14);
        r.sign(-.568f, 2.395f, .512f, label.id, .113f, black);
        r.sign(.113f, 2.39f, .509f, label.name, .126f, porcelain, 2, 9, .017f);
        // Printed seed card stays beside the feed on A1.
        float x = label.crop == Basil ? .601f : .262f;
        float w = label.crop == Basil ? .394f : .889f;
        r.slab(x, .815f, .538f, w, .211f, .039f, ink);
        r.face(x, .815f, .562f, w - .033f, .182f, rgb(0xebe6d6), 14);
        r.face(x - w * .5f + .037f, .815f, .567f, .035f, .18f, accent, 14);
        r.sign(x + .018f, .832f, .568f, label.variety, .076f, navy, 2, 9, .004f);
        float print = lo(.063f, (w - .118f) / width(label.species, 1, 1));
        r.sign(x + .018f, .756f, .568f, label.species, print, ink, 1);
        r.face(-.61f, .812f, .527f, .221f, .128f, iron, 14);
        for (int j = -1; j <= 1; j++)
            r.face(-.61f + .054f * j, .814f, .531f, .032f, .08f, j ? steel : accent, 14);
    }
    void channels() {
        tag();
        for (int rear = 0; rear < 2; rear++) {
            float y = level(rear), d = depth(rear);
            if (rear)
                for (int s : signs) {
                    float h = y - 1.048f;
                    r.slab(.625f * s, 1 + h * .5f, d, .072f, h, .248f, steel);
                }
            r.slab(0, y - .04f, d, 1.526f, .068f, .281f, enamel);
            r.face(0, y - .048f, d + .145f, 1.472f, .022f, cobalt, 14);
            // A small distribution line and a dripper loop for each net cup.
            float feed = d + .187f;
            tube(r.pt(-.756f, y, feed), r.pt(.756f, y, feed), .022f, iron, 5);
            for (int k = -1; k <= 1; k++) {
                V p = socket(k, rear);
                tube(p - Y * .015f, p + Y * .019f, .106f, ink, 8);
                V center = p + Y * .019f;
                for (int i = 0; i < 8; i++)
                    facet(center, center + direction(i * PI * .25f) * .106f,
                          center + direction((i + 1) * PI * .25f) * .106f, fiber);
                V tap = p + r.b * .187f;
                V q = tap + Y * .088f + r.a * .051f - r.b * .067f;
                tube(tap, q, .012f, cobalt);
                tube(q, p + Y * .019f + r.a * .071f, .012f, cobalt);
                tube(tap - r.a * .031f, tap + r.a * .031f, .028f, nickel, 4);
            }
        }
        for (int s : signs) {
            V a = r.pt(s * .754f, level(false), depth(false) + .187f);
            V b = r.pt(s * .754f, level(true), depth(true) + .187f);
            tube(a, b, .024f, steel, 5);
            tube(b, b - Y * (level(true) - .983f), .024f, cobalt, 5);
        }
    }
    // Five cream petals on a strawberry, many narrow ray florets on calendula.
    void blossom(V p, V n, float radius, V color, int petals) {
        n = n.unit();
        V u = (r.a - n * n.dot(r.a)).unit(), v = n.cross(u);
        float spin = random(0, PI);
        bool berry = petals == 5;
        for (int j = 0; j < petals; j++) {
            V d = ringPoint(u, v, spin + 2 * PI * j / petals), w = n.cross(d);
            V q = p + d * radius + n * (radius * random(.08f, .31f));
            V a = mix(p, q, .668f) + n * (radius * .079f);
            V h = w * (radius * (berry ? .394f : .151f));
            V tint = color * random(.86f, 1.05f);
            if (berry) {
                facet(p, a + h, a - h, tint);
                quad(a + h, a - h, q - h * .518f, q + h * .518f, n, tint, 14);
            } else {
                quad(p, a + h, q, a - h, n, tint, 14);
            }
        }
        V c = berry ? rgb(0xffbf29) : rgb(0xc46d0c);
        for (int j = 0; j < 6; j++) {
            V a = ringPoint(u, v, j * PI / 3), b = ringPoint(u, v, (j + 1) * PI / 3);
            V ctr = p + n * (radius * .137f);
            facet(ctr + n * (radius * .173f), ctr + a * (radius * .316f), ctr + b * (radius * .316f), c);
        }
    }
    // A wider shoulder tapers to a round tip. Duplicate the longitude seam
    // so the shader's staggered rows of seeds wrap without a UV jump.
    void fruit(V p, float radius, bool ripe) {
        V down = (-Y - r.b * .253f + direction(random(0, 2 * PI)) * .227f).unit();
        V u = down.cross(r.b).unit(), v = down.cross(u);
        V red = mix(rgb(0xe11d28), rgb(0xff4a27), random());
        V tint = ripe ? red : mix(rgb(0xb5c553), rgb(0xffb44c), random());
        float h = radius * random(2.14f, 2.6f);
        const float levels[] = {0, .137f, .389f, .721f, .913f, 1};
        const float widths[] = {0, .868f, 1, .675f, .364f, 0};
        const float tilt[] = {0, -.696f, .138f, .591f, .947f, 0};
        const int sides = 8;
        Vertex prev[6];
        for (int i = 0; i <= sides; i++) {
            V d = ringPoint(u, v, i * 2 * PI / sides);
            Vertex at[6];
            for (int j = 0; j < 6; j++) {
                V q = p + down * (levels[j] * h) + d * (widths[j] * radius);
                V normal = j == 0 ? -down : j == 5 ? down : (d + down * tilt[j]).unit();
                V albedo = j == 0 ? mix(tint, shoot, .57f) : tint * (1.025f - .13f * levels[j]);
                at[j] = {q, normal, albedo, {float(i) / sides, levels[j], 22}};
                if (i && j) {
                    if (j > 1)
                        triangle(prev[j - 1], at[j - 1], at[j]);
                    if (j < 5)
                        triangle(prev[j - 1], at[j], prev[j]);
                }
            }
            for (int j = 0; j < 6; j++)
                prev[j] = at[j];
        }
        for (int k = 0; k < 6; k++) {
            V d = ringPoint(u, v, PI * k / 3);
            V offset = (d * (k % 2 ? 1.148f : .941f) + down * (k % 2 ? .491f : -.312f)) * radius;
            blade(p - down * (radius * .036f), offset, d.cross(down), radius * .349f, radius * .138f, 0,
                  k % 2 ? shoot : stalk, 1);
        }
    }
    void strawberry(int k, bool rear) {
        V p = socket(k, rear) + Y * .011f;
        float phase = random(0, 2 * PI);
        for (int i = 0; i < 8; i++) {
            float angle = phase + i * spiral;
            V radial = direction(angle);
            float h = (rear ? .719f : .546f) * random(.401f, 1.051f);
            if (i == 0)
                h = rear ? .714f : .518f;
            if (i == 6)
                h = .157f;
            if (i == 7)
                h = rear ? .353f : .253f;
            float extent = reach(p, radial, random(.095f, .189f));
            V neck = p + radial * extent + Y * h;
            V joint = mix(p, neck, .55f) + radial * .042f;
            tube(p, joint, .006f, stalk);
            tube(joint, neck, .0046f, shoot);
            V tint = mix(rgb(0x1c6437), rgb(0x76ac31), random());
            // Each long petiole opens into three broad, separately bowed blades.
            for (int j = -1; j <= 1; j++) {
                V d = direction(angle + j * 1.036f);
                float len = reach(neck, d, random(.161f, .219f) * (j ? .847f : 1.f));
                V spread = d * len + Y * (len * random(-.554f, .325f));
                float roll = random(-.517f, .517f);
                blade(neck, spread, d.cross(Y), len * .519f, len * .348f, roll, tint * random(.83f, 1.16f),
                      3);
            }
        }
        float side = k == 1 ? -1.f : 1.f;
        V cluster = p + r.b * (rear ? .308f : .296f) + Y * (rear ? .578f : .427f) + r.a * (side * .041f);
        V elbow = mix(p, cluster, .615f) + Y * .121f;
        tube(p, elbow, .007f, stalk);
        tube(elbow, cluster, .006f, shoot);
        int berries = rear ? 2 : (k == 0 ? 3 : 2);
        for (int j = 0; j < berries; j++) {
            float dx = (j - .5f * (berries - 1)) * .121f;
            float drop = random(.056f, .188f);
            V top = cluster + r.a * dx + r.b * random(.008f, .061f) - Y * drop;
            tube(cluster, top, .0056f, shoot);
            bool ripe = !(rear && j == 1 && k != 0);
            fruit(top, ripe ? random(.036f, .049f) : .028f, ripe);
        }
        for (int j = 0; j < 2; j++) {
            float h = random(.383f, .625f);
            V end = p + r.a * ((j ? -.159f : .061f) * side) + r.b * random(.145f, .263f) + Y * h;
            V bend = mix(p, end, .701f) + Y * .046f;
            tube(p, bend, .0041f, stalk);
            tube(bend, end, .0036f, shoot);
            float radius = random(.036f, .051f);
            blossom(end, Y * .59f + r.a * random(-.7f, .7f) + r.b, radius, rgb(0xfff6df), 5);
        }
        // Short runners spread below the crowns.
        for (int j = 0; j < 4; j++) {
            V d = direction(phase + j * 1.562f);
            V end = p + Y * random(.101f, .173f) + d * .047f;
            tube(p, end, .004f, stalk);
            float size = reach(end, d, .162f);
            blade(end, d * size - Y * .079f, d.cross(Y), size * .54f, .061f, random(-.42f, .42f),
                  rgb(0x367627));
        }
    }
    // Basil and mint carry opposite leaf pairs, a quarter-turn between nodes.
    // Their upper pairs get progressively smaller below the flower spike.
    void spike(V p, V axis, bool isMint) {
        V end = p + axis * random(.112f, .157f);
        tube(p, end, .0043f, shoot);
        int layers = isMint ? 6 : 4;
        for (int i = 0; i < layers; i++) {
            float t = (i + .34f) / layers;
            V c = mix(p, end, t);
            float size = (isMint ? .033f : .04f) * (1 - .58f * t);
            for (int j = 0; j < 4; j++) {
                V d = direction(i * spiral + j * PI * .5f);
                V bud = c + (d + Y * .46f) * size;
                V side = d.cross(Y) * (size * .426f);
                V col = isMint ? rgb(0xd09ee4) : rgb(0xfff6d9);
                facet(c, bud + side, bud - side, col);
                facet(bud + side, bud + Y * (size * .47f) + d * size * .27f, bud - side, col * 1.1f);
            }
        }
    }
    void herb(int k, bool rear) {
        V origin = socket(k, rear) + Y * .009f;
        bool isMint = label.crop == Mint;
        float phase = random(0, PI * 2);
        for (int shootIndex = 0; shootIndex < 4; shootIndex++) {
            V out = direction(phase + shootIndex * 1.552f);
            V root = origin + out * .028f;
            float h = (rear ? .878f : .739f) * (1.f - .133f * shootIndex) * random(.913f, 1.05f);
            V top = root + out * reach(root, out, random(.126f, .18f)) + Y * h;
            V mid = mix(root, top, .462f) + out * .044f;
            tube(root, mid, .008f, stalk);
            tube(mid, top, .0055f, shoot);
            int nodes = shootIndex < 2 ? 6 : 5;
            float angle = random(0, 2 * PI);
            for (int i = 0; i < nodes; i++) {
                float t = i / float(nodes - 1), q = .11f + t * .878f;
                V petiole = q < .462f ? mix(root, mid, q / .462f) : mix(mid, top, (q - .462f) / .538f);
                V u = direction(angle + PI * .5f * i + random(-.184f, .184f));
                for (int s : signs) {
                    V d = u * s;
                    float len = reach(petiole, d, random(.181f, .287f) * (1 - t * t * .411f));
                    float lift =
                        hi(origin.y + .058f - petiole.y, len * (-.37f + t * .872f + random(-.26f, .22f)));
                    V tint = isMint ? mix(rgb(0x0f643d), rgb(0x6ab659), .43f * t + random(0, .58f))
                                    : mix(rgb(0x316628), rgb(0x9bbf3a), .47f * t + random(0, .521f));
                    blade(petiole, d * len + Y * lift, d.cross(Y), len * (isMint ? .346f : .423f),
                          len * (isMint ? .192f : .282f), random(-.56f, .56f), tint, isMint && i < 3 ? 3 : 2);
                }
            }
            if ((shootIndex == 0 && rear) || (shootIndex == 1 && k != 0))
                spike(top, (Y + out * .243f).unit(), isMint);
        }
    }
    // Slender chive leaves taper as they fan out from the net cup.
    void chiveLeaf(V p, V d, float height, float span, V tint) {
        float w = random(.009f, .015f);
        V side = d.cross(Y);
        V last[3];
        for (int i = 0; i < 3; i++) {
            float t = i * .413f;
            V center = p + Y * (height * t) + d * (span * t * t);
            V axis = (Y * height + d * (2 * span * t)).unit(), back = axis.cross(side);
            V ring[3];
            for (int k = 0; k < 3; k++)
                ring[k] = center + ringPoint(side, back, 2 * k * PI / 3) * (w * (1 - .36f * t));
            for (int k = 0; k < 3; k++) {
                int j = (k + 1) % 3;
                V n = (ring[k] + ring[j] - center * 2).unit();
                if (i)
                    quad(last[k], last[j], ring[j], ring[k], n, tint, 21, 0, t - .413f, 1, t);
                if (i == 2) {
                    V tip = p + Y * height + d * span;
                    triangle({ring[k], n, tint, {0, t, 21}}, {ring[j], n, tint, {1, t, 21}},
                             {tip, n, tint * 1.14f, {.5f, 1, 21}});
                }
            }
            for (int k = 0; k < 3; k++)
                last[k] = ring[k];
        }
    }
    void umbel(V p, float radius) {
        // Star-shaped lavender florets distributed on a spherical cap.
        for (int i = 0; i < 19; i++) {
            float h = -.64f + 1.61f * i / 18;
            V d = direction(spiral * i) * sqrtf(1 - h * h) + Y * h;
            V u = d.cross(Y).unit(), v = d.cross(u);
            V tint = mix(rgb(0x995fbe), rgb(0xf6bee9), random());
            V q = p + d * (radius * random(.81f, 1.17f));
            for (int j = 0; j < 3; j++) {
                V a = q + ringPoint(u, v, 2 * j * PI / 3) * radius * .438f;
                V b = q + ringPoint(u, v, 2 * (j + 1) * PI / 3) * radius * .438f;
                facet(p, a, b, tint);
            }
        }
    }
    void chives(int k, bool rear) {
        V p = socket(k, rear) + Y * .014f;
        float phase = random(0, PI * 2);
        for (int j = 0; j < 24; j++) {
            V d = direction(phase + spiral * j);
            float lift = j / 23.f;
            float height = random(.42f, .742f) * (rear ? 1.23f : 1) * (1.08f - lift * .328f);
            float len = random(.035f, .136f) + lift * .246f;
            V col = mix(rgb(0x206e39), rgb(0x8bd56b), random());
            V base = p + d * random(0, .094f);
            chiveLeaf(base, d, height, reach(base, d, len), col);
        }
        for (int i = 0; i < 2; i++) {
            V top = p + direction(phase + i * PI) * .146f + Y * (random(.571f, .974f) * (rear ? 1.f : .754f));
            tube(p, top, .0074f, stalk);
            umbel(top, random(.054f, .073f));
        }
    }
    void calendula(int k, bool rear) {
        V p = socket(k, rear) + Y * .009f;
        float phase = random(0, 2 * PI);
        V green = rgb(0x639733);
        for (int i = 0; i < 10; i++) {
            V d = direction(phase + i * spiral);
            float rise = random(.066f, .305f);
            V offset = d * reach(p, d, random(.161f, .278f)) + Y * rise;
            float roll = random(-.38f, .38f);
            blade(p, offset, d.cross(Y), .061f, .054f, roll, green * random(.74f, 1.2f));
        }
        for (int j = 0; j < 3; j++) {
            V d = direction(phase + 2 * j * PI / 3);
            float height = (rear ? .932f : .692f) * random(.79f, 1.06f) * (1 - j * .155f);
            V branch = p + Y * (height * .521f) + d * .101f;
            V head = p + Y * height + d * .152f;
            tube(p, branch, .008f, stalk);
            tube(branch, head, .006f, shoot);
            for (int i = 0; i < 10; i++) {
                float t = .17f + .079f * i;
                V start = t < .521f ? mix(p, branch, t / .521f) : mix(branch, head, (t - .521f) / .479f);
                V u = direction(phase + (i + 2 * j) * spiral);
                float len = reach(start, u, random(.174f, .268f) * (1 - t * t * .389f));
                float roll = random(-.388f, .388f);
                blade(start, u * len + Y * (len * .543f), u.cross(Y), len * .294f, len * .236f, roll,
                      green * random(.71f, 1.3f), 2);
            }
            V tint = mix(rgb(0xe9660f), rgb(0xffcb16), random());
            float radius = random(.054f, .083f);
            blossom(head, Y * random(.27f, 1.68f) + d * .76f + r.b, radius, tint, 14);
        }
    }
    void build() {
        channels();
        for (int k = -1; k <= 1; k++)
            for (int i = 0; i <= 1; i++) {
                if (label.crop == Strawberry)
                    strawberry(k, i);
                else if (label.crop == Chives)
                    chives(k, i);
                else if (label.crop == Calendula)
                    calendula(k, i);
                else
                    herb(k, i);
            }
    }
};
void tray(int s, int j) {
    Bed(s, j).build();
}
} // namespace botany
