#pragma once
#include "game.h"
// The mixer is called by one audio thread. Each buffer gets a single copy of the game state.
struct MixState {
    unsigned events;
    float gain, fan, work, press, pan, charge, echoPan, brownout, brush, bus, pump, radio, buzz, leak,
        machinePan, rfPan, busPan;
#ifdef __wasm__
    // The mixer lives in a separate worklet, with no access to world state.
    float exterior, pressureCycle, effort, drive, travel;
#endif
};
unsigned pending = 0;
void play(Sound s) {
    pending |= 1u << int(s);
}
MixState gather(bool active) {
    bool work = mode == PLAY && g.working;
    float pan = g.aim < 0 ? 0 : (jobs[g.aim].p - eye).unit().dot(right);
    MixState s = {pending,
                  muted || !active ? 0.f
                  : mode == PLAY   ? 1.f
                                   : .58f,
                  (1 - clamp(fabsf(eye.z - 12) / 6)) * (.17f + .83f * g.power[1]),
                  work && (needed(g.aim) == BRUSH || needed(g.aim) == VACUUM) ? 1.f : 0.f,
                  work && g.aim == VALVE ? 1.f : 0.f,
                  pan,
                  work && serviceTool(g.aim) ? 1.f : 0.f,
                  right.dot((V{here() % 2 ? 2.8f : -2.8f, 1, 8.f * here() + .45f} - eye).unit()),
                  sinf(PI * clamp(g.lampDip / 1.24f)),
                  kit.shown == BRUSH ? 1.f : 0.f};
    s.gain *= volume;
    auto falloff = [](V source) {
        V d = source - eye;
        return 1.f / (1 + .23f * d.dot(d));
    };
    V pump = jobs[FITTING].p, rf = jobs[TUNE].p, bus = jobs[TEN].p;
    s.bus = falloff(bus) * (.16f + amps() / 30.f);
    s.pump = falloff(pump) * g.power[1];
    s.leak = falloff(pump) * (!done(FITTING));
    s.radio = falloff(rf) * (done(TUNE) ? .26f : 1.f);
    s.buzz = (.21f + g.power[here()]) * (.27f + .73f * sq(cosf(eye.z * PI / 4 - PI / 2)));
    s.machinePan = (pump - eye).unit().dot(right);
    s.busPan = (bus - eye).unit().dot(right);
    s.rfPan = (rf - eye).unit().dot(right);
    pending = 0;
    return s;
}
const int RATE = 32000;
struct Mixer {
    float times[NSOUNDS], gain, vent, whir, pressure, charge, phase, hiss, noise, rumble, pan;
    unsigned rng, cursor;
    float echo[8400];
#ifdef __wasm__
    float vacuum, breath, effort, lock, collar, motor, tire, strain, rumbleLow;
#endif
    void init() {
        rng = 1234;
        for (float &t : times)
            t = 9;
    }
    float tone(float hz, float t) { return sinf(2 * PI * hz * t); }
    void buffer(int16_t *out, int n, MixState s) {
        for (int i = 0; i < NSOUNDS; i++)
            if (s.events & (1u << i))
                times[i] = 0;
        for (int k = 0; k < n; k++) {
            float t = (cursor % (RATE * 20)) / float(RATE);
            rng ^= rng << 13;
            rng ^= rng >> 17;
            rng ^= rng << 5;
            float f = (int(rng & 65535) - 32768) / 32768.f;
            noise += (f - noise) * .72f;
            hiss += (f - hiss) * .103f;
            rumble += (f - rumble) * .026f;
            float air = noise - hiss;
            gain += (s.gain - gain) * .002f;
            vent += (s.fan - vent) * .001f;
            whir += (s.work - whir) * .00081f;
            pressure += (s.press - pressure) * .0018f;
            pan += (s.pan - pan) * .002f;
            charge += (s.charge - charge) * .001f;
            int ct = sizeof(ambData) - 1;
            auto deck = [&](int i) {
                float a = (signed char)ambData[i % ct] / 127.f;
                return a * fabsf(a);
            };
            float bed = deck(cursor / 2);
            if (cursor % 2)
                bed = (bed + deck(cursor / 2 + 1)) * .5f;
            float dry =
                .27f * bed + .011f * tone(53, t) +
                vent * (.034f * tone(84, t) + .025f * tone(168, t) + .14f * hiss) * (.9f + .1f * tone(3, t));
            dry *= 1 - .44f * s.brownout;
#ifdef __wasm__
            // At the transfer lock the cabin falls away. Outside, all that
            // reaches the mic is suit air and vibration through the boots.
            vacuum += (s.exterior - vacuum) * .00055f;
            lock += (s.pressureCycle - lock) * .0012f;
            if (vacuum > .0001f || lock > .0001f) {
                collar += (f - collar) * .19f;
                rumbleLow += (f - rumbleLow) * .015f;
                effort += (s.effort - effort) * .000013f;
                breath += (.198f + .114f * effort) / RATE;
                breath -= floorf(breath);
                float intake = sq(clamp(1.f - sq((breath - .204f) * 5.08f)));
                float exhale = sq(clamp(1.f - sq((breath - .681f) * 3.55f)));
                float suit = (.012f + .071f * intake) * (collar - rumble) +
                             (.037f + .107f * exhale) * rumble + .004f * tone(123.4f, t);
                dry = dry * (1 - vacuum) + suit * vacuum * (.8f + .3f * effort) +
                      lock * (.092f * air + .32f * hiss + .134f * rumble);
                // Transmission whine through the seat rises with electric
                // wheel speed. Road impulses come from suspension travel.
                motor += (s.drive - motor) * .00038f;
                strain += (s.travel - strain) * .0019f;
                tire += (82.f + 248.f * motor) / RATE;
                tire -= floorf(tire);
                dry += motor * (.012f * tone(1.f,tire) + .007f * tone(4.f,tire) + .122f * rumble) +
                       (.132f * hiss + .59f * rumbleLow) * strain;
            }
#endif
            float e = 0, far = 0;
            for (int i = 0; i < NSOUNDS; i++) {
                float u = times[i];
                if (u > 2.82f)
                    continue;
                times[i] += 1.f / RATE;
                if (i == KEYCAP)
                    e += (air * .15f + tone(742, u) * .08f) * expf(-102 * u) +
                         .11f * hiss * expf(-74 * fabsf(u - .084f));
                if (i == METAL_STEP)
                    e += (.068f * tone(340, u) + .041f * tone(723, u)) * expf(-13 * u);
                if (i == DETENT)
                    e += (.162f * hiss + .102f * tone(234, u)) * expf(-54 * u);
                if (i == SCAN)
                    e += .061f * tone(714 + 2200 * u, u) * expf(-13 * u);
                if (i == RATCHET || i == THREAD)
                    e += (air * .139f + tone(i == THREAD ? 462 : 835, u) * .053f) * expf(-13 * u) *
                         sq(tone(i == THREAD ? 26 : 16, u));
                if (i == PULL || i == COUPLE)
                    e += (.27f * hiss + .093f * tone(139, u)) *
                         expf(-27 * fabsf(u - (i == PULL ? .39f : .245f)));
                if (i == RELAY_CHATTER) {
                    far += .08f * (air + .5f * tone(504, u)) * expf(-36 * fabsf(u - .33f));
                    far += (.066f * hiss + .022f * tone(1180 - 285 * u, u)) * expf(-1.9f * u) * clamp(u * 36);
                }
                if (i == LATCH)
                    e += (.25f * hiss + .097f * tone(230, u)) * expf(-39 * fabsf(u - .037f)) +
                         .096f * air * expf(-52 * fabsf(u - .146f));
                if (i == STEP) {
#ifdef __wasm__
                    if (vacuum > .5f) {
                        e += (.184f * tone(76 - 66*u,u) + .749f*rumble + .159f*hiss) * expf(-15*u)
                           + .231f * hiss * expf(-51 * fabsf(u - .092f));
                    } else
#endif
                    e += (.156f * tone(94 - 75 * u, u) + .489f * hiss + .085f * air) * expf(-21 * u) +
                         .104f * air * expf(-80 * fabsf(u - .077f));
                }
                if (i == TICK)
                    e += .067f * tone(1216, u) * expf(-95 * u);
                if (i == SLIP)
                    e += (.107f * hiss + .026f * air) * expf(-14 * fabsf(u - .189f)) +
                         .073f * air * expf(-65 * fabsf(u - .371f));
                if (i == PULSE) {
                    float spark = .31f + .69f * sq(tone(51 + u * 36, u));
                    e += (.33f * air * spark + .16f * tone(571 - 1010 * u, u) +
                          .26f * tone(106 - 108 * u, u)) *
                         expf(-12 * u);
                    e += .14f * hiss * expf(-53 * fabsf(u - .177f));
                }
                if (i == RESTORE && u > .156f) {
                    float v = u - .156f;
                    e += (.12f * tone(747 + 235 * clamp(v * 12), v) + .044f * tone(1947, v)) * expf(-7 * v) *
                         clamp(v * 115);
                }
                if (i == SWITCH)
                    e += (.34f * air + .228f * tone(281, u)) * expf(-100 * u) +
                         (.41f * hiss + .13f * tone(157, u)) * expf(-58 * fabsf(u - .061f));
                if (i == CLICK)
                    e += .083f * tone(935, u) * expf(-19 * u) + .12f * hiss * expf(-37 * u);
                if (i == ERROR_BEEP)
                    e += .116f * tone(214, u) * expf(-11 * u);
                if (i == POWER || i == FINISH)
                    e += (.154f * rumble + .076f * tone(i == POWER ? 73.f : 131.f, u)) * (1 - expf(-6 * u)) *
                         expf(-1.6f * u);
                if (i == FINISH)
                    e += .08f * tone(784, u) * expf(-1.9f * u) + .043f * tone(1570, u) * expf(-3.f * u);
                if (i == SLIDE) {
                    float k = clamp((u - .12f) * 3) * clamp((1.68f - u) * 2);
                    e += .29f * (air * .48f + hiss) * expf(-2.3f * u) +
                         (.53f * hiss + .169f * tone(81, u)) * expf(-14 * fabsf(u - 1.68f));
                    e += k * (.24f * rumble + .042f * tone(205, u) + .033f * tone(110, u));
                }
            }
            phase += (190 + (310 - 215 * s.brush) * whir + 159 * charge) / RATE;
            phase -= floorf(phase);
            float tool = whir * (.22f * hiss + .065f * air + .046f * sinf(2 * PI * phase)) +
                         pressure * (.12f * air + .12f * hiss) +
                         charge * (.043f * sinf(2 * PI * phase) + .12f * rumble);
            int p = cursor % 8400;
            float left = echo[(p + 6881) % 8400], rightTap = echo[(p + 6042) % 8400];
            echo[p] = .25f * (e + tool + far) + .23f * (left + rightTap);
#ifdef __wasm__
            echo[p] *= 1 - .966f * vacuum;
#endif
            float l = dry + e + far * (1 - s.echoPan * .89f) + (1 - pan * .49f) * tool + left,
                  r = dry * .96f + e + far * (1 + s.echoPan * .89f) + (1 + pan * .49f) * tool + rightTap;
            float hum = s.bus * (.056f * tone(100, t) + .015f * tone(300, t));
            float motor = s.pump * (.05f * tone(67, t) + .12f * rumble) * (.83f + .17f * tone(4, t)) +
                          .066f * air * s.leak;
            float rf = s.radio * (.063f * air + .025f * tone(829, t) * sq(tone(2, t)));
            float lamp = s.buzz * (.007f * tone(120, t) + .003f * tone(492, t));
            float stereo = .79f * (hum * s.busPan + motor * s.machinePan + rf * s.rfPan);
            l += hum + motor + rf + lamp - stereo;
            r += hum + motor + rf + lamp + stereo;
            *out++ = (int16_t)(clamp(l * gain, -1, 1) * 31500);
            *out++ = (int16_t)(clamp(r * gain, -1, 1) * 31500);
            cursor++;
        }
    }
};
