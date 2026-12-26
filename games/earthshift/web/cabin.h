#pragma once
// Particles stay in cabin space. Lights catch stray dust crossing a window,
// and the air leaking around P2 leaves a little trail of condensation.
// The depth buffer clips both to real fittings. One small additive batch,
// no intermediate texture or transparency sort.
namespace cabin {
U haze;
constexpr const char *particleFS = R"GLSL(#version 300 es
varying vec3 C,T;
void main() {
    vec2 q = T.xy*2.-1.;
    float a = max(0.,1.-dot(q,q));
    gl_FragColor = vec4(C,a*a);
}
)GLSL";

void puff(V p, float diameter, V color) {
    plane(p, right * diameter, up * diameter, color);
}

void motes(int room) {
    // A private sequence keeps this pass independent of the geometry
    // builders and makes the same flecks reappear on returning to a bay.
    unsigned state = 34521 + room;
    auto random = [&] {
        state = state * 1664525u + 1013904223u;
        return (state >> 8) * (1.f / 16777216.f);
    };
    int number = quality == 2 ? 186 : 104;
    float fan = g.power[1];
    float pixel = 2.f / (rh * focal);
    for (int i = 0; i < number; ++i) {
        float phase = random() * 6.2832f;
        float drift = .14f + random() * .187f;
        float x = -1.8f + 4.2f * random() + .25f * sinf(phase + clockS * drift);
        float y = .4f + 2.24f * random() + .21f * cosf(phase - clockS * .236f);
        float z = 1.1f + 5.8f * random() + (.15f + .13f * fan) * cosf(clockS * .35f + phase);
        float light = random();
        V p{x, y, z + 8 * room};
        V d = p - eye;
        float depth = d.dot(forward);
        if (depth < .48f || fabsf(right.dot(d)) * focal > depth * aspect || fabsf(up.dot(d)) * focal > depth)
            continue;
        float beam = room == 3 ? sq(y - 1.7f) + .17f * sq(z - 6.4f)
                               : sq(y - .49f - .409f * x) + sq(z - 4.2f + .38f * x);
        float nd = depth / d.len();
        float spot = torch ? smooth((nd - .934f) * 18.f) : 0;
        float exposure = (.06f + (room == 1 ? .041f : .64f) / (1 + beam * 3.6f) + spot * .72f) * light *
                         (.71f + .29f * sinf(clockS * drift + phase));
        if (exposure < .042f)
            continue;
        float diameter = hi(.009f, pixel * depth * 2.25f);
        puff(p, diameter, porcelain * (exposure * .009f / diameter));
    }
}

void vapor() {
    if (done(FITTING))
        return;
    V start = jobs[FITTING].p + V{.07f, .064f, -.09f};
    if ((start - eye).dot(forward) < -.3f)
        return;
    float pressure = 1.f - smooth(g.pct[FITTING]);
    float reach = .15f + .54f * pressure;
    for (int k = 0; k < 23; k++) {
        float t = fmodf(clockS * 1.49f + k * .618034f, 1.f);
        float swirl = .083f * t * t;
        V p = start + V{-.74f, .14f, -.63f} * (reach * (2 * t - t * t));
        p.y += .179f * t * t + swirl * sinf(k * 13.1f + clockS * 3.7f);
        p.z += swirl * cosf(k * 7.f - clockS * 4.11f);
        float fade = pressure * sq(1 - t) * (.175f + .051f * sinf(clockS * 7.f + k));
        puff(p, .039f + .31f * t, rgb(0xb1d7ea) * fade);
    }
}

void air(int room) {
    if (quality && !reduced)
        motes(room);
    if (room == 1)
        vapor();
    if (!count)
        return;
    if (!haze)
        haze = program(worldVS, particleFS);
    glEnable(BLEND);
    glBlendFunc(770, 1);
    glDepthMask(0);
    use(haze);
    viewUniforms();
    flush();
    glDepthMask(1);
    glDisable(BLEND);
    use(quality ? worldP : ecoP);
}
} // namespace cabin
