#pragma once
#include "botany.h"
// Optional field readings share the scanner in both commissions. Leave the
// station, revisit, or transmit only part of a catalogue at any time.
namespace survey {
unsigned record;
Batch crops[6];
struct Star {
    float hours, degrees, size;
};
struct Field {
    const char *name, *reference;
    float hours, degrees, scale;
    Star stars[9];
    const char *lines;
};
// Recognisable finder patterns, using approximate J2000 equatorial positions.
// Stars are projected locally at the declination of each chart center.
const Field catalogue[6] = {
    {},
    {"CYGNUS",
     "DENEB",
     20.18f,
     37.8f,
     .017f,
     {{20.69, 45.28, 1.3},
      {20.37, 40.26, 1.1},
      {19.51, 27.96, .95},
      {19.75, 45.13, .9},
      {20.77, 33.97, 1},
      {21.22, 30.23, .76}},
     "0112131445"},
    {"URSA MAJOR",
     "DUBHE",
     12.42f,
     55.5f,
     .015f,
     {{11.06, 61.75, 1.27},
      {11.03, 56.38, 1},
      {11.9, 53.69, 1.05},
      {12.26, 57.03, .78},
      {12.9, 55.96, 1.11},
      {13.4, 54.93, 1.02},
      {13.79, 49.31, 1.22}},
     "01122330344556"},
    {"ORION",
     "RIGEL",
     5.58f,
     -.76f,
     .021f,
     {{5.92, 7.4, 1.3},
      {5.42, 6.35, 1.16},
      {5.68, -1.94, .94},
      {5.60, -1.2, .91},
      {5.53, -.3, .96},
      {5.80, -9.67, 1.12},
      {5.24, -8.20, 1.41},
      {5.59, -5.39, .84},
      {5.59, 9.93, .81}},
     "080214182334254637"},
    {"CASSIOPEIA",
     "SCHEDAR",
     1.25f,
     60.65f,
     .025f,
     {{.15, 59.15, 1.12}, {.68, 56.54, 1.16}, {.95, 60.72, 1.2}, {1.43, 60.23, .99}, {1.91, 63.67, 1.04}},
     "01122334"},
    {"LYRA",
     "VEGA",
     18.81f,
     35.6f,
     .039f,
     {{18.62, 38.78, 1.47},
      {18.75, 37.61, .84},
      {18.91, 36.90, .8},
      {18.98, 32.69, 1},
      {18.83, 33.36, .97},
      {18.74, 39.67, .75}},
     "01122334410515"}};
const char *name(int i) {
    return g.choice == 1 ? botany::labels[i].name : catalogue[i].name;
}
V center(int i) {
    return {(i < 3 ? -1.f : 1.f) * (g.choice == 1 ? 2.27f : 2.035f), g.choice == 1 ? 1.66f : 1.777f,
            25.98f + 1.82f * (i % 3)};
}
int target() {
    if (!done(START) || eva::outside || here() != 3 || kit.open || webPhoto || fabsf(forward.x) < .16f ||
        g.aim >= 0)
        return -1;
    int first = forward.x < 0 ? 0 : 3;
    if (!first && g.choice == 2)
        ++first;
    for (int i = first; i < (first < 3 ? 3 : 6); ++i) {
        V q = center(i);
        float t = (q.x - eye.x) / forward.x;
        if (t < 0 || t > 3.1f)
            continue;
        V diff = eye + forward * t - q;
        if (fabsf(diff.z) < .793f && fabsf(diff.y) < (g.choice == 1 ? .618f : .425f))
            return i;
    }
    return -1;
}
EXPOSE(catalogue) void restore(unsigned stored) {
    record = done(START) ? stored & (g.choice == 1 ? 63u : 62u) : 0;
}
void report(int i) {
    record |= 1u << i;
    announce("EARTH / TX OK", 1.4f);
    play(SCAN);
    pulse(.13, .36);
}
void readings(char *title, char *first, char *second) {
    int i = target();
    if (i < 0) {
        strcpy(title, g.choice == 1 ? "04  /  BOTANY" : "04  /  SURVEY");
        strcpy(first, g.choice == 1 ? "ACQUIRE BED" : "ACQUIRE FIELD");
        snprintf(second, 40, "EARTH  TX   %d/%d", __builtin_popcount(record), g.choice == 1 ? 6 : 5);
    } else {
        snprintf(title, 40, "%s  /  %s", botany::labels[i].id, name(i));
        strcpy(first, g.choice == 1 ? botany::labels[i].variety : catalogue[i].reference);
        strcpy(second, record & (1u << i) ? "EARTH / SENT" : "TX / READY");
    }
}
void build() {
    for (int i = 0; i < 6; ++i) {
        botany::tray(i < 3 ? -1 : 1, i % 3);
        upload(crops[i], false, true);
    }
}
void chart(Rack screen, int i, float live) {
    auto &gaze = catalogue[i];
    V c = (i % 2 ? ice : mint) * (.21f + .71f * live), faded = c * .272f;
    auto dot = [&](float x, float y, float w, float h, V color) { screen.face(x, y, .006, w, h, color, 3); };
    auto line = [&](V a, V b, float w, V tint) {
        V d = b - a;
        plane((a + b) * .5f, d, d.cross(screen.b).unit() * w, tint, 3);
    };
    screen.sign(-.286, .235, .008, gaze.name, .066, c, 1, 4);
    dot(0, .201, 1.135, .004, c * .65f);
    dot(.137, -.036, .004, .431, faded);
    if (live < .07f) {
        screen.sign(-.203, -.045, .015, "STANDBY", .081, amber, 1, 4);
        return;
    }
    // Atlas graticule and a moving acquisition sweep.
    for (int k = -3; k <= 3; ++k)
        dot(-.24 + k * .092, -.03, .002, .405, faded * .51f);
    for (int k = -2; k <= 2; ++k)
        dot(-.224, -.035 + k * .085, .637, .002, faded * .51f);
    float sweep = fmodf(clockS * .17f + .32f * i, 1.f);
    dot(-.547 + .647 * sweep, -.034, .004, .417, c * .379f);
    V p[9];
    float aspect = cosf(gaze.degrees * PI / 180) * 15 * gaze.scale;
    for (int j = 0; j < 9; ++j) {
        auto star = gaze.stars[j];
        if (!star.size)
            break;
        float x = -.23f - (star.hours - gaze.hours) * aspect;
        float y = -.04f + (star.degrees - gaze.degrees) * gaze.scale;
        p[j] = screen.pt(x, y, .009);
        float w = .014f * star.size;
        dot(x, y, w * 1.85, w * .41, c * 1.29f);
        dot(x, y, w * .58, w * 1.72, c * 1.21f);
    }
    for (const char *j = gaze.lines; *j; j += 2)
        line(p[j[0] - '0'], p[j[1] - '0'], .004, c * .54f);
    screen.sign(.351, .1, .01, gaze.reference, .065, porcelain, 1, 4);
    screen.sign(.356, -.013, .01, "143.6 MHz", .052, c, 1, 4);
    screen.sign(.36, -.219, .01, record & (1u << i) ? "TX OK" : "TRACK", .062,
                record & (1u << i) ? mint : amber, 2, 4);
    for (int j = 0; j < 25; ++j) {
        float wave = sinf(clockS * 3.8f + j * .423f + i * 2) * cosf(clockS * 2.3f - j * .275f);
        dot(.195 + j * .0134, -.092, .007, .008 + .083 * sq(wave), c);
    }
    screen.sign(.426, .245, .01, botany::labels[i].id, .059, c, 2, 4);
    dot(0, -.279, 1.14, .004, c * .59f);
}
void render() {
    if (g.choice == 1) {
        use(quality ? solidP : solidEcoP);
        for (int i = 0; i < 6; ++i) {
            filterRoom(crops[i]);
            draw(crops[i], true);
        }
        use(quality ? worldP : ecoP);
        for (auto &tray : crops)
            draw(tray, false, tray.solid);
    }
    for (int i = 0; i < 6; ++i) {
        bool greenhouse = g.choice == 1;
        if (!greenhouse && i == 0)
            continue;
        int side = i < 3 ? -1 : 1;
        float phase = (i % 3) * .115f + (side > 0 ? .06f : 0);
        float level = smooth((g.power[3] - phase) / .71f);
        if (greenhouse) {
            V q = {2.762f * side, 2.322f, 25.98f + 1.82f * (i % 3)};
            box(q, .826, .062, 1.584, steel);
            for (int strip = -2; strip <= 2; ++strip) {
                V lamp = mix(navy, rgb(strip % 2 ? 0xffefcd : 0xe5ffc4), level);
                box(q + X * (strip * .158f) - Y * .037f, .119, .026, 1.511, lamp, 3);
            }
            Rack bed({2.239f * side, .825f, q.z}, -Z * side);
            bed.face(-.661, 0, .062, .089, .021, record & (1u << i) ? mint : level > .6f ? amber : ink, 3);
        } else {
            V q = center(i);
            V delta = {.17, .64, .91};
            if (visibility::view.visible({q - delta, q + delta}))
                chart(Rack(q, -Z * side), i, level);
        }
    }
}
} // namespace survey
