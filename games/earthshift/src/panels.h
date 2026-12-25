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
    instructions(r, first, second);
    snprintf(title, 40, "%02d  /  %s", r + 1, labels[r]);
    wall.sign(0, .265, .144, title, .093, phosphor, 2, 4, .007);
    wall.face(0, .211, .145, .90, .007, phosphor, 3);
    wall.sign(0, .081, .146, first, .085, white, 1, 4);
    wall.sign(0, -.034, .146, second, .085, white, 1, 4);
    wall.sign(0, -.166, .146,
              restored(r)  ? "ACCESS GRANTED"
              : controller ? "VIEW / EQUIPMENT"
                           : "TAB / EQUIPMENT",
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
void instruments(int r) {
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
        wheel.sign(0, .635, .308, done(VALVE) ? "SUPPLY STABLE" : "STOP IN GREEN", .096, cream, 1, 4);
        for (int j = 0; j < 40; j++) {
            float f = (j + .5) / 40;
            wheel.face((f - .5) * 1.29, .813, .307, .028, .097, (f > .55 && f < .79) ? mint : iron, 3);
        }
        wheel.face(((done(VALVE) ? .67f : g.pct[VALVE]) - .5) * 1.29, .813, .315, .027, .163, lemon, 3);
        wheel.face(0, 1.972, .304, .381, .029, g.aim == VALVE ? ice : ink, 3);
        Rack intake({-2.56, 0, 12.64}, Z);
        for (int j = 0; j < 3; j++)
            progressLamps(intake, .77 * (j - 1), .923, .354, .62, FILTER1 + j);
    } else if (r == 2) {
        Rack p({1.87, 0, 21.79}, X);
        p.slab(0, .472, .249, 1.064, .476, .108, ink);
        p.sign(0, .31, .306, done(PICK) ? "PULLER IN KIT" : "TAKE PULLER", .097, g.aim == PICK ? ice : lemon,
               1, 4);
        if (!done(PICK))
            pliers(Surface(p.pt(0, .521, .379), X, Y), 2.28, 0);
        p.slab(0, .834, .258, 1.012, .157, .095, black);
        p.sign(0, .802, .315, done(RELAY) ? "LINK ONLINE" : "USE PULLER", .097, done(RELAY) ? mint : amber, 1,
               4);
        progressLamps(p, 0, 1.502, .341, .83, RELAY);
        for (int k = 0; k < 2; k++) {
            Rack terminal({-2.601, 0, 19.15f + 1.82f * k}, Z);
            terminal.slab(0, .623, .289, 1.491, .231, .066, ink);
            terminal.sign(0, .624, .327,
                          g.choice      ? (g.choice == k + 1 ? "DOCKED" : "STANDBY")
                          : done(RELAY) ? "INSTALL"
                                        : "OFFLINE",
                          .117, done(RELAY) ? mint : amber, 1, 4);
            progressLamps(terminal, 0, .556, .33, 1.23, GARDEN + k);
        }
    } else {
        Rack p({0, 0, 29.83}, X);
        p.face(0, 1.45, .344, 1.274, .481, navy, 12);
        p.sign(0, 1.498, .351,
               done(START)     ? "SHIFT COMPLETE"
               : g.choice == 1 ? "START GROW LAMPS"
                               : "ACQUIRE SIGNAL",
               .117, phosphor, 2, 4, .004);
        p.sign(0, 1.37, .353, done(START) ? "ALL BAYS ONLINE" : "LINK READY", .095, white, 1, 4);
        progressLamps(p, 0, 1.28, .35, 1.07, START);
    }
}
