#pragma once
#include "sites.h"
enum Goal { COLLECT, DEMOLISH, MOVE, SAFE, SPRINT, SCORE, MINIMUM, SLALOM };
struct Job {
    const char *name, *brief;
    int map;
    Goal goal;
    int seconds;
};
const Job campaign[] = {
    {"Clock out", "Recover both radios and return to the road.", 0, COLLECT, 0},
    {"Four corners", "Drop the orange lookout by cutting its supports.", 3, DEMOLISH, 0},
    {"Blue freight", "Move the blue freight case into the yellow zone.", 4, MOVE, 0},
    {"Good neighbors", "Drop the lookout. Spare the teal warehouse.", 0, SAFE, 115},
    {"Last orders", "Take three radios and exit. First one starts the clock.", 2, SPRINT, 85}};
const Job challenges[] = {
    {"Break quota", "Remove as many voxels as possible in 60 seconds.", 0, SCORE, 60},
    {"Light touch", "Drop the lookout in as few tool actions as possible.", 3, MINIMUM, 0},
    {"Night shift", "Recover three radios and exit before time runs out.", 1, SPRINT, 75},
    {"Heavy lift", "Move the blue case to the yellow zone.", 4, MOVE, 120},
    {"Clean cut", "Drop the lookout. Spare the teal warehouse.", 0, SAFE, 90},
    {"Freight lane", "Drive through all four road markers in any order.", 0, SLALOM, 95}};
constexpr int CAMPAIGNS = sizeof(campaign) / sizeof(Job), CHALLENGES = sizeof(challenges) / sizeof(Job);
struct Profile {
    int unlocked = 1, last = -1, mission = 0;
    int records[CHALLENGES]{};
} profile;
struct Marker {
    V p;
    bool done = false;
};
struct Game : Site {
    vector<Marker> targets;
    V exit{130, 8, 207};
    float elapsed = 0;
    int protectedStart = 0, original = 0, remaining = 0, score = 0;
    float nextCheck = 0;
    bool started = true, newBest = false;
    int result = 0;
    const Job &job() const { return state.mode == 1 ? campaign[state.job] : challenges[state.job]; }
    int count(bool protectedArea) {
        int n = 0;
        for (int x = protectedArea ? 30 : 40; x < (protectedArea ? 106 : 71); x++)
            for (int y = protectedArea ? 8 : 28; y < (protectedArea ? 36 : 48); y++)
                for (int z = protectedArea ? 100 : 176; z < (protectedArea ? 162 : 203); z++)
                    n += !!grid.at(I{x, y, z});
        return n;
    }
    void begin(int mode, int index, bool graphics = true) {
        state.mode = mode;
        state.job = mode ? index : 0;
        state.infinite = !mode;
        resetMap(mode ? job().map : index, graphics);
        if (!mode)
            return;
        state.ammo = state.mode == 1 ? 5 : 10;
        switch (job().goal) {
        case COLLECT:
            targets = {{{86, 11, 135}}, {{189, 11, 144}}};
            break;
        case SPRINT:
            started = false;
            targets = state.map == 2 ? vector<Marker>{{{54, 11, 137}}, {{190, 11, 137}}, {{52, 11, 50}}}
                                     : vector<Marker>{{{56, 11, 139}}, {{184, 11, 140}}, {{43, 11, 52}}};
            if (state.map == 1)
                state.hour = 23;
            break;
        case MOVE:
            prop({71, 8, 174}, CARGO);
            exit = {71, 8, 142};
            state.ammo = 2;
            break;
        case SLALOM:
            targets = {{{130, 10, 37}}, {{130, 10, 222}}, {{26, 10, 87}}, {{218, 10, 87}}};
            break;
        case SCORE:
            state.infinite = true;
            break;
        default:
            protectedStart = count(true);
            remaining = original = count(false);
        }
    }
    V here() const { return drive ? drive->body->pos() : pl.eye(); }
    bool complete() const {
        for (auto &p : targets)
            if (!p.done)
                return false;
        return true;
    }
    Body *cargo() {
        for (auto &b : loose)
            if (b->kind == CARGO)
                return b.get();
        return nullptr;
    }
    bool collect() {
        if (!state.mode || drive || job().goal == SLALOM)
            return false;
        for (auto &p : targets)
            if (!p.done && len(p.p - here()) < 9 &&
                !grid.ray(here(), norm(p.p - here()), len(p.p - here())).ok) {
                p.done = true;
                started = true;
                audio.play(CLICK, p.p);
                say(complete() ? "All radios recovered  /  Return to exit" : "Radio secured");
                return true;
            }
        return false;
    }
    float left() const { return job().seconds - elapsed; }
    void updateJob(float dt) {
        if (!state.mode || result)
            return;
        if (started)
            elapsed += dt;
        Goal g = job().goal;
        bool win = false, fail = false;
        if (g == COLLECT || g == SPRINT)
            win = complete() && len(here() - exit) < 12;
        if (g == MOVE) {
            auto *b = cargo();
            fail = !b;
            win = b && len(b->pos() - exit) < 11;
        }
        if (g == SLALOM) {
            for (auto &p : targets)
                if (drive && !p.done && len(here() - p.p) < 12) {
                    p.done = true;
                    audio.play(CLICK, p.p);
                }
            win = complete();
        }
        if (g == DEMOLISH || g == SAFE || g == MINIMUM) {
            nextCheck -= dt;
            if (nextCheck <= 0) {
                nextCheck = .21f;
                remaining = count(false);
                win = remaining < original * .18;
                if (g == SAFE && protectedStart - count(true) > 12)
                    fail = true;
            }
        }
        if (job().seconds && left() <= 0) {
            if (g == SCORE)
                win = true;
            else
                fail = true;
        }
        if (win || fail) {
            result = fail ? -1 : 1;
            score = g == SCORE ? destroyed : g == MINIMUM ? uses : max(1, int(elapsed * 100));
            if (win && !fail && state.mode == 1) {
                profile.unlocked = max(profile.unlocked, min(CAMPAIGNS, state.job + 2));
                profile.mission = min(CAMPAIGNS - 1, state.job + 1);
            }
            if (win && !fail && state.mode == 2) {
                int &old = profile.records[state.job];
                if (!old || (g == SCORE ? score > old : score < old)) {
                    newBest = true;
                    old = score;
                }
            }
        }
    }
};
