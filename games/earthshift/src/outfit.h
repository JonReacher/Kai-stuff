#pragma once
// Room-specific permanent fittings. Uploaded with the shell once, not
// rebuilt from the individual fasteners and cables on every frame.
void identityPlate(Rack r, float x, float y, float d, const char *id, const char *date) {
    r.slab(x, y, d, .347, .14, .011, ink);
    r.face(x, y, d + .006, .328, .125, enamel);
    r.sign(x, y + .013, d + .008, id, .044, ink, 2);
    r.sign(x, y - .038, d + .008, date, .032, ink, 1);
    for (int k : signs)
        r.dial(x + k * .146, y, d + .007, .009, .003, steel, 0, 6);
}
void mug(V base, V axis) {
    rod(base, base + Y * .143, .058, enamel, 0, 20);
    rod(base + Y * .035, base + Y * .048, .059, cobalt, 0, 20);
    rod(base + Y * .142, base + Y * .148, .06, steel, 0, 20);
    rod(base + Y * .147, base + Y * .149, .052, rgb(0x281c11), 0, 20);
    ring(base + axis * .064 + Y * .084, axis, Y, .042, .009, enamel, 0, 14);
}
void keepsake(Rack r) {
    // A little faded print of the original three-person antenna team.
    r.slab(0, 0, 0, .308, .284, .007, enamel);
    r.face(0, .017, .005, .284, .216, navy);
    r.face(0, -.053, .006, .284, .072, steel);
    r.dial(-.085, .083, .007, .024, .001, ice);
    for (int j = -1; j <= 1; j++) {
        float x = j * .075;
        for (int k : signs) {
            r.slab(x + k * .012, -.055, .01, .016, .055, .005, white);
            r.slab(x + k * .03, -.013, .01, .009, .055, .005, enamel);
        }
        r.face(x, -.003, .014, .047, .064, white);
        r.face(x, -.019, .015, .047, .008, j ? cobalt : iron);
        r.dial(x, .049, .012, .026, .004, enamel);
        r.dial(x, .049, .017, .019, .004, ink);
        r.face(x - .004, .056, .022, .014, .005, stripe);
    }
    r.sign(0, -.122, .009, "MARE   /   94", .029, ink, 1);
    r.face(0, .139, .01, .124, .039, rgb(0x7a8c95));
}
void dockDetail() {
    Rack rack({-2.718, 0, 4.78}, Z);
    identityPlate(rack, .956, .418, .235, "RHEA ELECTRIC", "SN 1174 / 89");
    for (int j = -1; j <= 1; j++) {
        float x = j * .56;
        rack.face(x, 1.865, .269, .35, .082, ink);
        rack.sign(x, 1.843, .271, j < 0 ? "AUX" : j ? "HVAC" : "BUS", .056, enamel, 1);
        // Conduit drops, compression glands and insulated clamps.
        V a = rack.pt(x, 2.502, -.066);
        rod(a, a + Y * .49, .039, black);
        rod(a, a + Y * .081, .064, steel, 0, 8);
        rod(a + Y * .232, a + Y * .264, .05, nickel);
        cable(a + Y * .48, a + Y * .72 + X * .74, .093, .036, j ? ink : cobalt);
    }
    for (int i = 0; i < 3; i++) {
        float z = 2.52 + i * .882f;
        Rack bin({2.247, 0, z}, -Z);
        identityPlate(bin, 0, .319, .004, i == 0 ? "EVA / 16" : i == 1 ? "GLASS" : "SPARES", "FRA / 1991");
        for (int k : signs) {
            bin.slab(k * .25, .368, .01, .047, .69, .033, black);
            bin.slab(k * .25, .485, .027, .071, .097, .019, steel);
            bin.slab(k * .25, .48, .04, .047, .053, .012, ink);
        }
    }
    // A paper shift tag, bound handbook and gloves locker photograph.
    Rack locker({-2.751f, 1.47f, 1.139f}, Z);
    keepsake(locker);
    Rack card({-2.752f, 1.412f, 2.001f}, Z);
    card.face(0, 0, 0, .331, .413, rgb(0xb7c1c4));
    card.face(0, .198, .004, .182, .041, steel);
    card.sign(0, .114, .005, "SHIFT  12", .046, ink, 1);
    card.sign(0, .028, .005, "VAC FIRST", .045, ink, 1);
    card.sign(0, -.04, .005, "AUX OFF", .045, ink, 1);
    card.sign(0, -.135, .005, "- LIN", .038, ink, 1);
    for (int i = 0; i < 2; i++) {
        V p = {2.591f, .756f + i * .059f, 2.47f + i * .057f};
        box(p, .348, .054, .276, i ? navy : cobalt);
        box(p - X * .006, .352, .032, .254, enamel);
    }
    mug({2.549, .734, 3.444}, Z);
}
void airDetail() {
    for (int k : signs) {
        // Heavy external exhaust trunks flanking the two lamps.
        float x = k * 1.034;
        box({x, 3.187, 12}, .554, .474, 7.12, steel);
        for (int j = 0; j < 8; j++) {
            box({x, 3.181, 8.57f + j * .97f}, .58, .512, .063, iron);
            for (int i : signs)
                box({x + i * .232f, 2.91, 8.57f + j * .97f}, .029, .037, .038, nickel);
        }
    }
    Rack intake({-2.56, 0, 12.64}, Z);
    for (int i = -1; i <= 1; i++) {
        float x = i * .77;
        intake.face(x, 2.046, .304, .26, .08, ink);
        intake.sign(x, 2.024, .306, i < 0 ? "A" : i ? "C" : "B", .06, enamel, 1, 4);
        intake.slab(x, .423, .173, .619, .197, .072, iron);
        for (int k = 0; k < 8; k++)
            intake.face(x - .234 + .067 * k, .427, .211, .032, .128, black);
    }
    identityPlate(intake, .77, .736, .28, "IO AIRWORKS", "PF 3 / 1992");
    Rack o2({2.65, 0, 11.1}, -Z);
    o2.face(0, .402, .19, 1.21, .124, ink);
    o2.sign(0, .375, .192, "P2   /   55 - 79 kPa", .073, porcelain, 1, 4);
    cable({2.47, .51, 11.95}, {2.43, .45, 12.57}, .157, .053, nickel);
    for (int j = 0; j < 3; j++) {
        // Small pump impeller housings along the intake sill.
        float x = (j - 1) * .77f;
        intake.dial(x, .256, .16, .147, .06, black);
        intake.dial(x, .256, .22, .121, .003, iron);
    }
}
void operationsDetail() {
    Rack patch({1.87, 0, 21.79}, X);
    identityPlate(patch, .32, .33, .161, "HERMES", "RF / 1993");
    // Feeders from the isolator to the rooftop antenna.
    for (int j = -2; j < 3; j++) {
        float x = 1.87f + j * .146f;
        V foot = {x, 1.57f, 21.999};
        rod(foot, foot + Y * 1.53, .044, j % 2 ? ink : steel);
        for (int k = 0; k < 3; k++)
            rod(foot + Y * (k * .446 + .41), foot + Y * (k * .446 + .47), .054, nickel);
        cable(foot + Y * 1.49, {x * .67f, 3.26, 20.37}, .291, .043, j == 0 ? cobalt : ink);
    }
    // Work surface below the window, with field logs and a thermal printer.
    V desk = {2.666, .946, 17.93};
    box(desk, .743, .087, 1.318, enamel);
    for (int k : signs)
        box(desk + Z * (.521 * k) - Y * .473, .563, .91, .079, iron);
    Rack printer(desk + Y * .129 + Z * .261, -Z);
    printer.slab(0, 0, 0, .485, .167, .46, steel);
    printer.face(0, .028, .231, .386, .054, black);
    printer.face(.19, -.036, .231, .04, .017, mint, 3);
    printer.slab(0, .127, .031, .375, .064, .19, ink);
    printer.face(0, .286, .075, .303, .287, enamel);
    printer.sign(0, .382, .078, "EARTH / 04", .035, ink, 1);
    printer.sign(0, .322, .078, "SEEDS ON", .032, ink, 1);
    printer.sign(0, .278, .078, "NEXT LIFT", .032, ink, 1);
    for (int j = 0; j < 3; j++)
        printer.face(0, .232 - .027 * j, .079, .21 - j * .035, .006, iron);
    mug(desk + Y * .044 - Z * .36, Z);
    keepsake(Rack({-2.7, 1.468, 17.69}, Z));
    Rack file({-2.19, 0, 22.36}, Z);
    identityPlate(file, 0, .282, .009, "NORTH ARRAY", "SPOOL 03");
    for (int j = 0; j < 8; j++)
        ring({-2.58f, .79f + j * .041f, 22.36}, X, Z, .263, .023, j == 0 ? stripe : ink, 0, 18);
}
void habitation(int room) {
    if (room == 0)
        dockDetail();
    if (room == 1)
        airDetail();
    if (room == 2)
        operationsDetail();
    if (room == 3) {
        for (int k : signs) {
            Rack sill({k * 1.445f, .58, 31.248}, X);
            identityPlate(sill, 0, 0, .001, "VIEWPORT C", "APR 2000");
        }
        mug({.733, 1.18, 29.57}, X);
    }
}
void fans() {
    Rack intake({-2.56, 0, 12.64}, Z);
    for (int j = -1; j <= 1; j++) {
        float x = j * .77;
        for (int i = 0; i < 6; i++) {
            float t = i * PI / 3 + clockS * 6 * g.power[1];
            V a = Z * cosf(t) + Y * sinf(t), b = Y * cosf(t) - Z * sinf(t);
            plane(intake.pt(x, .256, .226) + a * .063, a * .088 + b * .035, b * .037, steel);
        }
        intake.dial(x, .256, .226, .034, .016, ink, 0, 10);
        for (int k = -2; k <= 2; k++)
            intake.slab(x, .256 + k * .043, .249, .23, .008, .008, black);
    }
}
