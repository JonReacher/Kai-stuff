#pragma once
#include "models.h"
#include "terrain.h"
#include "beacons.h"
#include "moonlight.h"
#include "surface_fast.h"
#include "wheels.h"
#include "field_console.h"
#include "arrival.h"
namespace eva {
Batch building, lander, fixtures;
U shipDepth, fieldDepth, farDepth, carDepth, carFbo;
U cleanHull, shipFbo;
U skyProgram, shadowProgram, hullProgram, labelProgram, flareProgram;
U fastHullProgram, fastGroundProgram, fastCrewProgram;
void sunAxes() {
    uniform("sun", sun);
    uniform("east", east);
    uniform("north", north);
}
U shadowMap(int size, V center, float span, U *store = nullptr) {
    U tex, fbo;
    glGenTextures(1, &tex);
    bind(0, tex);
    glTexImage2D(TEX, 0, 0x81a6, size, size, 0, 0x1902, 5125, nullptr);
    glTexParameteri(TEX, 10241, 9729);
    glTexParameteri(TEX, 10240, 9729);
    glTexParameteri(TEX, 10242, 33071);
    glTexParameteri(TEX, 10243, 33071);
    glTexParameteri(TEX, 0x884c, 0x884e);
    glTexParameteri(TEX, 0x884d, 515);
    targets.create(1, &fbo);
    if (store)
        *store = fbo;
    targets.activate(targets.framebuffer, fbo);
    targets.attach(targets.framebuffer, targets.depth, TEX, tex, 0);
    glDepthOnly();
    if (targets.status(targets.framebuffer) != targets.complete)
        fail("The surface shadow map could not be allocated.");
    glViewport(0, 0, size, size);
    glEnable(DEPTH);
    glDepthFunc(513);
    // A grazing ray crosses several centimetres of a texel on the low,
    // nearly flat pad. Bias by actual polygon slope in the light camera.
    glEnable(0x8037);
    glPolygonOffset(1.38f, 2);
    glClear(0x100);
    use(shadowProgram);
    pose();
    sunAxes();
    uniform("origin", center);
    uni("span", span);
    return tex;
}
void compileSurface() {
    skyProgram = program(spaceVS, spaceFS);
    shadowProgram = program(shadowVS, shadowFS);
    hullProgram = program(surfaceVS, surfaceFS, true);
    fastHullProgram = program(fastSurface::vertex, fastSurface::hull, true);
    fastGroundProgram = program(fastSurface::vertex, fastSurface::ground, true);
    fastCrewProgram = program(fastSurface::vertex, fastSurface::crew, true);
    labelProgram = program(surfaceVS, surfaceFS);
    flareProgram = program(surfaceVS, spriteFS);
}
// Compile while the lock closes. Split the one-time geometry uploads and
// depth passes across its opaque interval. Each stage can be interrupted
// by a pause, another shift or a save. A direct resume on the Moon can
// finish the same sequence immediately in render().
EXPOSE(prepareSurface) bool prepareSurface(bool sealed) {
    if (carDepth)
        return true;
    if (!skyProgram) {
        compileSurface();
        return false;
    }
    if (!sealed)
        return false;
    liveGeometry = false;
    if (!gridReady) {
        makeTerrain();
        return false;
    }
    if (!building.buf) {
        lunar_models::base();
        upload(building, false, true);
        lunar_models::lander();
        upload(lander, false, true);
        gear();
        upload(fixtures, false, true);
        return false;
    }
    if (!farDepth) {
        makeBuggy();
        makeStations();
        arrival::build();
        farDepth = shadowMap(1536, site, 164);
        for (auto &outpost : towers)
            draw(outpost, true);
        draw(rubble, true);
    } else if (!fieldDepth) {
        fieldDepth = shadowMap(2048, site, 58);
        // Do not bake self-shadow acne into a changing terrain tessellation.
        glPolygonOffset(.81f, 2);
        draw(rubble, true);
        // A hill can project into the near cascade along the solar axis,
        // even when its world-space distance from the dock is over 100 m.
        for (auto &outpost : towers)
            draw(outpost, true);
        draw(building, true);
        draw(fixtures, true);
    } else {
        // Keep the static hull in a depth-only template. Reuse its projection
        // and sampler when the door and passenger cast shadows on the pad.
        shadowMap(768, {}, 6.4f, &cleanHull);
        draw(lander, true);
        shipDepth = shadowMap(768, {}, 6.4f, &shipFbo);
        carDepth = shadowMap(384, car.p, 3.5f, &carFbo);
        drawBuggy();
    }
    glDisable(0x8037);
    targets.target(0, 0);
    return carDepth != 0;
}
void landingShadow() {
    static int last = -1;
    static float updated, look;
    bool suit = flight >= arrival::firstStep;
    bool idle = flight >= 54.93f && arrival::reply() > 3.65f;
    int phase = arrival::portrait ? 4 : idle ? 3 : suit ? 2 : flight > 36 ? 1 : 0;
    if (last == phase && (phase == 0 || (phase == 3 && fabsf(arrival::turn - look) < .16f) ||
                          (clockS >= updated && clockS - updated < .033f)))
        return;
    last = phase;
    updated = clockS;
    look = arrival::turn;
    glRestoreDepth(cleanHull, shipFbo, 768);
    glViewport(0, 0, 768, 768);
    glEnable(DEPTH);
    glEnable(0x8037);
    glPolygonOffset(1.38f, 2);
    use(shadowProgram);
    sunAxes();
    uniform("origin", {});
    uni("span", 6.4f);
    arrival::drawScene(false, true, suit);
    glDisable(0x8037);
}
void vehicleShadow() {
    // Translation alone needs no redraw. Cache the light-space silhouette
    // until steering or suspension changes its shape appreciably.
    static float yaw = -10.f, pitch, bank, steer;
    if (fabsf(yaw - car.bearing) < .018f && fabsf(pitch - car.pitch) < .023f &&
        fabsf(bank - car.lean) < .023f && fabsf(steer - car.steering) < .15f)
        return;
    yaw = car.bearing;
    pitch = car.pitch;
    bank = car.lean;
    steer = car.steering;
    targets.activate(targets.framebuffer, carFbo);
    glViewport(0, 0, 384, 384);
    glEnable(DEPTH);
    glEnable(0x8037);
    glPolygonOffset(1.24f, 2);
    glClear(0x100);
    use(shadowProgram);
    sunAxes();
    uniform("origin", car.p);
    uni("span", 3.5f);
    drawBuggy();
    glDisable(0x8037);
}
void setup(U pass, float plume) {
    use(pass);
    viewUniforms();
    sunAxes();
    bind(0, noiseT);
    bind(1, fontT);
    bind(2, skyT);
    bind(3, materialT);
    bind(4, fieldDepth);
    bind(5, shipDepth);
    bind(8, carDepth);
    bind(9, farDepth);
    glUniform1i(loc("noiseT"), 0);
    glUniform1i(loc("fontT"), 1);
    glUniform1i(loc("skyT"), 2);
    glUniform1i(loc("materialT"), 3);
    glUniform1i(loc("baseZ"), 4);
    glUniform1i(loc("shipZ"), 5);
    glUniform1i(loc("buggyZ"), 8);
    glUniform1i(loc("farZ"), 9);
    uniform("ship", craft());
    uniform("rover", car.p);
    uniform("heading", car.body.z);
    uni("driving", car.riding || arrival::portrait);
    pose();
    uni("torch", torch && !arrival::portrait);
    uni("rich", quality > 0);
    uni("lit", done(BEACON));
    uni("time", clockS);
    uni("stride", sinf(g.step * PI / .83f) * g.move);
    uni("boost", plume);
}
void trails() {
    for (int i = 0; i < prints; ++i) {
        auto f = track[i];
        V along = f.across.cross(Y);
        V d = f.center - eye;
        if (d.dot(forward) < -.4f || d.dot(d) > 440.f)
            continue;
        // Rubber tread impressions with a shallow raised edge in each groove.
        for (int j = -3; j < 4; ++j) {
            if (j == -1)
                continue;
            float width = (j == 3 ? .126f : j < 0 ? .135f : .164f);
            V origin = f.center + along * (float(j) * .049f);
            V a = f.across * (width * .5f);
            V b = along * .019f;
            auto project = [](V p) {
                p.y = grade(p.x, p.z) + .007f;
                return p;
            };
            V p = project(origin - a + b), q = project(origin + a + b);
            quad(p, q, project(origin + a - b), project(origin - a - b), Y, rgb(0x47454a), 20);
            if (quality && d.dot(d) < 60) {
                V edge = along * .007 + Y * .003;
                quad(p + edge, q + edge, q, p, Y, rgb(0xc9c9c9), 20);
            }
        }
    }
}
void glows(float plume) {
    if (!done(BEACON))
        return;
    auto sprite = [](V p, float w, float h, V color, int mat = 21) {
        plane(p, right * w, up * h, color, mat);
    };
    for (int i = 0; i < lamps; ++i) {
        V p = lampPoint(i);
        float phase = flight - (i / 2) * .115f;
        if (phase < 0)
            continue;
        float beam = 1. - smooth(clamp(fmodf(phase, 2.05f) * 3.f));
        p.y = grade(p.x, p.z) + .394f;
        V c = i < 12 ? ice : amber;
        p = p + (eye - p).unit() * .106f;
        sprite(p, .93f, .93f, c * (.62f + .41f * beam));
        sprite(p, 1.9f, .087f, c * (.32f + .34f * beam));
    }
    V q = craft();
    V red = rgb(0xff542c), green = rgb(0x56ffaf);
    for (int i : signs) {
        float power = .21f + .69f * (1 - smooth(fmodf(flight + .24f * i + 1.2f, 1.37f) * 5.1f));
        sprite(q + X * (i * 2.39) + Y * 3.07f + Z * .74f, 1.33f, 1.33f, (i == 1 ? red : green) * power);
    }
    if (plume <= 0)
        return;
    for (int i : signs)
        for (int j : signs) {
            V bell = q + X * (i * 1.07f) + Z * (j * 1.07f) + Y * .83f;
            float fire = plume * (1 + .11f * sinf(clockS * 52 + i + j * 2));
            float length = lo(3.9f * fire + .35f, bell.y * 1.31f);
            V flame = rgb(0xeac898) * fire;
            sprite(bell - Y * .33, 1.74f, 1.43f, flame * .53f);
            V cross = Y.cross(forward).unit();
            plane(bell - Y * (.37 * length), cross * 1.14f, Y * length, flame, 22);
            plane(bell - Y * (.22 * length), cross * .63f, Y * length * .65f, ice * fire, 22);
        }
    // Ballistic sprays skim straight out from the bells. Without an
    // atmosphere there is no rising smoke and no long-lived dust cloud.
    float strength = 1 - smooth((q.y - .9f) / 6.f);
    if (strength <= 0)
        return;
    U old = seed;
    seed = 731;
    for (int i = 0; i < (quality ? 152 : 69); ++i) {
        float angle = rnd() * 2 * PI, t = fmodf(flight * (1.04f + .93f * rnd()) + rnd(), 1.f);
        float r = 1.1f + (3.5f + rnd() * 3.4f) * t;
        V p = q + V{r * sinf(angle), -.98f * q.y + .09f + 4 * t * (1 - t) * (.083f + .365f * rnd()),
                    r * cosf(angle)};
        sprite(p, .96f + 1.34f * t, .25f + .62f * t, alloy * (.18f * strength * plume * (1 - t)), 23);
    }
    seed = old;
}
void render() {
    while (!prepareSurface(true)) {
    }
    vehicleShadow();
    bool onboard = flight >= arrival::firstStep;
    if (done(BEACON)) {
        if (onboard)
            arrival::updatePose();
        landingShadow();
    }
    beginWorld();
    glDepthFunc(513);
    visibility::view.prepare(eye, forward, right, up, focal / aspect, focal);
    visibility::view.insideStation = false;
    auto visible = [](V low, V high) { return visibility::view.visible({low, high}); };
    V ship = craft();
    bool seeBase = visible({-33, -2, -.57}, {33, 15, 33});
    bool seeShip = done(BEACON) && visible(ship - V{4, .1, 4}, ship + V{4, 8, 5.7f});
    bool seeCrew = onboard && visible(ship + V{-1.8f, 0, 1.3f}, ship + V{1.8f, 5.24f, 5.65f});
    bool seeGear = visible({-2, -.5, -42}, {13, 2, 0});
    bool seeBuggy = visible(car.p - V{2.4f, 1, 2.4f}, car.p + V{2.4f, 3.3f, 2.4f});
    float plume =
        done(BEACON) ? smooth(flight * .85f) * (1 - smooth((flight - touchdown + .27f) * 1.94f)) : 0;
    selectTiles();
    selectStations();
    if (seeBase)
        filterRoom(building);
    if (seeGear)
        filterRoom(fixtures);
    if (seeShip) {
        visibility::view.prepare(eye - ship, forward, right, up, focal / aspect, focal);
        visibility::view.insideStation = false;
        filterRoom(lander);
        visibility::view.prepare(eye, forward, right, up, focal / aspect, focal);
        visibility::view.insideStation = false;
    }
    bool fast = quality < 2;
    setup(fast ? fastHullProgram : hullProgram, plume);
    if (seeBuggy)
        drawBuggy(false, car.riding);
    drawStations(false);
    // Draw the nearer hard surfaces before the expensive regolith.
    if (seeBase)
        draw(building, true);
    if (seeGear)
        draw(fixtures, true);
    if (seeShip) {
        uniform("offset", ship);
        draw(lander, true);
        if (fast && seeCrew)
            setup(fastCrewProgram, plume);
        arrival::drawScene(false, false, seeCrew);
    }
    if (fast)
        setup(fastGroundProgram, plume);
    draw(dust, true);
    draw(rubble, true);
    if (fast)
        setup(fastHullProgram, plume);
    liveGeometry = true;
    lights();
    trails();
    tireTreads();
    if (seeBuggy)
        console();
    screens();
    if (car.riding && !webPhoto)
        steeringHands();
    if (active >= 0)
        tuningHands();
    upload(scratch, true, true);
    draw(scratch, true);
    setup(labelProgram, plume);
    draw(scratch, false, scratch.solid);
    if (seeBuggy)
        drawBuggy(true, car.riding);
    drawStations(true);
    if (seeBase)
        draw(building, false, building.solid);
    if (seeGear)
        draw(fixtures, false, fixtures.solid);
    if (seeShip) {
        uniform("offset", ship);
        draw(lander, false, lander.solid);
        arrival::drawScene(true, false, seeCrew);
    }
    glDepthFunc(515);
    use(skyProgram);
    viewUniforms();
    uniform("sun", sun);
    uni("viewHeight", float(rh));
    bind(0, noiseT);
    bind(2, skyT);
    glUniform1i(loc("noiseT"), 0);
    glUniform1i(loc("skyT"), 2);
    screen();
    glDepthFunc(513);
    if (done(BEACON)) {
        glEnable(BLEND);
        glBlendFunc(770, 1);
        glDepthMask(0);
        setup(flareProgram, plume);
        glows(plume);
        if (car.riding)
            wheelDust();
        flush();
        glDepthMask(1);
        glDisable(BLEND);
    }
    if (!webPhoto && !operating()) {
        glClear(0x100);
        worldUniforms(quality ? solidP : solidEcoP, g.power, false, 0);
        worldUniforms(quality ? worldP : ecoP, g.power, false, 0);
        suit::begin();
        carryTool();
        if (mode == PLAY) {
            float wave = arrival::wave(arrival::reply());
            if (wave > 0 && kit.shown == EMPTY && !kit.open && kit.lift < .01f)
                arrival::greetingHand(wave);
            else
                suit::drawBody();
        }
        flushWorld(true);
    }
    liveGeometry = false;
    visibility::view.active = false;
}
} // namespace eva
