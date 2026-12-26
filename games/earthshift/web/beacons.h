#pragma once
namespace eva {
const V safety = rgb(0xf9ae50), blacktop = rgb(0x121b26), alloy = rgb(0xc9c4b7), teal = rgb(0x70ebe0);
void lockActuator(Rack r, bool active) {
    r.panel(0, 0, .011, .54, .447, ink);
    r.face(0, .0, .077, .505, .416, iron);
    for (int i : signs) {
        r.slab(i * .218, 0, .10, .032, .359, .066, steel);
        r.face(i * .218, 0, .138, .021, .231, active ? teal : safety, 3);
    }
    float depth = body.engaged == (outside ? INGRESS : EGRESS) ? -.026f : 0;
    r.dial(0, 0, .078, .146, .024, blacktop, 0, 24);
    r.dial(0, 0, .10, .114, .016, steel, 14, 24);
    r.dial(0, 0, .113, .094, .04f + depth, active ? mint * .68 : safety * .72, 0, 24);
    r.dial(0, 0, .154f + depth, .079, .004, active ? mint : safety, 3, 24);
    r.sign(0, -.016, .161f + depth, active ? "GO" : "X", .065, ink, 2);
}
void dock() {
    bool open = done(START);
    Rack rear({0, 1.32f, .239f}, -X);
    lockActuator(rear, open);
    for (int i : signs) {
        rear.slab(i * .95f, .007f, .025, .648, .095, .081, blacktop);
        for (int j = -3; j <= 3; ++j) {
            V tint = (open && (cycle == 0 || (cycle * 10 > j + 4))) ? mint : safety;
            rear.face(i * (.95 + .081 * j), .007, .067, .064, .041, tint, 3);
        }
        rear.sign(.868 * i, .221, .023, i > 0 ? "09" : "EVA", .109, white, 1);
        rear.slab(1.38 * i, -.28, .013, .074, 1.31, .103, steel, 14);
        for (int j : signs)
            rear.slab(1.38 * i, -.28 + .47 * j, .055, .129, .151, .043, iron);
        for (int j = 0; j < 3; ++j)
            rear.slab(1.22 * i, .862f + .143f * j, .04, .234, .061, .048, steel);
    }
    rear.face(0, -.412, .005, 1.78, .253, ink, 10);
    rear.sign(0, -.437, .011, open ? "SURFACE   /   READY" : "LOCK   SEALED", .109, open ? mint : amber, 1,
              4);
    rear.sign(0, -.748, .004, "L U N A R     T R A N S F E R", .078, ink, 1);
}

void lampBody(V p) {
    p.y = grade(p.x, p.z);
    rod(p - Y * .11, p + Y * .051, .175, ink, 0, 8);
    rod(p + Y * .04, p + Y * .095, .156, alloy, 14, 8);
    rod(p + Y * .09, p + Y * .26, .061, iron, 14, 8);
    rod(p + Y * .16, p + Y * .207, .066, safety, 0, 8);
    rod(p + Y * .25, p + Y * .308, .124, blacktop, 0, 8);
    rod(p + Y * .478, p + Y * .501, .114, iron, 14, 8);
    for (int i : signs)
        for (int j : signs) {
            V q = p + X * (i * .071f) + Z * (j * .071f);
            rod(q + Y * .263, q + Y * .486, .009, steel, 14, 5);
        }
}
void gear() {
    for (int i = 0; i < lamps; i++)
        lampBody(lampPoint(i));
    // Cable run and tie clips lead from the lock to the portable light rack.
    V prev = {1.96f, .06f, -.4f};
    for (int i = 1; i <= 72; ++i) {
        float t = i / 72.f;
        V p = {1.96f + 1.1f * smooth(t) + .31f * sinf(t * 11), 0, -.4f - 12.7f * t};
        p.y = grade(p.x, p.z) + .033f;
        rod(prev, p, .041, t > .77f ? safety * .7 : iron, 0, 7);
        if (i % 7 == 0)
            rod(mix(prev, p, .72f), p, .054, i % 2 ? steel : safety, 14, 8);
        prev = p;
    }
    Rack r({2, 1.27f, -13}, -X);
    for (int i : signs) {
        r.slab(.71f * i, -.8, -.155, .122, 1.13, .139, iron);
        r.slab(.71f * i, -1.197, -.155, .235, .128, .644, steel);
        r.slab(.71f * i, -1.231, -.155, .28, .148, .708, blacktop);
        for (int j : signs)
            rod(r.pt(.71f * i, -.982, -.155), r.pt(.71f * i, -1.182, -.155 + .259 * j), .028, alloy, 14, 8);
        r.slab(.71f * i, -.854, -.155, .133, .124, .15, safety);
    }
    r.slab(0, 0, -.159, 2.069, .923, .39, iron);
    r.slab(0, .003, .02, 2.016, .86, .102, alloy);
    r.slab(0, .348, .075, 1.94, .123, .021, blacktop);
    r.sign(0, .32, .088, "PAD 07     /     APPROACH LIGHTS", .083, white, 1, 4);
    for (int i = -1; i < 2; ++i) {
        r.slab(.62 * i, -.038, .072, .596, .591, .051, blacktop);
        r.face(.62 * i, -.031, .1, .573, .546, i == 1 ? cobalt : steel);
        r.sign(.62 * i, .158, .105,
               i == 1   ? "03   /   BEACON"
               : i == 0 ? "02   /   GROUND"
                        : "01   /   COVER",
               .054, white, 1, 4);
        r.screws(.62 * i, -.038, .106, .51, .49);
    }
    r.dial(-.62, 0, .108, .135, .036, iron, 14, 18);
    r.dial(-.62, 0, .14, .103, .042, blacktop, 14, 18);
    r.sign(-.62, -.228, .111, "PH2", .076, white);
    r.dial(0, 0, .108, .147, .033, blacktop, 0, 18);
    r.dial(0, 0, .138, .104, .011, safety, 0, 16);
    r.sign(0, -.225, .111, "19 MM", .065, white);
    r.dial(.62, 0, .103, .156, .044, blacktop, 0, 20);
    r.dial(.62, 0, .148, .13, .022, alloy, 14, 20);
    for (int i : signs) {
        r.slab(.777 + i * .006, -.563, .024, .194, .09, .07, steel);
        r.slab(.994 * i, 0, .039, .066, .91, .176, ink);
        r.slab(.997 * i, .128, .038, .084, .061, .181, safety);
        rod(r.pt(.617 * i, -.406, -.16), r.pt(.617 * i, -.56, -.16), .064, ink, 0, 8);
        cable(r.pt(.617 * i, -.546, -.16), r.pt(.45 * i, -.73, -.232), .393, .028, i == 1 ? cobalt : ink);
    }
    // Mark the touchdown diameter and guide lights with low anchors.
    for (int i = 0; i < 12; ++i) {
        float a = i * PI / 6;
        V right = X * cosf(a) - Z * sinf(a), front = Z * cosf(a) + X * sinf(a);
        V p = padCenter + front * 6.1f;
        solid(p + Y * .022f, right * .823, Y * .068, front * .177, iron);
        solid(p + Y * .061f, right * .705, Y * .026, front * .133, safety, 5);
    }
}
void lights() {
    lockActuator(Rack({1.75f, 1.35f, -.392f}, X), true);
    Rack r({2, 1.27f, -13}, -X);
    float phase = g.pct[FUSE] * PI * 4.75f;
    V tip = jobs[FUSE].p;
    r.dial(-.62, 0, .178, .073, .02, alloy, 14, 16);
    for (int i = 0; i < 2; ++i) {
        float a = phase + PI * .5f * i;
        solid(tip + Z * .003, (X * cosf(a) + Y * sinf(a)) * .117, (Y * cosf(a) - X * sinf(a)) * .018,
              Z * .013, black);
    }
    float angle = PI * .34f + g.pct[GROUND] * PI * 1.65f;
    V lug = jobs[GROUND].p;
    V x = X * cosf(angle) + Y * sinf(angle), y = Y * cosf(angle) - X * sinf(angle);
    // A six-sided lug, visible through the gap as the cover rises.
    for (int i = 0; i < 6; ++i) {
        V a = x * cosf(i * PI / 3) + y * sinf(i * PI / 3);
        V b = x * cosf((i + 1) * PI / 3) + y * sinf((i + 1) * PI / 3);
        V p = lug + a * .065f, q = lug + b * .065f;
        quad(p, q, q + Z * .05, p + Z * .05, (a + b).unit(), alloy, 14);
        quad(lug + Z * .05, p + Z * .05, q + Z * .05, lug + Z * .05, Z, white, 14);
    }
    r.dial(0, 0, .208, .028, .013, iron, 14, 8);
    if (shutter < 1) {
        float h = .54f * (1 - smooth(shutter)), c = .255f - h * .5f;
        r.slab(0, c, .245, .57, h, .024, iron);
        r.face(0, c, .258, .54, h * .82, safety, 5);
        if (shutter < .49) {
            r.face(0, c, .26, .415, .102, ink);
            r.sign(0, c - .023, .264, "LOCKED", .057, white, 1, 4);
        }
    }
    V color = done(BEACON) ? mint : done(GROUND) ? amber : rgb(0x314256);
    float move = .045f * sinf(PI * g.pct[BEACON]);
    r.dial(.62, 0, .145, .107, .063f - move, color, done(GROUND) ? 3 : 0, 24);
    r.sign(.62, -.031, .211f - move, "TX", .082, black, 2);
    r.sign(.62, -.219, .108,
           done(BEACON)   ? "LIVE"
           : done(GROUND) ? "READY"
                          : "OFF",
           .066, done(GROUND) ? color : steel, 2, 4);
    for (int i = -1; i <= 1; ++i) {
        bool on = done(FUSE + i + 1);
        r.face(.62 * i, -.366, .079, .406, .022, on ? mint : amber, 3);
    }
    for (int i = 0; i < lamps; ++i) {
        V p = lampPoint(i);
        p.y = grade(p.x, p.z);
        bool fade = done(BEACON) && flight > (i / 2) * .115f;
        V color = fade ? (i < 12 ? ice : amber) : rgb(0x53667a);
        rod(p + Y * .309, p + Y * .478, .092, color, fade ? 3 : 0, 8);
    }
}
} // namespace eva
