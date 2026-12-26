#pragma once
void terminal(int r) {
    if (r == 3)
        return;
    float z = (r + 1) * 8;
    Rack wall({2.39, 1.59f, z - .414f}, X);
    wall.slab(0, 0, 0, 1.17, .965, .18, steel);
    wall.slab(0, .024, .103, 1.085, .781, .069, black);
    wall.face(0, .024, .141, 1.007, .715, phosphor * .067, 12);
    wall.screws(0, 0, .096, 1.08, .88);
    char title[40], first[40], second[40];
    readings(r, first, second);
    snprintf(title, 40, "%02d  /  %s", r + 1, labels[r]);
    wall.sign(0, .265, .144, title, .093, phosphor, 2, 4, .007);
    wall.face(0, .211, .145, .90, .007, phosphor, 3);
    wall.sign(0, .081, .146, first, .085, white, 1, 4);
    wall.sign(0, -.034, .146, second, .085, white, 1, 4);
    wall.sign(0, -.166, .146,
              !arc.fixed[r] ? "ARC-9  /  FAULT"
              : restored(r) ? "INTERLOCK OPEN"
                            : "INTERLOCK SEALED",
              .076, restored(r) ? mint : amber, 1, 4);
    wall.sign(0, -.275, .146, g.unease > 0 ? "BADGE COUNT   02" : "BADGE COUNT   01", .063, phosphor, 1, 4);
    wall.keys(-.13, -.405, .107, 8);
    // An optical head follows the occupant. There is no hostile actor.
    V base = {-1.69f, 2.337f, z - .56f};
    V dir = (eye - base).unit(), axis = dir.cross(Y).unit();
    rod(base, base + Z * .28, .057, black);
    rod(base, base + dir * .16, .117, cream);
    rod(base + dir * .16, base + dir * .2, .091, black);
    rod(base + dir * .2, base + dir * .21, .037, iron);
    rod(base + dir * .21, base + dir * .214, .016, rgb(0xff3c17), 3);
    rod(base + dir * .16 + axis * .093, base + dir * .183 + axis * .093, .012, g.unease > 0 ? red : mint, 3);
}
void progressLamps(Rack p, float x, float y, float d, float w, int task) {
    for (int i = 0; i < 16; i++) {
        float at = (i + .5f) / 16.f;
        V c = g.pct[task] >= at ? mint : task == g.aim ? ice * .44 : iron;
        p.face(x + w * (at - .5f), y, d, w * .05, .039, c, 3);
    }
}
// Each pushbutton has a rubber boot, a steel collar and a travelling lamp.
void button(Rack p, float x, float y, float z, float radius, int job, bool on) {
    float progress = g.pct[job];
    bool busy = progress > 0 && progress < 1;
    bool aim = g.aim == job;
    float press = pressDepth(job);
    float d = z + .082f - .052f * press;
    p.dial(x, y, z - .012, radius * 1.42, .041, black, 0, 24);
    p.dial(x, y, z + .027, radius * 1.27, .022, steel, 0, 24);
    p.dial(x, y, z + .048, radius * 1.124, .011, ink, 0, 24);
    p.dial(x, y, z + .052, radius, .052 - .043f * press, on ? iron : ochre, 0, 24);
    V glow = on ? mint : busy ? ice : enabled(job) ? amber : iron * .38;
    p.dial(x, y, d + .023, radius * .87, .008, glow * (aim ? 1.22f : .74f), 3, 24);
    p.dial(x, y, d + .032, radius * .675, .004, glow * (aim ? .42f : .21f), 3, 24);
    p.face(x, y, d + .037, radius * .103, radius * .48, glow * 1.34f, 3);
    for (int t : signs) {
        p.slab(x + t * radius * 1.64, y, z + .023, .031, radius * 2.48, .122, steel);
        p.face(x + t * radius * 1.64, y, z + .085, .017, radius * .97, aim ? ice : ink, 3);
    }
}
// Optical pickup lines run on the hardware itself. A healthy link
// loses its interference and the instrument drops the search signal.
void device(int r) {
    if (r >= 3)
        return;
    auto &d = devices[r];
    Rack p(d.center, X);
    bool bad = !arc.fixed[r], tracking = here() == r && kit.shown == ARC && !kit.open && body.total < .48f,
         lock = arc.target == r;
    float w = d.halfW, h = d.halfH;
    if (r == 1) {
        p.panel(0, 0, -.103, 1.21, .74, steel);
        for (int k : signs) {
            V foot = p.pt(k * .458, .28, -.065);
            rod(foot, foot + Y * .229, .027, black);
            rod(foot + Y * .215, foot + Y * .418, .014, steel);
            p.slab(k * .542, 0, -.023, .054, .558, .039, ink);
            p.face(k * .542, .175, 0, .018, .137, ochre);
        }
        p.vents(0, -.199, -.027, .94, .125);
        p.slab(0, .077, -.022, .956, .333, .039, black);
        p.face(0, .08, 0, .919, .281, phosphor * .06, 12);
        p.sign(0, .115, .001, "02  /  ROUTER", .105, phosphor, 1, 4);
        p.sign(0, .003, .001, bad ? "CRC ERROR" : "LINK OK", .083, bad ? amber : mint, 1, 4);
        for (int k = 0; k < 15; k++)
            p.face(-.42 + .06 * k, -.097, 0, .04, .023, bad ? (int(clockS * 8 + k) % 4 ? red : ink) : mint,
                   3);
    }
    if (bad) {
        for (int i = 0; i < 9; i++) {
            float t = i * 4.81f + floorf(clockS * 13) * 1.947f;
            p.face(w * .44f * cosf(t * .41), h * (.7f * sinf(t)), .003, w * (.42f + .41f * sinf(t)),
                   .004 + (i % 3) * .003, i % 3 ? ice * .4 : amber * .8, 3);
        }
    }
    if (tracking && (bad || (arc.ack > 0 && arc.hit == r))) {
        V glow = bad ? (lock ? ice : amber) : mint;
        for (int k : signs)
            for (int j : signs) {
                p.face(k * (w - .085f), j * h, .008, .201, .032, glow, 3);
                p.face(k * w, j * (h - .069f), .008, .032, .169, glow, 3);
            }
        if (bad)
            p.face(0, .88f * h * sinf(clockS * 3.41f), .007, w * 1.83, .009, glow * .72, 3);
    }
}
void instruments(int r) {
    device(r);
    terminal(r);
    if (r == 0) {
        Rack bus({-2.718, 0, 4.78}, Z);
        bus.slab(0, .698, .247, 1.83, .191, .085, black);
        char line[40];
        snprintf(line, 40, "LOAD   %02d / 24 A", amps());
        bus.sign(0, .662, .295, line, .142, amps() == 24 ? mint : amber, 1, 4);
        for (int j = 0; j < 3; j++) {
            int task = SIX + j;
            if (g.aim == task)
                bus.face(.56 * (j - 1), .974, .294, .29, .02, ice, 3);
        }
    } else if (r == 1) {
        Rack wheel({2.65, 0, 11.1}, -Z);
        wheel.slab(0, .755, .244, 1.46, .322, .12, black);
        wheel.sign(0, .635, .308, done(VALVE) ? "NOMINAL" : "O2  /  kPa", .096, cream, 1, 4);
        for (int j = 0; j < 40; j++) {
            float f = (j + .5) / 40;
            wheel.face((f - .5) * 1.29, .813, .307, .028, .097, (f > .55 && f < .79) ? mint : iron, 3);
        }
        wheel.face((valveSetting() - .5) * 1.29, .813, .315, .027, .163, lemon, 3);
        wheel.face(0, 1.972, .304, .381, .029, g.aim == VALVE ? ice : ink, 3);
        for (int k : signs) {
            V p = wheel.pt(k * .698, 1.728, .316);
            float a = 3.86f - (valveSetting() * 4.6f) + k * .12f;
            rod(p, p + (wheel.a * cosf(a) + Y * sinf(a)) * .114f, .006, red, 0, 8);
        }
        // Repeat pressure on the centre spindle. The long gauge below the
        // wheel can fall outside the helmet view at arm's length.
        V hub = jobs[VALVE].p - X * .208;
        rod(hub + X * .01, hub - X * .009, .114, ink, 0, 28);
        for (int i = 0; i <= 24; i++) {
            float q = i / 24.f;
            float theta = (q - .5f) * 4.15f;
            V ray = Y * cosf(theta) - Z * sinf(theta);
            rod(hub - X * .012 + ray * .081, hub - X * .012 + ray * .098, .0055,
                q > .55f && q < .79f ? mint : steel, 3, 5);
        }
        float theta = (valveSetting() - .5f) * 4.15f;
        V stem = hub - X * .018;
        rod(stem, stem + (Y * cosf(theta) - Z * sinf(theta)) * .088, .005, lemon, 3, 8);
        rod(hub - X * .016, hub - X * .028, .017, steel);
        Rack intake({-2.56, 0, 12.64}, Z);
        for (int j = 0; j < 3; j++) {
            float x = .77f * (j - 1);
            progressLamps(intake, x, .923, .354, .62, FILTER1 + j);
        }
    } else if (r == 2) {
        Rack p({1.87, 0, 21.79}, X);
        p.slab(0, 1.511, .224, .94, .108, .075, ink);
        p.sign(0, 1.482, .266, done(RELAY) ? "BUS ONLINE" : "BUS OPEN", .083, done(RELAY) ? mint : amber, 1,
               4);
        for (int k : signs)
            p.face(.39 * k, 1.513, .266, .076, .036, g.aim == RELAY ? ice : done(RELAY) ? mint : amber, 3);
        for (int k = 0; k < 2; k++) {
            Rack terminal({-2.601, 0, 19.15f + 1.82f * k}, Z);
            button(terminal, 0, .858, .324, .121, GARDEN + k, done(GARDEN + k));
            terminal.sign(.417, .826, .326,
                          g.choice == k + 1     ? "LIVE"
                          : enabled(GARDEN + k) ? "RDY"
                                                : "---",
                          .095, enabled(GARDEN + k) ? amber : mint, 1, 4);
            progressLamps(terminal, 0, .568, .33, 1.23, GARDEN + k);
        }
    } else {
        Rack p({0, 0, 29.83}, X);
        button(p, 0, 1.078, .492, .107, START, done(START));
        p.face(0, 1.45, .344, 1.274, .481, navy, 12);
        p.sign(0, 1.498, .351,
               done(START)     ? "SHIFT COMPLETE"
               : g.choice == 1 ? "GROW LAMPS"
                               : "EARTH LINK",
               .117, phosphor, 2, 4, .004);
        p.sign(0, 1.37, .353, done(START) ? "ALL BAYS ONLINE" : "STANDBY", .095, white, 1, 4);
        progressLamps(p, 0, 1.28, .35, 1.07, START);
    }
}
