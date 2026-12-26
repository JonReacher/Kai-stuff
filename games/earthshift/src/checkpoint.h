#pragma once
// Only completed mechanical operations are durable. A loaded shift starts
// in a clear aisle, never inside a moving panel or an unfinished gesture.
struct Checkpoint {
    unsigned tasks, links;
    int channel, room;
    float valve;
    int items[slots];
    bool valid() const {
        if (channel < 0 || channel >= channelCount || room < 0 || room > 3 || links > 7 ||
            tasks >= (1u << NTASK) || !(valve >= 0 && valve <= 1))
            return false;
        unsigned seen = 0;
        for (int i : items) {
            if (i < 1 || i > slots)
                return false;
            seen |= 1u << i;
        }
        if (seen != 126)
            return false;
        auto has = [&](int i) { return (tasks & (1u << i)) != 0; };
        if (has(GARDEN) && has(RADIO))
            return false;
        if (has(VALVE) && (valve < .55f || valve > .79f))
            return false;
        if (has(TUNE) != (channel == carrier))
            return false;
        for (int i = 0; i < 3; i++)
            if (room > i && !has(GATE0 + i))
                return false;
        return true;
    }
    void store() {
        tasks = links = 0;
        for (int i = 0; i < NTASK; i++)
            if (done(i))
                tasks |= 1u << i;
        for (int i = 0; i < 3; i++)
            if (arc.fixed[i])
                links |= 1u << i;
        for (int i = 0; i < slots; i++)
            items[i] = kit.cell[i];
        channel = g.channel;
        room = here();
        valve = valveSetting();
    }
    void resume() {
        if (!valid())
            return;
        newShift();
        for (int i = 0; i < NTASK; i++)
            g.pct[i] = (tasks & (1u << i)) ? 1.f : 0.f;
        for (int i = 0; i < 3; i++) {
            arc.fixed[i] = (links & (1u << i)) != 0;
            body.travel[i] = g.pct[SIX + i];
            g.door[i] = g.pct[GATE0 + i];
        }
        for (int i = 0; i < slots; i++)
            kit.cell[i] = Item(items[i]);
        g.channel = channel;
        g.dial = channel;
        g.shutter = g.pct[COVER];
        if (done(VALVE))
            g.valveSet = valve;
        else {
            g.pct[VALVE] = lo(valve, .999f);
            g.valveReverse = valve > .79f;
        }
        g.choice = done(GARDEN) ? 1 : done(RADIO) ? 2 : 0;
        for (int i = 0; i < 4; i++)
            g.power[i] = restored(i) ? 1 : 0;
        g.pos.z = room * 8 + 1.33f;
    }
} checkpoint;
static_assert(NTASK < 32, "checkpoint bit mask");
struct Profile {
    unsigned revision;
    Checkpoint progress;
    int graphics, resolution, angle, rumble, fullscreen;
    float sensitivity, level, signal, bob;
    void save(bool full) {
        revision = 0x45530901;
        progress = checkpoint;
        graphics = quality;
        resolution = renderLimit;
        angle = fov;
        rumble = vibration;
        fullscreen = full;
        sensitivity = sens;
        level = volume;
        signal = analog;
        bob = bobScale;
    }
    bool load() {
        if (revision != 0x45530901 || graphics < 0 || graphics > 2 || resolution < 0 || resolution > 6 ||
            angle < 54 || angle > 88 ||
            !(sensitivity >= .25f && sensitivity <= 2.5f && level >= 0 && level <= 1 && signal >= 0 &&
              signal <= 1.5f && bob >= 0 && bob <= 1))
            return false;
        quality = graphics;
        renderLimit = resolution;
        fov = angle;
        vibration = rumble != 0;
        sens = sensitivity;
        volume = level;
        analog = signal;
        bobScale = bob;
        reduced = bobScale < .3f;
        checkpoint = progress.valid() ? progress : Checkpoint{};
        return true;
    }
};
