#pragma once
#include "rover_model.h"
namespace eva {
Batch pipBody, cockpit, tires[2];
constexpr float headRoom = .032f;

// Bake an alternate indexable chassis from the seat once. Camera rotation,
// zoom and suspension don't affect this test in the chassis' local frame.
// The closed instrument housing and hood shield many overlapping layers.
void makeCockpit() {
    struct Section {
        V center, up, normal;
        float halfWidth, halfHeight, bevel;
        bool hides(V p) const {
            V e = driverSeat - center;
            p = p - center;
            float d = -normal.dot(p);
            if (d <= .001f)
                return false;
            // Intersect the sightline with this cross section. Bound the
            // projected point for every eye within headRoom, including bob.
            // After multiplying through by t+d the inequalities are linear
            // in eye depth t, so checking both extremes covers the interval.
            for (int side : signs) {
                float t = normal.dot(e) + side * headRoom;
                float x = fabsf(p.x) * t + headRoom * d;
                float y = fabsf(up.dot(p) * t + up.dot(e) * d) + headRoom * d;
                float w = (halfWidth - .001f) * (t + d), h = (halfHeight - .001f) * (t + d);
                if (x >= w || y >= h || x + y >= w + h - bevel * (t + d))
                    return false;
            }
            return true;
        }
    };
    // Dimensions from rover_model::dashboard and nose. Only use the
    // flat portion of the sloping hood between its aft and fore profiles.
    Section dash{rover_model::panel(0, 0, -.068f),
                 rover_model::screenUp,
                 rover_model::screenNormal,
                 .531f,
                 .176f,
                 .067f};
    Section back{{0, .746f, .703f}, Y, -Z, .4805f, .1725f, .069f};
    Section top{{0, .9175f, 1.094f}, V{0, -.012f, .66f}.unit(), V{0, .66f, .012f}.unit(), .446f, .33f, 0};
    rover_model::chassis();
    int kept = 0;
    for (int i = 0; i < count; i += 3) {
        bool behindDash = true, behindHood = true;
        for (int j = 0; j < 3; j++) {
            V p = verts[i + j].p;
            behindDash = behindDash && dash.hides(p);
            behindHood = behindHood && (top.hides(p) || back.hides(p));
        }
        // Each housing is convex. Require all three vertices to be
        // hidden by the same one, keeping every silhouette triangle.
        if (behindDash || behindHood)
            continue;
        for (int j = 0; j < 3; j++)
            verts[kept++] = verts[i + j];
    }
    count = kept;
    upload(cockpit);
}
void makeBuggy() {
    rover_model::chassis();
    upload(pipBody);
    makeCockpit();
    for (int i : signs) {
        rover_model::wheel(i);
        upload(tires[i > 0]);
    }
}
void pose(V p = {}, Axes basis = {X, Y, Z}) {
    uniform("mx", basis.x);
    uniform("my", basis.y);
    uniform("mz", basis.z);
    uniform("offset", p);
}
void drawBuggy(bool labels = false, bool seated = false) {
    pose(car.p, car.body);
    // Keep the complete chassis for shadows and any other viewpoint.
    const Batch &body = seated && aspect < 8 && (eye - car.seat()).len() <= headRoom ? cockpit : pipBody;
    draw(body, !labels, labels ? body.solid : 0);
    for (int i = 0; !labels && i < 4; i++) {
        auto &wheel = car.wheel[i];
        float steer = (i & 2 ? .415f : -.164f) * car.steering;
        Axes m = headingAxes(steer);
        V axle = car.body.transform(m.x), nose = car.body.transform(m.z);
        V up = car.body.y * cosf(wheel.roll) + nose * sinf(wheel.roll);
        pose(wheel.hub, {axle, up, axle.cross(up)});
        draw(tires[i & 1], true);
    }
    pose();
}
void console() {
    if ((eye - car.p).len() > 5)
        return;
    V origin = car.point(rover_model::screen);
    V horizontal = car.body.x, vertical = car.body.transform(rover_model::screenUp);
    Surface display(origin, horizontal, vertical);
    if (!rangeOpen()) {
        display.print(0, .014, .003, "WAIT FOR LARK", .046, amber, 2);
        display.print(0, -.053, .003, "PAD CONTROL", .028, steel);
        return;
    }
    char words[24];
    snprintf(words, sizeof(words), "%02d", int(fabsf(car.speed) * 3.6f + .5f));
    display.print(-.163, .002, .003, words, .091, white, 2);
    display.print(-.16, -.061, .003, car.speed < -.01f ? "REV" : "KM/H", .031, mint);
    display.face(-.068, 0, .003, .003, .16, steel * .7f);
    V tangent = car.body.z;
    V ink = mint * .153f;
    for (int i = -2; i <= 2; i++) {
        display.face(.071f + i * .035f, 0, .002, .0017, .154, ink);
        display.face(.071f, i * .034f, .002, .17, .0017, ink);
    }
    // Heading-up, logarithmic range. A bright chevron points along the
    // planned bearing. Other receiver sites and the dock are left visible.
    display.face(.071, 0, .003, .012, .012, white);
    for (int i = 0; i < 4; ++i) {
        bool chosen = destination == i;
        V delta = destinationPoint(i) - car.p;
        float distance = delta.len();
        float dx = delta.dot(horizontal), dy = delta.dot(tangent);
        float factor = .076f * clamp(sqrtf(distance / 92.f)) / hi(.001f, sqrtf(dx * dx + dy * dy));
        float x = .071f + dx * factor, y = dy * factor;
        V color = chosen ? amber : i == 3 ? ice : contacts & (1 << i) ? mint : steel;
        display.face(x, y, .005, chosen ? .016 : .009, chosen ? .016 : .009, color);
        if (chosen) {
            for (int n = 1; n <= 4; n++)
                display.face(.071 + dx * factor * n * .18f, dy * factor * n * .18f, .004, .004, .004,
                             amber * .8f);
            display.print(.209f, .019, .003, routeTag(i), .042, color, 2);
            snprintf(words, sizeof(words), "%d", int(distance + .5f));
            display.print(.205f, -.042, .003, words, .03, ice);
        }
    }
}
void steeringHands() {
    // Generate the gloves about the seat, not the free-look camera.
    V f = forward, r = right, u = up;
    forward = car.body.z;
    right = car.body.x;
    up = car.body.y;
    for (int i : signs) {
        V grip = car.point(rover_model::gripCenter(i));
        auto pose =
            suit::handlePose(grip, -right * i, up, forward, .024f, 1.11f, .91f + .06f * i * car.steering);
        suit::draw(pose, i);
    }
    forward = f;
    right = r;
    up = u;
}
void tireTreads() {
    for (int i = 0; i < car.marks; i++) {
        const auto &t = tread[i];
        V d = t.center - eye;
        if (d.dot(forward) < -.7f || d.dot(d) > sq(quality ? 25 : 16))
            continue;
        V along = t.across.cross(Y);
        auto project = [](V p) {
            p.y = grade(p.x, p.z) + .008f;
            return p;
        };
        for (int l : signs) {
            V left = t.center + along * (.068f * l);
            V right = left + t.across * (.145f * t.side) + along * .042f;
            V margin = along * .045f;
            quad(project(left + margin), project(right + margin), project(left - margin),
                 project(right - margin), Y, rgb(0x605f62), 20);
            if (d.dot(d) < 80 && quality)
                quad(project(left + margin), project(right + margin), project(left + margin + along * .022),
                     project(right + margin + along * .022), Y, rgb(0xbdbec1), 20);
        }
    }
}
void wheelDust() {
    float speed = fabsf(car.speed);
    if (speed < 1.4f)
        return;
    U old = seed;
    seed = 345;
    float gain = clamp(speed / 7.2f);
    for (int i = 0; i < 44; i++) {
        float u = fmodf(clockS * (1.89f + .86f * rnd()) + rnd(), 1.f);
        V hub = car.wheel[(i & 1) + (car.speed < 0 ? 2 : 0)].hub;
        V drift = car.body.z * (-(car.speed < 0 ? -1.f : 1.f) * (.36f + u * (.84f + 2.86f * rnd()) * gain));
        drift = drift + car.body.x * ((rnd() - .5f) * (.26f + u * .95f));
        V p = hub + drift;
        // Short parabolic arcs in vacuum. The dust never hangs in the air.
        p.y = grade(p.x, p.z) + .05f + 4 * u * (1 - u) * gain * (.13f + .41f * rnd());
        float size = .13f + .36f * u;
        plane(p, right * size, up * size, alloy * (.131f * gain * (1 - u)), 23);
    }
    seed = old;
}
} // namespace eva
