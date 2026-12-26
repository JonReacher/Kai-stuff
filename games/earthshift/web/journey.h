#pragma once
// An additional section, separate from the original station save. Unlike a
// bay (which has one clear aisle), a drive needs an actual return position.
// Never resume in a moving vehicle or inside an obstacle.
namespace eva {
// Sample the collision surface for the paused 2 m contour chart. No
// readback from WebGL or per-frame map texture generation is involved.
EXPOSE(topography) float *topography() {
    static float map[119][134];
    static bool ready = false;
    if (!ready) {
        for (int j = 0; j < 119; ++j)
            for (int i = 0; i < 134; ++i)
                map[j][i] = grade(-133.f + 2.f * i, 87.f - 2.f * j);
        ready = true;
    }
    return map[0];
}
float travelLog[17];
EXPOSE(journey) float *journey() {
    float v[] = {car.p.x,
                 car.p.z,
                 car.bearing,
                 car.odometer,
                 float(car.started),
                 float(car.riding),
                 float(destination),
                 float(contacts),
                 g.pos.x,
                 g.pos.z,
                 g.yaw,
                 receivers[0].a,
                 receivers[0].b,
                 receivers[1].a,
                 receivers[1].b,
                 receivers[2].a,
                 receivers[2].b};
    static_assert(sizeof(v) == sizeof(travelLog));
    memcpy(travelLog, v, sizeof(v));
    return travelLog;
}
EXPOSE(resumeJourney) void resumeJourney() {
    if (!rangeOpen())
        return;
    for (float x : travelLog)
        if (!isfinite(x) || fabsf(x) > 1.e7f)
            return;
    auto v = travelLog;
    contacts = int(v[7]) & 7;
    route(int(v[6]));
    for (int i = 0; i < 3; i++) {
        Receiver state = {v[11 + 2 * i], v[12 + 2 * i]};
        state.move(i, 0, 0);
        receivers[i] = state;
    }
    V position{v[0], 0, v[1]};
    float bearing = remainderf(v[2], 2 * PI);
    V line = headingAxes(bearing).z;
    bool valid = true;
    for (int side : signs) {
        V a = position + line * (.69f * side), test = a;
        constrain(test, 1.08f, true);
        if ((test - a).len() > .09f)
            valid = false;
    }
    boundary = 0;
    car.odometer = hi(0, v[3]);
    car.started = v[4] > 0;
    if (car.started) {
        if (!valid)
            return;
        car.p = position;
        car.bearing = bearing;
        car.suspension(true);
    }
    if (!outside)
        return;
    if (v[5] > 0 && car.started) {
        board();
        validHistory = false;
    } else {
        V p{v[8], 0, v[9]}, test = p;
        constrain(test, .26f);
        boundary = 0;
        parkedObstacle(test);
        if ((test - p).len() > .085f)
            return;
        p.y = 1.61f + grade(p.x, p.z);
        g.pos = p;
        g.yaw = remainderf(v[10], 2 * PI);
        g.pitch = -.12f;
        camera(g.pos, g.yaw, g.pitch);
    }
}
EXPOSE(recover) void recover() {
    if (!outside || !rangeOpen())
        return;
    car.riding = false;
    active = -1;
    release = alignment = ease = 0;
    car.speed = car.steering = car.rumble = 0;
    car.p = parking;
    car.bearing = 2.03f;
    car.suspension(true);
    transfer(true);
    g.yaw = 1.98f;
    camera(g.pos, g.yaw, g.pitch);
    play(LATCH);
}
} // namespace eva
