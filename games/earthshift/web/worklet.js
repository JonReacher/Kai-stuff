// The station mixer runs at 32 kHz, independently of the graphics clock.
// Requests for a non-native AudioContext rate can be ignored by a browser.
class DeckProcessor extends AudioWorkletProcessor {
    constructor({ processorOptions: { module, size, initial } }) {
        super();
        this.engine = new WebAssembly.Instance(module).exports;
        this.engine._initialize();
        this.state = new Uint32Array(this.engine.memory.buffer, this.engine.init(), size / 4);
        // The first render quantum can precede the first port message,
        // especially for a short, faster-than-real-time offline render.
        this.state.set(initial);
        this.port.onmessage = ({ data }) => {
            const pending = this.state[0];
            this.state.set(data);
            this.state[0] |= pending;
        };
        this.samples = new Int16Array(this.engine.memory.buffer);
        this.ratio = 32000 / sampleRate;
        this.phase = 0;
        this.remaining = 0;
        this.lastL = this.lastR = this.nextL = this.nextR = 0;
    }
    process(_, outputs) {
        const [left, right] = outputs[0];
        for (let i = 0; i < left.length; i++) {
            while (this.phase >= 1) {
                if (!this.remaining) {
                    this.pos = this.engine.buffer(128) >> 1;
                    this.remaining = 128;
                }
                this.lastL = this.nextL;
                this.lastR = this.nextR;
                this.nextL = this.samples[this.pos++] / 32768;
                this.nextR = this.samples[this.pos++] / 32768;
                this.remaining--;
                this.phase--;
            }
            left[i] = this.lastL + (this.nextL - this.lastL) * this.phase;
            right[i] = this.lastR + (this.nextR - this.lastR) * this.phase;
            this.phase += this.ratio;
        }
        return true;
    }
}
registerProcessor('relay-deck', DeckProcessor);
