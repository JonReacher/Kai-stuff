#pragma once
void handTool(float dip, V drag) {
    bool driver = kit.shown == DRIVER;
    int t = driver ? COVER : FITTING;
#ifdef __wasm__
    if (eva::outside)
        t = driver ? FUSE : GROUND;
#endif
    float k = g.service == t ? smooth(g.contact) : 0;
    V rest = eye + forward * .624 + right * .137 - up * (.089 + dip) + drag;
    V normal = surfaceNormal(t);
    V tip = mix(rest, fixture(t) + normal * (driver ? .002f : .042f), k);
    V f = mix((forward - right * .38 + up * .36).unit(), -normal, k).unit();
    V u = f.cross(right).unit(), a = u.cross(f);
    float p = g.pct[t];
    if (driver) {
        float spin = -.72f + k * (.24f + .86f * sinf(p * PI * 6));
        V across = a * cosf(spin) + u * sinf(spin), back = u * cosf(spin) - a * sinf(spin);
        V grip = tip - f * .207;
        rod(tip - f * .16, tip - f * .016, .011, steel);
        solid(tip - f * .011, across * .019, back * .004, f * .021, ink);
        solid(tip - f * .011, back * .019, across * .004, f * .021, ink);
        rod(grip - f * .095, grip + f * .083, .034, cobalt, 0, 18);
        rod(grip - f * .095, grip - f * .078, .036, ink);
        rod(grip + f * .061, grip + f * .078, .041, nickel);
        for (int i = 0; i < 10; i++) {
            float angle = i * PI / 5;
            V q = grip + (across * cosf(angle) + back * sinf(angle)) * .032;
            rod(q - f * .069, q + f * .055, .005, iron, 0, 6);
        }
        suit::grip(grip, f, across, back, .036, 1, 1.08);
    } else {
        float angle = .77f + k * (.34f + .48f * sinf(PI * p * 8));
        V length = a * sinf(angle) - u * cosf(angle), side = f.cross(length);
        ring(tip, a, u, .079, .018, steel, 0, 18);
        rod(tip + length * .072, tip + length * .33, .022, steel);
        V grip = tip + length * .231;
        rod(grip - length * .081, grip + length * .106, .031, ink);
        for (int j = -3; j < 5; j++) {
            V q = grip + length * (.022 * j);
            rod(q, q + length * .009, .033, j == 4 ? stripe : iron);
        }
        suit::grip(grip, -length, side, f, .032, 1, 1.08);
    }
}
