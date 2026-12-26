#pragma once
#include "grid.h"
enum Fx {
    THUD,
    CRACK,
    ROCK,
    BRICKFX,
    SHATTER,
    CLANG,
    CHALK,
    RATTLE,
    EARTH,
    BOOM,
    FALL,
    SAW,
    DRILL,
    CUTTER,
    HISS,
    STEP,
    CLICK,
    ENGINE,
    WIND,
    FLAME,
    NFX
};
struct Audio {
    bool active = false;
    float master = .7f, effects = .8f, ambient = .6f;
    Sound bank[NFX]{}, voices[NFX][5]{};
    int cursor[NFX]{};
    V ear{}, side{1, 0, 0};
    bool inside = false;
    void start() {
        InitAudioDevice();
        active = IsAudioDeviceReady();
        if (!active)
            return;
        const float pitch[] = {79, 155, 91,  134, 1544, 427, 301, 284, 73, 49,
                               56, 115, 370, 690, 910,  96,  670, 38,  50, 120};
        for (int f = 0; f < NFX; f++) {
            float duration = f == WIND                   ? 4.f
                             : f == ENGINE || f == FLAME ? 1.f
                             : f == FALL || f == BOOM    ? 1.75f
                             : f == STEP                 ? .15f
                             : f == SHATTER              ? .86f
                             : f >= SAW                  ? .22f
                                                         : .44f;
            vector<short> samples(int(22050 * duration));
            float low = 0, sub = 0, env = 0, k = 1;
            for (int i = 0; i < int(samples.size()); i++) {
                float t = i / 22050.f, u = t / duration, noise = rnd(-1, 1), ph = 2 * PI * t * pitch[f];
                low += (noise - low) * .21f;
                sub += (low - sub) * .08f;
                float burst = expf(-u * 6),
                      a = low * burst * 1.4f + sinf(ph * (1 - .25f * u)) * .5f * expf(-u * 13);
                if (rnd() < .0017f) {
                    env = 1;
                    k = rnd(.6f, 1.7f);
                }
                env *= .989f;
                if (f == CRACK)
                    a += noise * (env + .2f) * burst;
                if (f == ROCK || f == BRICKFX || f == EARTH)
                    a += low * (.3f + env * 1.8f) * (1 - u);
                if (f == SHATTER)
                    a = (noise * .42f + sinf(ph * k) * .4f + sinf(ph * k * 1.6f) * .3f) * (burst + .94f * env) *
                        (1 - u);
                if (f == CLANG || f == CLICK)
                    a += .34f * (sinf(ph) + sinf(ph * 2.37f)) * expf(-u * 3);
                if (f == RATTLE || f == CHALK)
                    a += noise * burst * .5f;
                if (f == FALL || f == BOOM)
                    a = (3.5f * sub + low * (.6f + env) + .5f * sinf(ph * (1 - .26f * u)) * burst) *
                            expf(-u * 2) +
                        noise * expf(-u * 60);
                if (f == SAW || f == DRILL || f == CUTTER)
                    a = .37f * sinf(ph + sinf(ph * 3) * .8f) + noise * (f == DRILL ? .1f : .47f) +
                        .15f * sinf(ph * 4);
                if (f == HISS)
                    a = noise * .45f;
                if (f == ENGINE)
                    a = .29f * sinf(ph) + .24f * sinf(ph * 2) + .22f * sinf(ph * 4 + low) + low * .3f;
                if (f == WIND)
                    a = sub * 1.8f * (.45f + .25f * sinf(PI * t)) + low * .18f;
                if (f == FLAME)
                    a = sub * 1.6f + noise * env * .42f;
                samples[i] = short(std::clamp(a, -1.f, 1.f) * 27000 * sat((1 - u) * 35) * sat(t * 900));
            }
            Wave wave{(unsigned)samples.size(), 22050, 16, 1, samples.data()};
            bank[f] = LoadSoundFromWave(wave);
            for (auto &s : voices[f])
                s = LoadSoundAlias(bank[f]);
        }
    }
    void play(int f, V at, float gain = 1, float rate = 1) {
        if (!active)
            return;
        V d = at - ear;
        float vol = gain * master * effects / (1 + len(d) * .032f);
        if (vol < .009f)
            return;
        auto s = voices[f][cursor[f]++ % 5];
        SetSoundPan(s, .5f - .42f * dot(norm(d), side));
        SetSoundVolume(s, vol);
        SetSoundPitch(s, rate * rnd(.88f, 1.13f));
        PlaySound(s);
        if (inside && f <= FALL) {
            auto echo = voices[f][cursor[f]++ % 5];
            SetSoundVolume(echo, vol * .25f);
            SetSoundPitch(echo, .68);
            PlaySound(echo);
        }
    }
    void loop(int f, float vol, float rate = 1) {
        if (!active)
            return;
        auto s = bank[f];
        SetSoundVolume(s, vol * master * (f == ENGINE ? effects : ambient));
        SetSoundPitch(s, rate);
        if (vol <= 0) {
            if (IsSoundPlaying(s))
                StopSound(s);
        } else if (!IsSoundPlaying(s))
            PlaySound(s);
    }
    void stop() {
        if (active) {
            for (int f = 0; f < NFX; f++) {
                for (auto s : voices[f])
                    UnloadSoundAlias(s);
                UnloadSound(bank[f]);
            }
            CloseAudioDevice();
            active = false;
        }
    }
} audio;
struct Bit {
    V p, v;
    float size, life, initial;
    Color c;
    int style;
};
struct Effects {
    vector<Bit> bits;
    float shake = 0;
    int budget = 650;
    void emit(V p, V v, float size, float life, Color c, int style = 0) {
        if (int(bits.size()) < budget)
            bits.push_back({p, v, size, life, life, c, style});
    }
    void burst(V p, Byte m, int count) {
        for (int i = 0; i < count; i++) {
            V v = jitter(rnd(6, 20)) + up * 5;
            emit(p, v, rnd(.13f, .55f), rnd(.5f, 2.f), tint(color(m), rnd(.7, 1.2)));
            if (i % 3 == 0)
                emit(p, v * .32f, rnd(.5, 1.2), rnd(.5, 1.4), m == Wood ? rgb(0xecc08d) : rgb(0xc1b69f), 1);
            if (type(m) == METAL)
                emit(p, v * 1.5, .15, .42, ORANGE, 2);
        }
    }
    void step(Grid &g, float dt, float gravity) {
        shake = max(0.f, shake - dt * 2.8f);
        for (int i = int(bits.size()) - 1; i >= 0; i--) {
            auto &b = bits[i];
            b.life -= dt;
            if (b.life < 0) {
                b = bits.back();
                bits.pop_back();
                continue;
            }
            b.v.y += (b.style == 1 ? 3.f : -gravity) * dt;
            if (b.style == 1) {
                b.v *= 1 - dt;
                b.size += dt * 1.65f;
            }
            b.p += b.v * dt;
            if (b.style != 1 && g.at(b.p)) {
                b.p -= b.v * dt;
                b.v = {b.v.x * .5f, abs(b.v.y) * .32f, b.v.z * .5f};
            }
        }
    }
};
