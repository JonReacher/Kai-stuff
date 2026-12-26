#pragma once
#include "receivers.h"
// PIP is one continuous vehicle in the same field as the landing site.
// The four suspension points sample the walkable triangle grid. The
// chassis follows their mean plane, while differences remain as travel.
namespace eva {
constexpr float trackHalf = .86f, axleHalf = 1.06f, wheelRadius = .39f;
struct Axes {
    V x, y, z;
    V transform(V p) const { return x * p.x + y * p.y + z * p.z; }
    V local(V p) const { return {x.dot(p), y.dot(p), z.dot(p)}; }
};
Axes headingAxes(float a) {
    float c = cosf(a), s = sinf(a);
    return {{c, 0, -s}, Y, {s, 0, c}};
}
struct Wheel {
    V hub;
    float roll;
};
struct TyrePrint {
    V center, across;
    int side;
};
constexpr int treadCount = 384;
constexpr V driverSeat = {0, 1.54f, -.27f};
struct Rover {
    V p;
    float bearing, speed, steering, lean, pitch, yaw, tilt, freeLook;
    float braking, traversed, odometer, rumble, slip, armDelay;
    Axes body;
    Wheel wheel[4];
    bool riding, brake, started;
    int trackId, marks;
    V point(V local) const { return p + body.transform(local); }
    V seat() const { return point(driverSeat); }
    float defaultTilt() const { return -.143f - hi(0, 68.f - fov) * .0082f; }
    void suspension(bool immediate = false) {
        Axes level = headingAxes(bearing);
        float h[4], mean = 0;
        for (int i = 0; i < 4; ++i) {
            V v = p + level.x * ((i & 1 ? 1 : -1) * trackHalf) + level.z * ((i & 2 ? 1 : -1) * axleHalf);
            h[i] = grade(v.x, v.z);
            mean += .25f * h[i];
        }
        float roll = atanf((h[1] + h[3] - h[0] - h[2]) / (4 * trackHalf));
        float slope = atanf((h[2] + h[3] - h[0] - h[1]) / (4 * axleHalf));
        float chase = immediate ? 1.f : 1 - expf(-dt * 16);
        float strain =
            clamp(fabsf(mean - p.y) * 1.45f + fabsf(slope - pitch) * .8f + fabsf(roll - lean) * .5f);
        rumble = immediate ? 0 : rumble + (strain - rumble) * chase;
        p.y += (mean - p.y) * (immediate ? 1.f : 1 - expf(-dt * 38));
        p.y = clamp(p.y, mean - .028f, mean + .03f);
        pitch += (slope - pitch) * chase;
        lean += (roll - lean) * chase;
        V nose = level.z * cosf(pitch) + Y * sinf(pitch);
        V port = level.x * cosf(lean) + Y * sinf(lean);
        V normal = nose.cross(port).unit();
        body = {normal.cross(nose), normal, nose};
        for (int i = 0; i < 4; ++i) {
            V local = {(i & 1 ? 1 : -1) * trackHalf, wheelRadius, (i & 2 ? 1 : -1) * axleHalf};
            V v = point(local);
            float ground = grade(v.x, v.z);
            float travel = ground + wheelRadius - .012f - v.y;
            v = v + body.y * clamp(travel / hi(.5f, body.y.y), -.115f, .097f);
            wheel[i].hub = v;
        }
    }
    void cameraPose() {
        // Helmet yaw is independent of steering. It eases forward after
        // looking around while driving, never while framing a photograph.
        V side = body.x * cosf(yaw) - body.z * sinf(yaw);
        V front = body.z * cosf(yaw) + body.x * sinf(yaw);
        float tiltAt = tilt;
        V axis = body.y;
        if (reduced) {
            float levelAngle = bearing + yaw;
            side = X * cosf(levelAngle) - Z * sinf(levelAngle);
            front = Z * cosf(levelAngle) + X * sinf(levelAngle);
            axis = Y;
        }
        forward = front * cosf(tiltAt) + axis * sinf(tiltAt);
        right = side;
        up = forward.cross(right);
        eye = g.pos = seat() + axis * (bobScale * (.0025f * sinf(clockS * 1.35f) - .024f * rumble));
        g.yaw = atan2f(forward.x, forward.z);
        g.pitch = asinf(clamp(forward.y, -1.f, 1.f));
        focal = baseFocal() * (1 + .31f * g.focus);
        g.vel = {};
        g.aim = arc.target = -1;
    }
} car;
// 0–2 are remote sites, 3 is the dock. Track any site in any order.
V destinationPoint(int i) {
    return i == 3 ? V{1.75f, 1.35f, -.54f} : faceCenter(i);
}
const char *routeTag(int i) {
    const char *labels[] = {"01", "02", "03", "09"};
    return labels[i];
}
EXPOSE(route) void route(int target) {
    if (target >= 0 && target <= 3)
        destination = target;
}
TyrePrint tread[treadCount];
void resetWheels() {
    resetReceivers();
    car = {};
    car.p = parking;
    car.bearing = 2.03f;
    car.suspension(true);
}
bool operating() {
    return car.riding || active >= 0;
}
bool parkedObstacle(V &p) {
    V d = p - car.p;
    if (d.x * d.x + d.z * d.z > 6.76f)
        return false;
    Axes axes = headingAxes(car.bearing);
    V l = axes.local(d);
    float dx = 1.285f - fabsf(l.x), dz = 1.93f - fabsf(l.z);
    if (dx <= 0 || dz <= 0)
        return false;
    if (dx < dz)
        p = p + axes.x * (l.x < 0 ? -dx : dx);
    else
        p = p + axes.z * (l.z < 0 ? -dz : dz);
    return true;
}
int boardTarget() {
    if (!outside || car.riding || kit.open || webPhoto || cycle > 0 || g.aim >= 0)
        return 0;
    V d = car.p + Y * .96f - eye;
    float along = d.dot(forward);
    if (along < .1f || along > 4.75f)
        return 0;
    V local = headingAxes(car.bearing).local(d - forward * along);
    if (fabsf(local.y) > .88f || fabsf(local.z) > 1.48f || fabsf(local.x) > 1.12f)
        return 0;
    return !rangeOpen() ? -1 : d.dot(d) > sq(2.93f) ? 1 : 2;
}
void board() {
    cancelWork();
    kit.chosen = kit.shown = EMPTY;
    g.tool = g.focus = g.contact = g.low = g.move = g.hapticFine = g.roll = g.step = 0;
    g.turnSpeed = g.tiltSpeed = g.lateral = 0;
    g.crouching = g.runningFast = false;
    g.service = body.engaged = arc.target = arc.hit = -1;
    body.total = 0;
    for (float &f : body.reach)
        f = 0;
    torch = false;
    car.started = car.riding = true;
    car.armDelay = .48f;
    car.yaw = car.speed = car.steering = car.slip = car.rumble = car.freeLook = 0;
    car.brake = false;
    car.tilt = car.defaultTilt();
    car.suspension(true);
    car.cameraPose();
    play(LATCH);
    play(POWER);
    pulse(.29, .12);
    validHistory = false;
}
bool dismount() {
    // Check both running boards before trying a stop near the nose. On
    // a tight corner the player can always back out and try the other side.
    Axes flat = headingAxes(car.bearing);
    const V exits[] = {{-1.72f, 0, -.08f}, {1.72f, 0, -.08f}, {0, 0, 2.36f}, {0, 0, -2.36f}};
    for (V exit : exits) {
        V target = car.p + flat.transform(exit);
        if (constrain(target, .26f))
            continue;
        car.riding = false;
        car.speed = car.steering = car.rumble = 0;
        car.brake = false;
        car.suspension(true);
        target.y = grade(target.x, target.z) + 1.61f;
        g.pos = target;
        g.yaw = car.bearing + car.yaw;
        g.pitch = clamp(car.tilt, -.62f, .45f);
        g.turnSpeed = g.tiltSpeed = g.focus = g.move = 0;
        g.vel = {};
        g.hadUse = true;
        camera(target, g.yaw, g.pitch);
        play(LATCH);
        pulse(.16, .18);
        validHistory = false;
        return true;
    }
    return false;
}
void treads(float distance) {
    car.traversed += distance;
    if (car.traversed < .31f)
        return;
    car.traversed -= .31f;
    for (int i = 0; i < 2; i++) {
        int side = i * 2 - 1;
        V pos = car.wheel[i + (car.speed < 0 ? 2 : 0)].hub - Y * wheelRadius;
        tread[car.trackId] = {pos, car.body.x, side};
        car.trackId = (car.trackId + 1) % treadCount;
        if (car.marks < treadCount)
            car.marks++;
    }
}
void pilot() {
    if (active >= 0)
        return align();
    car.armDelay = hi(0, car.armDelay - dt);
    bool press = in.click || (in.use && !g.hadUse) || in.stow;
    g.hadUse = in.use;
    if (in.scan && !webPhoto) {
        route((destination + 1) % 4);
        play(SCAN);
    }
    if (press && !webPhoto && !car.armDelay) {
        if (fabsf(car.speed) < .36f) {
            if (dismount())
                return;
            play(ERROR_BEEP);
        } else
            car.brake = true;
    }
    if (in.runToggle)
        g.runningFast = !g.runningFast;
    if (in.z < .1f)
        g.runningFast = false;
    g.focus += (in.focus - g.focus) * (1 - expf(-dt * 12));
    float speed = sens * (1 - .53f * g.focus);
    float dx = speed * (in.dx * .00235f + in.turn * dt * 2.62f);
    float dy = speed * (in.dy * .00235f + in.tilt * dt * 1.96f);
    car.yaw = clamp(car.yaw + dx, -2.32f, 2.32f);
    car.tilt = clamp(car.tilt - dy, -1.35f, 1.14f);
    car.freeLook = hi(0, car.freeLook - dt);
    if (fabsf(dx) + fabsf(dy) > .0001f)
        car.freeLook = 2.8f;
    if (!webPhoto && (in.crouch || (!car.freeLook && fabsf(car.speed) > .8f))) {
        if (in.crouch)
            car.freeLook = 0;
        float step = in.crouch ? 1.f : 1 - expf(-dt * 2.45f);
        car.yaw -= car.yaw * step;
        car.tilt += (car.defaultTilt() - car.tilt) * step;
    }
    g.turnSpeed += (clamp(dx / dt, -6, 6) - g.turnSpeed) * (1 - expf(-dt * 21));
    g.tiltSpeed += (clamp(-dy / dt, -5, 5) - g.tiltSpeed) * (1 - expf(-dt * 21));
    float throttle = clamp(in.z, -1, 1);
    if (!in.use && !in.stow && fabsf(throttle) < .12f)
        car.brake = false;
    float demand = webPhoto || car.brake ? 0 : throttle;
    float top = demand < 0 ? 3.6f : (in.fast || g.runningFast) ? 9.2f : 6.15f;
    float desired = demand * top;
    float change = desired - car.speed;
    float acc = car.brake ? 5.2f
                : (!demand || car.speed * change < 0)
                    ? 3.75f
                    : clamp(2.59f - 1.62f * car.pitch * (demand < 0 ? -1 : 1) - .095f * fabsf(car.speed),
                            1.27f, 3.29f);
    car.speed += clamp(change, -acc * dt, acc * dt);
    float steering = webPhoto ? 0 : clamp(in.x, -1, 1);
    car.steering += (steering - car.steering) * (1 - expf(-dt * 6.2f));
    float absolute = fabsf(car.speed);
    float yawRate = car.steering * clamp(car.speed * .375f, -1.23f, 1.23f);
    car.bearing += yawRate * dt;
    car.slip += (yawRate * .11f * clamp(absolute / 6.f) - car.slip) * (1 - expf(-dt * 5.8f));
    V old = car.p;
    car.p = car.p + headingAxes(car.bearing - car.slip).z * (car.speed * dt);
    V line = headingAxes(car.bearing).z;
    bool hit = false;
    for (int pass = 0; pass < 2; pass++)
        for (int i : signs) {
            V a = car.p + line * (i * .69f), corrected = a;
            if (constrain(corrected, 1.08f, true)) {
                hit = true;
                car.p = car.p + (corrected - a);
            }
        }
    float travel = (car.p - old).len();
    if (hit) {
        if (absolute > 1.4f) {
            play(COUPLE);
            pulse(.26f, .09f);
        }
        car.speed *= .55f;
    }
    car.odometer += travel;
    car.suspension();
    for (auto &wheel : car.wheel)
        wheel.roll = fmodf(wheel.roll + (car.speed < 0 ? -1 : 1) * travel / wheelRadius, 2 * PI);
    if (travel > .0001f)
        treads(travel);
    if (car.rumble > .14f)
        pulse(lo(.25f, .41f * car.rumble), lo(.14f, .23f * car.rumble));
    ambience(0);
    car.cameraPose();
}
bool localUse(bool tap) {
    if (tap) {
        int site = receiverTarget();
        if (site >= 0) {
            tune(site);
            return true;
        }
    }
    int target = boardTarget();
    if (tap && target) {
        if (target == 2)
            board();
        else
            play(ERROR_BEEP);
        return true;
    }
    return false;
}
} // namespace eva
