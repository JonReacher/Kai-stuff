#pragma once
// All readouts are geometry, lit and projected by the same camera as the station.
struct Surface {
    V o, a, u, b;
    Surface(V p, V x, V y) : o(p), a(x), u(y), b(y.cross(x).unit()) {}
    V pt(float x, float y, float z) { return o + a * x + u * y + b * z; }
    void slab(float x, float y, float z, float w, float h, float d, V c, int m = 0) {
        solid(pt(x, y, z), a * w, u * h, b * d, c, m);
    }
    void face(float x, float y, float z, float w, float h, V c, int m = 3) {
        plane(pt(x, y, z), a * w, u * h, c, m);
    }
    void print(float x, float y, float z, const char *msg, float size, V c, int font = 1, float align = .5f) {
        letters(pt(x, y, z), a, u, msg, c, font, size, 0, align, 4);
    }
    void disc(float x, float y, float z, float r, float len, V c, int m = 0) {
        rod(pt(x, y, z), pt(x, y, z + len), r, c, m, 16);
    }
    void bolt(float x, float y, float z) {
        disc(x, y, z, .006, .002, ink);
        disc(x, y, z + .002, .004, .001, steel);
        face(x, y, z + .0035, .005, .001, black, 0);
    }
};
const V phosphor = rgb(0x86ffc5), shellColor = rgb(0xa1b1bd);
void readings(int room, char *a, char *b) {
    if (room == 0) {
        snprintf(a, 40, "DUST   %d SITES", 3 - cleaned(DUST1));
        snprintf(b, 40, "BUS LOAD  %02d/24 A", amps());
    } else if (room == 1) {
        snprintf(a, 40, "AIRFLOW    %d/3", cleaned(FILTER1));
        if (!done(COVER))
            strcpy(b, "PH2 / INTAKE B");
        else if (cleaned(FILTER1) < 3)
            strcpy(b, "BRUSH SCREENS");
        else if (!done(CASSETTE))
            strcpy(b, "CHANGE FILTER B");
        else if (!done(FITTING))
            strcpy(b, "P2 UNION LEAK");
        else if (!done(PLUG))
            strcpy(b, "02 LAN OPEN");
        else
            strcpy(b, done(VALVE) ? "PRESSURE STABLE" : "SET O2 / GREEN");
    } else if (room == 2) {
        strcpy(a, done(TUNE) ? "UPLINK ONLINE" : !done(RELAY) ? "BUS OPEN" : "TUNE / RF");
        strcpy(b, done(TUNE) ? "SELECT MODULE" : "REF / 01 NET");
    } else {
        strcpy(a, g.choice == 1 ? "GLASSHOUSE 04" : "OBSERVATORY 04");
        strcpy(b, done(START)        ? "SHIFT COMPLETE"
                  : done(COMMISSION) ? "POWER READY"
                  : g.choice == 1    ? "FEED CLOSED"
                                     : "COUPLER OPEN");
    }
    if (room < 3 && restored(room)) {
        strcpy(a, done(GATE0 + room) ? "HATCH OPEN" : "RELEASE HATCH");
        snprintf(b, 40, "%02d / %s", room + 2,
                 room == 2 ? (g.choice == 1 ? "GLASSHOUSE" : "OBSERVATORY") : labels[room + 1]);
    }
}
void miniature(Surface s, Item item) {
    if (item == DRIVER || item == WRENCH) {
        bool d = item == DRIVER;
        rod(s.pt(-.103, 0, 0), s.pt(.071, 0, 0), d ? .007 : .011, steel);
        rod(s.pt(-.112, 0, 0), s.pt(-.011, 0, 0), d ? .027 : .016, d ? cobalt : ink);
        for (int j = 0; j < 4; j++)
            s.slab(-.088 + .019 * j, 0, d ? .025 : .015, .007, d ? .028 : .016, .006, nickel);
        if (d)
            rod(s.pt(.07, 0, 0), s.pt(.096, 0, 0), .011, ink);
        else
            ring(s.pt(.071, 0, 0), s.a, s.u, .032, .011, steel, 0, 14);
    } else if (item == SCANNER) {
        s.slab(0, 0, .004, .137, .084, .049, steel);
        s.slab(-.014, 0, .031, .093, .071, .009, black);
        s.face(-.014, 0, .037, .082, .061, phosphor * .14, 12);
        for (int i = 0; i < 4; i++)
            s.face(-.018, .018 - i * .011, .038, .055 - i * .006, .003, mint * .65);
        s.disc(.047, .012, .029, .012, .009, enamel);
        s.face(.047, -.017, .034, .016, .008, amber);
        s.slab(-.043, .053, 0, .01, .031, .013, ink);
    } else if (item == ARC) {
        s.slab(-.022, .016, 0, .148, .071, .049, shellColor);
        s.slab(-.073, .016, 0, .05, .08, .06, iron);
        s.slab(-.052, -.041, 0, .042, .064, .035, ink);
        for (int k : signs) {
            rod(s.pt(.04, .016 + .024 * k, 0), s.pt(.11, .016 + .024 * k, 0), .008, nickel);
            for (int i = 0; i < 3; i++)
                s.slab(.047 + i * .013, .016 + k * .024, 0, .007, .032, .032, ink);
            s.disc(.108, .016 + k * .024, .002, .007, .005, ice, 3);
        }
        s.face(-.021, .016, .028, .066, .042, ink, 0);
        s.print(-.021, .01, .03, "ARC", .022, ice);
    } else if (item == VACUUM || item == BRUSH) {
        bool brush = item == BRUSH;
        rod(s.pt(-.11, 0, 0), s.pt(.066, 0, 0), .015, steel);
        rod(s.pt(-.083, 0, 0), s.pt(.003, 0, 0), .033, brush ? cobalt : shellColor, 0, 16);
        for (int k = 0; k < 4; k++) {
            float x = -.085 + .022 * k;
            rod(s.pt(x, 0, 0), s.pt(x + .007, 0, 0), .034, iron);
        }
        if (brush) {
            s.disc(.068, 0, -.012, .047, .026, ink);
            s.disc(.068, 0, .016, .037, .025, nickel);
            s.disc(.068, 0, .041, .019, .004, steel);
            for (int k = 0; k < 15; k++)
                s.disc(.068 + .038 * cosf(k * 2 * PI / 15), .038 * sinf(k * 2 * PI / 15), .014, .006, .026,
                       enamel);
        } else {
            s.slab(.071, 0, 0, .029, .091, .039, iron);
            s.face(.071, 0, .021, .009, .078, stripe);
        }
    }
}
void drawCase() {
    float lift = smooth(kit.lift);
    V u = (up + forward * .092f).unit();
#ifdef __wasm__
    // Leave room for the two-line equipment caption under the case.
    float depth = hi(.71f, .875f / aspect);
    Surface s(eye + forward * depth + up * (.024f - .84f * (1 - lift)), right, u);
#else
    float depth = hi(.636f, .85f / aspect);
    Surface s(eye + forward * depth - up * (.785f * (1 - lift)), right, u);
#endif
    s.slab(0, 0, -.035, .944, .589, .085, iron);
    s.slab(0, 0, .005, .919, .565, .018, ink);
    s.face(0, 0, .015, .90, .55, navy * .62, 12);
    for (int k : signs) {
        s.slab(k * .462, 0, 0, .027, .574, .067, steel);
        s.slab(0, k * .283, .013, .912, .022, .044, steel);
        for (int t : signs) {
            s.slab(k * .441, t * .266, .026, .054, .052, .046, iron);
            s.bolt(k * .442, t * .266, .049);
            s.slab(k * .29, t * .295, 0, .087, .034, .063, nickel);
        }
        s.slab(k * .115, .309, -.018, .022, .067, .033, iron);
    }
    s.slab(0, .339, -.02, .248, .029, .043, ink);
    for (int k : signs) {
        rod(s.pt(k * .502, -.24, 0), s.pt(k * .502, -.033, 0), .019, ink);
        for (int t : signs)
            rod(s.pt(k * .455, -.136 + t * .103, 0), s.pt(k * .507, -.136 + t * .103, 0), .017, steel);
        suit::grip(s.pt(k * .502, -.148, 0), s.u, s.a * k, -s.b, .02, k, 1.10);
    }
    s.print(-.401, .232, .023, "09   /   FIELD EQUIPMENT", .027, white, 0, 0);
    s.print(.399, .231, .024, kit.carry < 0 ? "TOOLS   /   03 x 02" : "RELOCATE TOOL", .021, amber, 1, 1);
    for (int i = 0; i < slots; i++) {
        float x = (i % 3 - 1) * .282f, y = .107f - (i / 3) * .219f;
        bool current = kit.cursor == i;
        V led = current ? phosphor : kit.carry == i ? amber : rgb(0x354a52);
        s.slab(x, y, .022, .276, .212, .018, iron);
        s.face(x, y, .032, .268, .204, led);
        s.slab(x, y, .035, .261, .197, .004, black);
        s.face(x, y + .02, .038, .249, .139, navy * .77, 12);
        s.face(x, y - .072, .039, .249, .038, current ? phosphor * .106 : ink);
        char tag[28];
        snprintf(tag, 28, "%02d   %s", i + 1, itemName[kit.cell[i]]);
        s.print(x, y - .081, .041, tag, .023, current ? phosphor : kit.cell[i] != EMPTY ? white : steel);
        if (kit.cell[i] != EMPTY && kit.cell[i] == kit.chosen)
            s.face(x - .112, y - .072, .042, .009, .021, amber);
        miniature(Surface(s.pt(x, y + .019, .054 + (kit.carry == i ? .032 : 0)), s.a, s.u), kit.cell[i]);
    }
    s.print(0, -.251, .036,
            kit.carry >= 0 ? "TRANSFER  /  SLOT SELECT" : "L R S    /    0 9    -    E V A    K I T", .018,
            steel);
}
void scanner(V pos) {
    // The glass, hood, straps and phosphor surface move as a single instrument.
    V a = (right + forward * .26f).unit();
    V n = (up.cross(a)).unit();
    V u = (up - n * .14f).unit();
    Surface s(pos, a, u);
    casting(s.pt(0, 0, -.042), a * .308, u * .226, s.b * .088, .018, iron);
    // Tubular side guard and knurled tuning knob on the ECHO receiver.
    rod(s.pt(.206, -.073, -.031), s.pt(.206, .073, -.031), .012, shellColor);
    rod(s.pt(.206, -.049, -.031), s.pt(.206, .049, -.031), .014, ink);
    for (int k : signs) {
        V elbow = s.pt(.206, k * .073, -.031);
        rod(elbow, s.pt(.187, k * .087, -.031), .012, shellColor);
        rod(s.pt(.187, k * .087, -.031), s.pt(.145, k * .087, -.031), .012, shellColor);
    }
    casting(s.pt(0, 0, .003), a * .299, u * .215, s.b * .024, .008, shellColor);
    casting(s.pt(-.018, .003, .017), a * .235, u * .182, s.b * .021, .007, ink);
    s.slab(-.018, .002, .03, .221, .17, .01, black);
    s.face(-.018, .002, .036, .208, .156, phosphor * .061, 12);
    s.slab(-.02, .095, .048, .237, .008, .062, iron);
    for (int k : signs) {
        s.bolt(.14 * k, -.096, .016);
        s.bolt(.14 * k, .097, .016);
        s.slab(.153 * k, 0, -.035, .017, .173, .068, black);
        s.slab(.074 * k, -.121, -.036, .051, .04, .067, ink);
    }
    s.slab(0, -.178, -.031, .186, .091, .09, iron);
    for (int i = 0; i < 5; i++)
        s.slab(0, -.153 - .017 * i, -.027, .198, .01, .106, ink);
    s.disc(.122, .055, .015, .022, .008, black);
    s.disc(.122, .055, .022, .019, .019, iron);
    s.disc(.122, .055, .041, .016, .002, steel);
    for (int i = 0; i < 16; i++) {
        float t = i * PI / 8;
        s.disc(.122 + .018 * cosf(t), .055 + .018 * sinf(t), .024, .0016, .016, black);
    }
    V knob = s.pt(.122, .055, .044);
    rod(knob, knob + a * .008 + u * .011, .0015, enamel, 3, 6);
    for (int i = 0; i < 5; i++)
        s.slab(.122, .017 - .009 * i, .016, .028, .004, .003, black);
    s.disc(.122, -.041, .015, .015, .006, iron);
    s.disc(.122, -.041, .021, .010, .004, here() < 3 && !arc.fixed[here()] ? cobalt : amber, 3);
    s.disc(.122, -.041, .025, .005, .001, porcelain, 3);
    s.disc(.122, -.078, .015, .011, .019, black);
    V cord = s.pt(.122, -.078, .034);
    for (int k = 1; k <= 33; k++) {
        float v = k / 33.f;
        V next = s.pt(.122 + .024 * v + .006 * sinf(k * 1.69f), -.078 - .163 * v,
                      .034 + .046 * sinf(v * PI) + .006 * cosf(k * 1.69f));
        rod(cord, next, .0046, ink, 0, 6);
        cord = next;
    }
    s.print(0, -.101, .017, "L R S   /   E C H O   4", .01, white);
    rod(s.pt(.11, .092, -.04), s.pt(.11, .167, -.04), .009, ink);
    rod(s.pt(.11, .166, -.04), s.pt(.11, .208, -.04), .004, steel);
    suit::grip(s.pt(.206, 0, -.031), u, a, -s.b, .017, 1, 1.08);
    rod(s.pt(-.142, -.098, -.014), s.pt(-.142, -.239, -.014), .022, iron);
    suit::grip(s.pt(-.142, -.162, -.014), u, -a, -s.b, .024, -1, 1.12);
    char a1[40], a2[40], tag[40];
    readings(here(), a1, a2);
    snprintf(tag, 40, "BAY %02d  /  %s", here() + 1,
             here() == 3 ? (g.choice == 1 ? "BIO" : "RF") : labels[here()]);
#ifdef __wasm__
    if (eva::outside) {
        strcpy(tag, "EVA   /   PAD 07");
        strcpy(a1, done(BEACON) ? "GUIDANCE ONLINE" : done(GROUND) ? "BEACONS READY" : "GUIDANCE DARK");
        strcpy(a2, !done(FUSE) ? "PH2 / SHIELD" : !done(GROUND) ? "19 MM / EARTH" :
                   !done(BEACON) ? "TX / STANDBY" : eva::flight < 34 ? "07 / APPROACH" : "07 / LANDED");
    }
    else if (here()==3 && done(START))
        survey::readings(tag,a1,a2);
#endif
    s.print(-.018, .058, .037, tag, .015, phosphor, 2);
    s.face(-.018, .049, .037, .19, .001, phosphor);
    s.print(-.018, .026, .037, a1, .0165, phosphor);
    s.print(-.018, .005, .037, a2, .0165, phosphor);
    static const char *targets[NTASK] = {
        "REGOLITH",    "REGOLITH", "REGOLITH",    "6 A",      "10 A",       "14 A",        "INTAKE A",
        "INTAKE B",    "INTAKE C", "O2 MANIFOLD", "ISOLATOR", "GLASSHOUSE", "OBSERVATORY", "LINE POWER",
        "PH2 / COVER", "FILTER B", "19 MM UNION", "LAN PLUG", "RF CARRIER", "FEED",        "TERMINAL",
        "TERMINAL",    "TERMINAL", "HATCH",       "HATCH",    "HATCH",
#ifdef __wasm__
        "TRANSFER LOCK", "TRANSFER LOCK", "PH2 / SHIELD", "GROUND LUG", "BEACON TX",
#endif
    };
    const char *detail = g.aim >= 0                         ? targets[g.aim]
                         : here() < 3 && !arc.fixed[here()] ? "CRC ERROR"
                         : done(START)                      ? "CREW INBOUND"
                                                            : "LOCAL BUS OK";
    if (here() < 3 && !arc.fixed[here()] && g.aim < 0 && g.noticeT <= 0)
        detail = "ARC-9  /  FAULT";
#ifdef __wasm__
    if (done(BEACON) && eva::flight >= 34 && g.aim < 0)
        detail = "CREW ON SITE";
    if (!eva::outside && here()==3 && done(START))
        detail = "SURVEY / ECHO 4";
#endif
    if (g.noticeT > 0 && g.notice)
        detail = g.notice;
    s.print(-.018, -.025, .038, detail, .016, porcelain);
    for (int i = 0; i < 53; i++) {
        float t = clockS * 4 - i * .24f;
        float h =
            .002 + (.006f + .012f * (here() < 3 && !arc.fixed[here()])) * sq(sinf(t)) * sq(sinf(t * .69f));
        s.face(-.111f + i * .00356f, -.057, .038, .002, h, phosphor * .79f);
    }
}
#include "arc.h"
#include "handtools.h"
void carryTool() {
    if (mode != PLAY)
        return;
    if (kit.lift > .01) {
        glClear(0x100);
        drawCase();
        flushWorld(true);
        return;
    }
    if (kit.shown == EMPTY || g.tool < .012f)
        return;
    glClear(0x100);
    float weight = (reduced ? .13f : 1.f) * (1 - .63f * g.focus);
    float dip = (1 - smooth(g.tool)) * .70f + body.total * .286f;

    V drag = (right * (-.007f * g.turnSpeed + .014f * g.move * sinf(g.step * 3.78f)) +
              up * (-.008f * g.tiltSpeed + .009f * g.move * sinf(g.step * 7.56f))) *
             weight;
    if (kit.shown == DRIVER || kit.shown == WRENCH) {
        handTool(dip, drag);
        flushWorld(true);
        return;
    }
    if (kit.shown == ARC) {
        drawArc(dip, drag);
        flushWorld(true);
        return;
    }
    if (kit.shown == SCANNER) {
        float x = lo(.154f, .105f * aspect) - .120f * g.focus;
        scanner(eye + right * x - up * (.054f + dip - .042f * g.focus) + forward * .587f + drag);
        flushWorld(true);
        return;
    }
    bool scrubbing = kit.shown == BRUSH;
    float working = g.service >= 0 && needed(g.service) == kit.shown ? smooth(g.contact) : 0;
    float progress = working ? g.pct[g.service] : 0;
    V base = eye + right * (.156f - .057f * g.focus) - up * (.081f + dip - .019f * g.focus) +
             forward * .499f + drag;
    V f = (forward - right * (.39f - .16f * g.focus) + up * (.018f + .145f * working)).unit();
    V u = f.cross(right).unit(), a = u.cross(f);
    V tip = base + f * .393;
    if (working > 0) {
        V q = jobs[g.service].p;
        if (scrubbing) {
            q = q + X * .176 + Z * (.165 * sinf(progress * PI * 7)) + Y * (.385 - progress * .77);
        } else {
            q = q + X * (.24 * sinf(progress * PI * 4)) + Z * (.26 - progress * .52);
        }
        V axis = (q - base).unit();
        f = mix(f, axis, working).unit();
        u = f.cross(right).unit();
        a = u.cross(f);
        tip = mix(base + f * .393, q - axis * (scrubbing ? .092f : .045f), working);
    }
    // Pistol grip and forward collar share their frames with the two gloves.
    V handle = base + f * .01 - u * .132;
    rod(handle - u * .087, handle + u * .111, .03, ink, 0, 16);
    rod(handle - u * .087, handle - u * .070, .041, steel, 0, 16);
    casting(base - f * .022, a * .133, u * .122, f * .126, .024, iron);
    casting(base - f * .082, a * .109, u * .094, f * .038, .012, steel);
    for (int k = 0; k < 5; k++)
        plane(base - f * .102 + u * (.026 - .013 * k), a * .072, u * .005, black);
    suit::grip(handle, u, a, f, .031, 1, 1.16);
    suit::grip(base + f * .248, f, -a * .87f - u * .49f, -a * .49f + u * .87f, .048, -1, 1.22);
    {
        bool brush = kit.shown == BRUSH;
        rod(base, base + f * .196, .072, brush ? cobalt : shellColor, 0, 20);
        for (int j = 0; j < 4; j++) {
            V p = base + f * (j * .042f + .012f);
            rod(p, p + f * .014, .076, j == 2 ? nickel : ink, 0, 18);
        }
        rod(base + f * .173, base + f * .339, .045, steel, 0, 18);
        rod(base + f * .313, tip, .029, iron, 0, 14);
        if ((tip - base).len() > .52f) {
            V joint = mix(base + f * .32, tip, .47);
            rod(base + f * .329, joint, .037, steel, 0, 14);
            rod(joint, joint + f * .037, .041, nickel, 0, 12);
        }
        rod(tip - f * .085, tip - f * .041, .053, cobalt, 0, 18);
        for (int j = 0; j < 6; j++) {
            V p = base + f * (.212f + j * .013f);
            rod(p, p + f * .006f, .049f, j == 4 ? steel : iron, 0, 16);
        }
        // Strain relief and the exposed power lead run down the left side.
        V wire = base - a * .069f + f * .028f + u * .012f;
        for (int i = 1; i <= 12; i++) {
            float t = i / 12.f;
            V next = base + f * (.028 + .312 * t) - a * (.069 + .036 * sinf(PI * t) - .024 * t) +
                     u * (.012 + .009 * sinf(t * 5));
            rod(wire, next, .007, black, 0, 7);
            wire = next;
        }
        if (brush) {
            rod(tip - f * .025, tip + f * .042, .102, iron, 0, 20);
            for (int j = 0; j < 21; j++) {
                float t = j * 2 * PI / 21 + (g.working ? clockS * 6 : 0);
                V p = tip + (a * cosf(t) + u * sinf(t)) * .094;
                rod(p, p + f * .092, .014, j % 4 ? enamel : nickel, 0, 6);
            }
        } else {
            casting(tip, a * .19, u * .061, f * .081, .013, ink);
            casting(tip + u * .029, a * .181, u * .023, f * .056, .008, stripe);
            for (int k : signs) {
                V wheel = tip + a * (k * .085) - u * .013;
                rod(wheel, wheel + a * (k * .016), .033, iron, 0, 14);
                rod(wheel + a * (k * .016), wheel + a * (k * .019), .016, steel, 0, 10);
            }
            solid(tip + u * .042, a * .151, u * .008, f * .018, g.working ? ice : porcelain, 3);
        }
        if (g.working && needed(g.aim) == kit.shown) {
            seed = 496;
            for (int i = 0; i < 44; i++) {
                float t = fmodf(clockS * 1.44f + rnd(), 1.f);
                V dust = tip + right * ((rnd() - .5) * .55) + up * (rnd() * .238);
                V p = mix(dust, tip, t) + up * (.17 * sinf(PI * t));
                plane(p, right * .006, up * .008, porcelain * (.38f + .52f * rnd()), 3);
            }
        }
    }
    casting(base + u * .068 + f * .084, a * .095, u * .046, f * .181, .009, iron);
    for (int k : signs)
        for (int j : signs) {
            V stud = base + u * .09 + a * (k * .04) + f * (.084 + j * .074);
            rod(stud, stud + u * .0035, .004, steel, 0, 6);
        }
    V sleeve = base - a * .074 + f * .082;
    plane(sleeve, f * .104, u * .037, enamel);
    letters(sleeve - u * .005 - a * .001, f, u, kit.shown == BRUSH ? "BR / 03" : "EX / 02", ink, 1, .017, 0,
            .5, 9);
    plane(base + u * .092 + f * .084, a * .072, f * .151, black);
    for (int j = 0; j < 3; j++)
        plane(base + u * .094 + f * (.052 + .033 * j), a * .043, f * .018,
              j == 0                                 ? amber
              : j == 1 && needed(g.aim) == kit.shown ? ice
              : g.working                            ? mint
                                                     : iron,
              3);
    flushWorld(true);
}
