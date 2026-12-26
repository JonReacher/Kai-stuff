#pragma once
// The transfer lock opens after either of the two original commissions.
// Task EGRESS doubles as the checkpoint location bit. INGRESS is a momentary
// actuator, so a checkpoint can never strand the player in the transfer.
namespace eva {
constexpr V padCenter{6.f, 0, -34.f};
constexpr V welcome{6.f, 0, -29.35f};
constexpr V parking{8.3f, 0, -5.76f};
// Three hilltop survey sites from before the pressure hull was erected.
constexpr V sites[] = {{102, 3.4f, -57}, {-7, 6.7f, -133}, {-103, 4.16f, -28}};
constexpr float touchdown = 34.f;
constexpr int trackSize = 128;

struct Print {
    V center, across;
    int foot;
};
Print track[trackSize];
int prints, cursor;
bool leaving;
float boundary;
float grade(float x, float z);

// The low approach is aligned with the guide lights, followed by a vertical
// descent and a short strut compression. No cut to a different scene.
V craft() {
    float glide = 1 - smooth(flight / 26.f);
    float drop = 1 - smooth((flight - 2.f) / (touchdown - 2.f));
    float settle = clamp((flight - touchdown) * 1.1f);
    return padCenter + V{-65 * glide * glide, drop * 18.f + 29 * glide * glide - .053f * sinf(PI * settle),
                         -87.f * glide};
}
void resetWheels();
void reset() {
    resetWheels();
    outside = leaving = false;
    cycle = shutter = flight = boundary = 0;
    cursor = prints = 0;
}
void transfer(bool toSurface) {
    outside = toSurface;
    g.pct[EGRESS] = outside;
    cancelWork();
    g.service = g.aim = -1;
    g.pos = outside ? V{0, 1.61f, -2.2f} : V{0, 1.61f, 1.28f};
    g.yaw = outside ? PI - .13f : 0;
    g.pitch = outside ? 0 : -.12f;
    g.vel = {};
    g.move = g.step = g.lateral = g.turnSpeed = g.tiltSpeed = 0;
    g.crouching = false;
    g.low = g.focus = g.roll = g.contact = g.noticeT = 0;
    body.total = 0;
    for (float &v : body.reach)
        v = 0;
    kit.chosen = kit.shown = EMPTY;
    g.tool = 0;
    arc.target = arc.hit = -1;
    arc.ack = arc.flash = 0;
    camera(g.pos, g.yaw, g.pitch);
    validHistory = false;
}
void resume(float elapsed) {
    shutter = done(FUSE) ? 1 : 0;
    flight = done(BEACON) ? clamp(elapsed, 0, 55) : 0;
    if (done(EGRESS))
        transfer(true);
}
void beginCycle() {
    leaving = !outside;
    cycle = .001f;
    play(LATCH);
    play(COUPLE);
    pulse(.31, .16);
}
void advanceFlight(float seconds) {
    float prev = flight;
    flight = lo(55.f, flight + seconds);
    if (prev < touchdown && flight >= touchdown && outside) {
        pulse(.43, .11);
        play(COUPLE);
    }
}
void tick() {
    boundary = hi(0, boundary - dt);
    if (cycle > 0) {
        float prev = cycle;
        cycle += dt / 2.9f;
        if (prev < .19f && cycle >= .19f)
            play(SLIDE);
        if (prev < .5f && cycle >= .5f)
            transfer(leaving);
        if (prev < .8f && cycle >= .8f) {
            play(LATCH);
            pulse(.38, .21);
        }
        if (cycle >= 1)
            cycle = 0;
        in = {};
    }
    if (done(FUSE) && (g.service != FUSE || g.contact < .28f) && shutter < 1) {
        if (shutter == 0)
            play(SLIDE);
        shutter = lo(1, shutter + dt * 1.69f);
    }
    if (g.pct[BEACON] > 0 && !done(BEACON)) {
        g.pct[BEACON] = lo(1, g.pct[BEACON] + dt / jobs[BEACON].seconds);
        if (done(BEACON)) {
            complete(BEACON);
            play(RESTORE);
            pulse(.49, .27);
        }
    }
    if (done(BEACON))
        advanceFlight(dt);
}
struct Rock {
    float x, z, r;
};
constexpr Rock boulders[] = {
    {-6, -7, .96},    {-12, -15, 1.3},   {-10.6, -14, .68},  {-21, -25, 1.8},  {-17, -42, 1.3},
    {17.2, -19, .97}, {23, -20, 1.7},    {25.1, -19.2, .85}, {14.6, -5, .83},  {10, 5, 1.1},
    {-7, 6, .87},     {-19, 7, .69},     {24, -42, 1.64},    {-2, -50, .87},   {-30, -5, 1.1},
    {37, -12, 1.24},  {41, -10, .91},    {36, -38, 1.54},    {34, -40, .94},   {62, -4, 1.62},
    {73, -55, .86},   {84, -57, 1.24},   {93, -39, 2.7},     {96, -43, 1.58},  {113, -68, 2.44},
    {119, -78, 2.82}, {118, -82, 1.63},  {112, -96, .84},    {46, -65, 1.47},  {49, -62, .93},
    {28, -95, 2.28},  {17, -110, 1.14},  {9, -122, 2.41},    {6, -124, 1.31},  {21, -136, 1.6},
    {-10, -77, 1.53}, {-14, -79, .82},   {-22, -109, 1.07},  {-33, -93, 1.8},  {-51, -93, 2.65},
    {-53, -95, 1.09}, {-65, -84, 1.54},  {-86, -73, 2.62},   {-81, -70, 1.4},  {-99, -82, 2.18},
    {-74, -36, 1.43}, {-122, -17, 2.42}, {-122, -13, 1.81},  {-101, -5, 1.24}, {-98, -8, 1.66},
    {-62, -22, 1.25}, {-71, 5, 1.47},    {-48, -1, 1.86},    {-31, -35, 1.45}, {-38, -29, .79},
    {-69, 48, 1.47},  {-31, 33, 1.57},   {-21, 48, .96},     {-18, 56, 1.74},  {21, 37, 1.16},
    {43, 22, 1.62},   {76, 21, 1.91},    {106, 15, 2.34},    {108, 4, 1.37},   {61, 65, 2.38}};
V lampPoint(int id) {
    int side = id & 1 ? 1 : -1;
    int k = id / 2;
    if (k < 6)
        return {side * 1.56f + .43f * k, 0, -3.3f - 2.7f * k};
    return {6.f + side * 6.45f, 0, -19.f - 4.1f * (k - 6)};
}
constexpr int lamps = 26;
bool rangeOpen() {
    return flight >= touchdown + 1;
}
bool parkedObstacle(V &p);
// Use the same world-space obstacles for EVA boots and the two axle
// centers. Keep the approaches to the hatch and beacon out of the hull.
bool constrain(V &p, float radius, bool rover = false) {
    V start = p;
    auto avoid = [&](float x, float z, float size) {
        V d{p.x - x, 0, p.z - z};
        float distance = d.dot(d), clearance = size + radius;
        if (distance < sq(clearance)) {
            if (distance < 1e-9f)
                p.x += clearance;
            else
                p = p + d * (clearance / sqrtf(distance) - 1);
        }
    };
    auto rect = [&](float x, float z, float w, float h) {
        float dx = p.x - x, dz = p.z - z;
        if (fabsf(dx) < w + radius && fabsf(dz) < h + radius) {
            if (w - fabsf(dx) < h - fabsf(dz))
                p.x = x + (dx < 0 ? -1 : 1) * (w + radius);
            else
                p.z = z + (dz < 0 ? -1 : 1) * (h + radius);
        }
    };
    rect(0, 15.8f, 4.13f, 16.38f);
    rect(2, -13.13f, 1.08f, .35f);
    for (auto &b : boulders)
        avoid(b.x, b.z, b.r);
    for (int i = 0; i < lamps; ++i) {
        V q = lampPoint(i);
        avoid(q.x, q.z, .08f);
    }
    // Arrays, radio dish, feed conduit and independent northern array.
    avoid(-13.986f, 17.355f, 2.31f);
    avoid(-28.697f, 13.957f, 1.31f);
    for (int i = 0; i < 3; i++)
        avoid(9.433f + 6.87f * i, 14.255f + 2.40f * i, 1.18f);
    if (rover) {
        rect(6.51f, 14.3f, 2.9f, .26f);
        for (int i = 0; i < 12; i++) {
            avoid(9.433f + 1.18f * i, 14.255f + .41f * i, .426f);
            avoid(-28.7f + 1.21f * i, 13.95f + .28f * i, .26f);
        }
    }
    if (!rangeOpen())
        avoid(padCenter.x, padCenter.z, 5.71f);
    else {
        avoid(padCenter.x, padCenter.z, 2.64f);
        // The ladder and the narrow runout stay clear during egress.
        rect(padCenter.x, padCenter.z + 3.5f, .57f, 1.08f);
        avoid(welcome.x, welcome.z, .466f);
        for (int i : signs)
            for (int j : signs)
                avoid(padCenter.x + 3.12f * i, padCenter.z + 3.12f * j, .53f);
    }
    for (auto post : sites) {
        avoid(post.x, post.z, .72f);
        avoid(post.x - 2.53f, post.z - .83f, .43f);
        avoid(post.x + 2.94f, post.z - 1.76f, .58f);
    }
    const float limit = rangeOpen() ? 133 : 36;
    const float north = rangeOpen() ? 87 : 10;
    const float south = rangeOpen() ? -149 : -56;
    if (fabsf(p.x) > limit || p.z > north || p.z < south)
        boundary = 2.4f;
    p.x = clamp(p.x, -limit, limit);
    p.z = clamp(p.z, south, north);
    return start.x != p.x || start.z != p.z;
}
void walk(V step) {
    V p = g.pos + step;
    constrain(p, .26f);
    if (parkedObstacle(p))
        constrain(p, .26f);
    p.y = 1.61f + grade(p.x, p.z);
    g.pos = p;
}
void footprint(V across) {
    int foot = cursor % 2 ? 1 : -1;
    V center = g.pos + across * (.138f * foot);
    center.y = grade(center.x, center.z) + .012f;
    track[cursor] = {center, across, foot};
    cursor = (cursor + 1) % trackSize;
    if (prints < trackSize)
        ++prints;
}
} // namespace eva
