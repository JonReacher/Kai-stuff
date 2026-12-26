#pragma once
#include "game.h"
// The mixer is called by one audio thread. Each buffer gets a single copy of the game state.
struct MixState {
    unsigned events;
    float gain, fan, work, press, pan, charge, echoPan, brownout, brush;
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
                  work && g.aim <= FILTER3 ? 1.f : 0.f,
                  work && g.aim == VALVE ? 1.f : 0.f,
                  pan,
                  work && g.aim > VALVE ? 1.f : 0.f,
                  right.dot((V{here() % 2 ? 2.8f : -2.8f, 1, 8.f * here() + .45f} - eye).unit()),
                  sinf(PI * clamp(g.lampDip / 1.24f)),
                  kit.shown == BRUSH ? 1.f : 0.f};
    pending = 0;
    return s;
}
const int RATE = 32000;
struct Mixer {
    float times[NSOUNDS], gain, vent, whir, pressure, charge, phase, hiss, noise, rumble, pan;
    unsigned rng, cursor;
    float echo[8400];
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
            float e = 0, far = 0;
            for (int i = 0; i < NSOUNDS; i++) {
                float u = times[i];
                if (u > 2.82f)
                    continue;
                times[i] += 1.f / RATE;
                if (i == KNOCK) {
                    far += (.119f * tone(115, u) + .071f * tone(239, u) + .22f * rumble) * expf(-6.8f * u) *
                           clamp(u * 90);
                    far += .039f * tone(353, u) * expf(-4.5f * u) * clamp(u * 55);
                }
                if (i == RELAY_CHATTER) {
                    far += .08f * (air + .5f * tone(504, u)) * expf(-36 * fabsf(u - .33f));
                    far += (.066f * hiss + .022f * tone(1180 - 285 * u, u)) * expf(-1.9f * u) * clamp(u * 36);
                }
                if (i == LATCH)
                    e += (.25f * hiss + .097f * tone(230, u)) * expf(-39 * fabsf(u - .037f)) +
                         .096f * air * expf(-52 * fabsf(u - .146f));
                if (i == STEP)
                    e += (.156f * tone(94 - 75 * u, u) + .489f * hiss + .085f * air) * expf(-21 * u) +
                         .104f * air * expf(-80 * fabsf(u - .077f));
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
            float l = dry + e + far * (1 - s.echoPan * .89f) + (1 - pan * .49f) * tool + left,
                  r = dry * .96f + e + far * (1 + s.echoPan * .89f) + (1 + pan * .49f) * tool + rightTap;
            *out++ = (int16_t)(clamp(l * gain, -1, 1) * 31500);
            *out++ = (int16_t)(clamp(r * gain, -1, 1) * 31500);
            cursor++;
        }
    }
};
