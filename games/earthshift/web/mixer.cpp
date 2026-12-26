// A small independent audio module is instantiated on the render thread of
// the AudioWorklet. Even a stalled graphics driver cannot starve the mixer.
#include "../src/audio.h"

static Mixer mixer;
static MixState state;
static int16_t stereo[4096];

EXPOSE(init) MixState *initAudio() {
    mixer.init();
    return &state;
}
EXPOSE(buffer) int16_t *renderAudio(int n) {
    if (n < 0 || n > 2048)
        return nullptr;
    mixer.buffer(stereo, n, state);
    state.events = 0;
    return stereo;
}
