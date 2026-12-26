#pragma once
// A visor may identify a component outside arm's reach. Only the simulation's
// actual ray tests above may grant contact or a successful ARC pulse.
constexpr int ARC_TARGET = 32;
V marker(int task) {
    if (task == 46)
        return eva::welcome + Y * 1.29f;
    if (task >= 43)
        return eva::destinationPoint(task - 43);
    if (task == 42)
        return eva::car.p + Y * .96f;
    if (task >= 36)
        return survey::center(task - 36);
    if (task == 35)
        return eva::craft() + Y * 3;
    if (task >= ARC_TARGET)
        return devices[task - ARC_TARGET].center;
    if (task >= DUST1 && task <= DUST3)
        return jobs[task].p;
    if (task >= FILTER1 && task <= FILTER3)
        return jobs[task].p + X * .176f;
    if (consoleKey(task))
        return jobs[task].p;
    return fixture(task);
}
int sight() {
    if (kit.open || photo || eva::operating())
        return -1;
    if (arc.target >= 0 && !arc.fixed[arc.target])
        return ARC_TARGET + arc.target;
    if (g.aim >= 0) {
        if (consoleKey(g.aim) && !arc.fixed[here()] && g.screenAim)
            return ARC_TARGET + here();
        return g.aim;
    }
    int room = here();
    if (!eva::outside && room < 3 && !arc.fixed[room] && forward.z > .035f) {
        const Device &device = devices[room];
        float h = (device.center.z - eye.z) / forward.z;
        V d = eye + forward * h - device.center;
        if (h > 0 && fabsf(d.x) < device.halfW && fabsf(d.y) < device.halfH)
            return ARC_TARGET + room;
    }
    float score = 1;
    int best = -1;
    for (int i = 0; i < NTASK; ++i) {
        if (!localTask(i) || (done(i) && !(breaker(i) && enabled(i))) ||
            (!enabled(i) && !hatch(i) && i != GARDEN && i != RADIO && i != TUNE && i != CASSETTE &&
             i != START && i != EGRESS && i != GROUND && i != BEACON))
            continue;
        V d = marker(i) - eye;
        float h = d.dot(forward);
        if (h < 0 || h > 7 || (i >= SIX && d.dot(surfaceNormal(i)) > -.05f))
            continue;
        float closeness = (d - forward * h).len() / (jobs[i].radius + h * .039f);
        if (closeness < score) {
            best = i;
            score = closeness;
        }
    }
    return best;
}

EXPOSE(project) float *project(int task) {
    static float point[4];
    if (task < 0 || (task >= NTASK && task < ARC_TARGET) || task > 46)
        return nullptr;
    V d = marker(task) - eye;
    float z = d.dot(forward);
    point[0] = d.dot(right) * focal / aspect;
    point[1] = -d.dot(up) * focal;
    point[2] = z;
    point[3] = d.len();
    return point;
}

// Compact, read-only snapshot for the DOM. Keep this in lockstep with
// telemetry() in engine.js. Task progress and tool order follow the header.
EXPOSE(status) float *status() {
    static float values[118];
    int target = sight();
    int hint = target < 0 ? EMPTY : target >= ARC_TARGET ? ARC : needed(target);
    V motors = rumble();
    float meta[] = {float(here()),
                    float(stage()),
                    float(g.choice),
                    float(g.aim),
                    float(target),
                    float(hint),
                    float(arc.target),
                    float(amps()),
                    valveSetting(),
                    float(g.channel),
                    float(kit.chosen),
                    float(kit.open),
                    kit.lift,
                    float(kit.cursor),
                    float(kit.carry),
                    float(g.runningTask),
                    float(g.working),
                    float(g.valveHeld),
                    float(g.leverHeld),
                    float(g.hadUse),
                    float(torch),
                    g.focus,
                    float(g.crouching),
                    g.shift,
                    float(g.nextKey),
                    float(g.screenAim),
                    g.tool,
                    motors.x,
                    motors.y,
                    g.pos.x,
                    eye.y,
                    g.pos.z,
                    g.yaw,
                    g.pitch,
                    g.noticeT,
                    float(target >= 0 && (target >= ARC_TARGET || enabled(target))),
                    float(arc.ack),
                    float(kit.shown),
                    float(body.engaged),
                    float(done(START))};
    static_assert(sizeof(meta) == 40 * sizeof(float));
    memcpy(values, meta, sizeof(meta));
    for (int i = 0; i < NTASK; ++i)
        values[40 + i] = g.pct[i];
    for (int i = 0; i < slots; ++i)
        values[72 + i] = float(kit.cell[i]);
    for (int i = 0; i < 3; ++i) {
        values[78 + i] = arc.fixed[i];
        values[81 + i] = g.page[i];
        values[84 + i] = g.door[i];
        values[87 + i] = g.keyTime[i];
    }
    values[90] = eva::outside;
    values[91] = eva::cycle;
    values[92] = eva::flight;
    values[93] = eva::boundary;
    values[94] = eva::leaving;
    values[95] = eva::shutter;
    values[96] = float(survey::target());
    values[97] = float(survey::record);
    const auto &car = eva::car;
    values[98] = eva::boardTarget();
    values[99] = car.riding;
    values[100] = car.speed;
    values[101] = car.odometer;
    values[102] = car.p.x;
    values[103] = car.p.z;
    values[104] = car.bearing;
    values[105] = car.started;
    values[106] = eva::destination;
    values[107] = eva::contacts;
    values[108] = eva::receiverTarget();
    values[109] = eva::active;
    values[110] = eva::alignment;
    V blip = eva::active < 0 ? V{}
                             : eva::receivers[eva::active].mark(eva::active) -
                                   eva::receivers[eva::active].target(eva::active);
    values[111] = blip.x;
    values[112] = blip.y;
    values[113] = eva::replay;
    values[114] = eva::replaySite;
    values[115] = car.brake;
    values[116] = eva::rangeOpen();
    values[117] = eva::ease;
    return values;
}
