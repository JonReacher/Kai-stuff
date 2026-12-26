#pragma once
// ARC-9 field induction unit. The bearing and range are confined to
// the instrument's CRT. A lock comes from the physical panel hit test.
void receiverGlass(Surface s) {
    int r = here();
    bool fault = r < 3 && !arc.fixed[r], lock = arc.target >= 0;
    bool ack = arc.ack > 0;
    V shade = ack ? mint : fault ? (lock ? ice : amber) : phosphor;
    s.face(0, 0, .008, .147, .091, shade * .045f, 12);
    s.face(0, .017, .009, .138, .001, shade * .52);
    char label[24] = "";
    float needle = 0;
    if (fault) {
        V delta = devices[r].center - eye;
        float x = delta.dot(right), z = delta.dot(forward);
        needle = clamp(atan2f(x, z) * 1.55f, -1, 1);
        float dy = delta.dot(up), range = delta.len();
        const char *dir = lock                   ? "LOCK"
                          : delta.z < .16        ? "BACK"
                          : z < 0                ? "TURN"
                          : fabsf(x) > fabsf(dy) ? (x < 0 ? "LEFT" : "RIGHT")
                                                 : (dy > 0 ? "UP" : "DOWN");
        if (lock)
            snprintf(label, sizeof(label), "E4%d %.1fM", r == 0 ? 0 : r + 1, range);
        else
            snprintf(label, sizeof(label), "%s %.1fM", dir, range);
    } else
        strcpy(label, ack ? "RESTORED" : "NO FAULT");
    s.print(0, .025, .010, fault ? devices[r].name : ack ? "CRC  OK" : "BUS CLEAR", .0155, shade);
    s.print(0, -.036, .010, label, .0165, shade);
    for (int i = -17; i <= 17; i++) {
        float p = i / 17.f, offset = p - needle;
        float ring = expf(-27 * offset * offset);
        float h = fault ? .003f + .023f * ring * fabsf(sinf(clockS * 17 + p * 14))
                        : .002 + .003 * sq(sinf(clockS * 5 + p * 6));
        s.face(p * .00389, 0, .01, .0025, h, shade * .9);
    }
    if (fault)
        s.face(needle * .066, 0, .011, .0014, .032, white);
}
void discharge(V a, V b, int side, float power) {
    V prev = a;
    for (int i = 1; i <= 23; i++) {
        float t = i / 23.f;
        float phase = clockS * 235 + side * 4.63f;
        V noise = right * sinf(phase + i * 56.8f) + up * cosf(phase - i * 23.71f);
        V q = mix(a, b, t) + noise * (sinf(PI * t) * (.014f + .028f * t));
        if (i == 23)
            q = b;
        V c = side == 1 ? rgb(0x96f5ff) : rgb(0x4b94ff);
        rod(prev, q, .0041f * power * (.75f + 1.5f * t), c * 1.64, 3, 6);
        if (i % 5 == 0)
            rod(q, q + noise * .041, .0017f * power, ice, 3, 5);
        prev = q;
    }
}
void drawArc(float dip, V drag) {
    float kick = arc.flash / .205f;
    float zoom = g.focus;
    V base = eye + right * (.201f - .047f * zoom) - up * (.094f + dip - .012f * zoom) +
             forward * (.561f - .026f * kick) + drag;
    V f = (forward - right * (.29f - .084f * zoom) + up * (.021f + .061f * kick)).unit();
    V u = f.cross(right).unit(), a = u.cross(f);
    Surface s(base - f * .127, a, u);
    V handle = base - f * .037 - u * .147;
    rod(handle - u * .091, handle + u * .099, .031, ink, 0, 16);
    rod(handle - u * .076, handle - u * .098, .04, steel, 0, 16);
    casting(handle + f * .052 + u * .039, a * .053, u * .02, f * .089, .006, iron);
    rod(handle + u * .089 + f * .064, handle + u * .038 + f * (.055f - .013f * kick), .013, stripe);
    suit::grip(handle, u, a, f, .031, 1, 1.17, 1, .021f * (1 - kick));
    // A separate insulated foregrip keeps the support hand below the electrodes.
    V fore = base + f * .079 - a * .091 - u * .089;
    rod(fore - u * .087, fore + u * .081, .022, ink, 0, 14);
    rod(fore - u * .091, fore - u * .072, .028, nickel, 0, 14);
    rod(fore + u * .078, fore + u * .078 + a * .07, .028, iron, 0, 14);
    suit::grip(fore, u, -a, f, .023, -1, 1.11);
    if (kick > 0 && arc.hit >= 0)
        for (int i = 0; i < 15; i++) {
            float angle = 2.4f * i;
            V v = right * cosf(angle) + up * sinf(angle) - forward * .52f;
            float travel = (1 - kick) * (.09f + .24f * sq(sinf(41 * i)));
            rod(arc.end + v * travel, arc.end + v * (travel + .077f * kick), .005f * kick,
                i % 3 ? ice : white, 3, 5);
        }
    casting(base, a * .183, u * .139, f * .249, .025, iron);
    casting(base + f * .031, a * .186, u * .141, f * .132, .021, shellColor);
    casting(base + f * .098, a * .174, u * .125, f * .048, .016, ink);
    // Recessed induction deck. A three-position status bank is visible
    // above the CRT even when the bottom grip falls outside the view.
    for (int i = -1; i <= 1; i++) {
        V key = s.pt(i * .058, .076, -.026) + u * (i == 1 ? -.007 * kick : 0);
        casting(key, a * .046, u * .022, f * .041, .004, ink);
        casting(key + u * .008, a * .039, u * .018, f * .032, .003, i == 1 ? cobalt : enamel);
        plane(key - f * .021, a * .031, u * .007,
              i == 1   ? (kick > 0 ? white : amber)
              : i == 0 ? (arc.target >= 0 ? mint : iron)
                       : ice,
              3);
    }
    for (int i = 0; i < 4; i++) {
        V ridge = handle - u * .067 + u * (.034 * i);
        rod(ridge, ridge + u * .008, .032, iron);
    }
    s.slab(.108, 0, -.062, .019, .119, .081, ink);
    for (int i = 0; i < 9; i++) {
        s.slab(.117, .045 - .011 * i, -.068, .008, .005, .061, steel);
    }
    s.slab(-.088, .003, .002, .008, .083, .012, ink);
    s.face(-.088, .003, .009, .005, .074, arc.target >= 0 ? mint : amber);

    s.slab(0, .072, -.148, .095, .016, .141, black);
    for (int i = 0; i < 6; i++)
        s.slab(0, .082, -.11 - i * .018, .086, .005, .009, steel);
    for (int k : signs) {
        s.slab(k * .093, 0, -.095, .013, .118, .051, ink);
        s.slab(k * .096, .005, -.098, .015, .081, .028, nickel);
        s.slab(k * .104, 0, -.095, .005, .048, .007, black);
        V start = base + a * (.061 * k) + u * .047 + f * .095;
        V tip = start + f * .207 + u * .038;
        rod(start, tip, .011, nickel, 0, 14);
        for (int j = 0; j < 5; j++) {
            float t = .083f + j * .122f;
            rod(mix(start, tip, t), mix(start, tip, t + .087f), .032f - .002f * j, j == 0 ? stripe : ink, 0,
                16);
        }
        rod(mix(start, tip, .68f), mix(start, tip, .76f), .018, steel);
        rod(mix(start, tip, .91f), tip, .015, ink);
        V contact = tip + u * .025;
        rod(tip, contact, .011, nickel);
        rod(contact, contact + u * .008, .012, kick > 0 ? white : arc.target >= 0 ? ice : amber, 3);
        if (kick > 0)
            discharge(contact, arc.end, k, sqrtf(kick));
    }
    casting(s.pt(0, 0, -.017), a * .194, u * .152, s.b * .037, .015, steel);
    casting(s.pt(0, 0, .002), a * .16, u * .103, s.b * .01, .005, black);
    for (int k : signs) {
        s.bolt(k * .081, .058, .002);
        s.bolt(k * .081, -.057, .002);
    }
    s.slab(0, .058, .006, .158, .008, .023, ink);
    s.slab(-.027, -.061, .004, .078, .018, .003, black);
    s.print(-.027, -.066, .006, "ARC - 9", .012, enamel);
    for (int i = 0; i < 5; i++)
        s.face(.022 + i * .01, -.061, .005, .007, .011, i < 5 * (1 - arc.cool / .41f) ? mint : ink);
    receiverGlass(s);
}
