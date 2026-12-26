// Narrow GLES adapter for the native renderer. Names and uniform locations
// are cached per context. No pixel downloads on the normal rendering path.
function createBridge(gl, photos) {
    let memory, bytes, ints;
    let vao = 0,
        program = 0;
    const samplers = [];
    const handles = [null],
        locations = new Map(),
        decoder = new TextDecoder();
    const add = (obj) => handles.push(obj) - 1;
    function refresh() {
        if (bytes?.buffer !== memory.buffer) {
            bytes = new Uint8Array(memory.buffer);
            ints = new Int32Array(memory.buffer);
        }
    }
    function read(p) {
        refresh();
        return decoder.decode(bytes.subarray(p, bytes.indexOf(0, p)));
    }
    const generate = (kind) => (n, p) => {
        refresh();
        for (let i = 0; i < n; i++) ints[(p >> 2) + i] = add(gl['create' + kind]());
    };
    // Queue a whole scene before asking the driver about link status.
    // Checking immediately after each compile would serialize this thread
    // with the browser's graphics process.
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const waiting = new Set();
    function validate(id) {
        if (!waiting.delete(id)) return;
        const program = handles[id];
        if (gl.getProgramParameter(program, gl.LINK_STATUS)) return;
        const log = [gl.getProgramInfoLog(program)];
        for (const shader of gl.getAttachedShaders(program) || []) log.push(gl.getShaderInfoLog(shader));
        throw new Error('WebGL program failed to link. ' + log.filter(Boolean).join('\n'));
    }
    async function ready() {
        for (const id of waiting) {
            while (parallel && !gl.getProgramParameter(handles[id], parallel.COMPLETION_STATUS_KHR)) {
                if (gl.isContextLost()) throw new Error('Graphics interrupted while starting the relay.');
                await new Promise((wake) => setTimeout(wake, 10));
            }
            validate(id);
        }
    }
    const api = {
        GenVertexArrays: generate('VertexArray'),
        BindVertexArray(id) {
            if (vao === id) return;
            gl.bindVertexArray(handles[id]);
            vao = id;
        },
        GenTextures: generate('Texture'),
        GenBuffers: generate('Buffer'),
        GenFramebuffers: generate('Framebuffer'),
        GenRenderbuffers: generate('Renderbuffer'),
        BindTexture: (target, id) => gl.bindTexture(target, handles[id]),
        BindFramebuffer: (target, id) => gl.bindFramebuffer(target, handles[id]),
        BindRenderbuffer: (target, id) => gl.bindRenderbuffer(target, handles[id]),
        BindBuffer: (target, id) => gl.bindBuffer(target, handles[id]),
        FramebufferTexture2D: (t, a, s, id, level) => gl.framebufferTexture2D(t, a, s, handles[id], level),
        FramebufferRenderbuffer: (t, a, s, id) => gl.framebufferRenderbuffer(t, a, s, handles[id]),
        Photo: (id) => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photos[id]),
        DepthOnly() {
            gl.drawBuffers([gl.NONE]);
            gl.readBuffer(gl.NONE);
        },
        RestoreDepth(from, to, size) {
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, handles[from]);
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, handles[to]);
            gl.blitFramebuffer(0, 0, size, size, 0, 0, size, size, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
        },
        Volume(w, h, d, p) {
            refresh();
            gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, w, h, d, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes, p);
        },
        TexImage2D(target, level, fmt, w, h, border, components, type, data) {
            refresh();
            if (data) gl.texImage2D(target, level, fmt, w, h, border, components, type, bytes, data);
            else gl.texImage2D(target, level, fmt, w, h, border, components, type, null);
        },
        BufferData(target, size, data, usage) {
            refresh();
            if (size) gl.bufferData(target, bytes, usage, data, size);
            else gl.bufferData(target, 0, usage);
        },
        CreateProgram: () => add(gl.createProgram()),
        CreateShader: (type) => add(gl.createShader(type)),
        AttachShader: (p, s) => gl.attachShader(handles[p], handles[s]),
        ShaderSource(id, n, ptr) {
            refresh();
            let source = '';
            for (let i = 0; i < n; ++i) source += read(ints[(ptr >> 2) + i]);
            gl.shaderSource(handles[id], source);
        },
        CompileShader: (id) => gl.compileShader(handles[id]),
        LinkProgram(id) {
            gl.linkProgram(handles[id]);
            waiting.add(id);
        },
        UseProgram(id) {
            if (program === id) return;
            // A program created later for the exterior or a photograph
            // still needs validation before its first draw.
            if (waiting.size) validate(id);
            gl.useProgram(handles[id]);
            program = id;
        },
        BindAttribLocation: (id, i, ptr) => gl.bindAttribLocation(handles[id], i, read(ptr)),
        GetUniformLocation(id, ptr) {
            // The C++ renderer passes only immutable names from its string table.
            const key = 0x100000000 * id + ptr;
            let location = locations.get(key);
            if (location === undefined) {
                const value = gl.getUniformLocation(handles[id], read(ptr));
                location = value === null ? 0 : add(value);
                locations.set(key, location);
            }
            return location;
        },
        Uniform1i(l, x) {
            if (!l || samplers[l] === x) return;
            gl.uniform1i(handles[l], x);
            samplers[l] = x;
        },
        Uniform1f: (l, x) => {
            if (l) gl.uniform1f(handles[l], x);
        },
        Uniform2f: (l, x, y) => {
            if (l) gl.uniform2f(handles[l], x, y);
        },
        Uniform3f: (l, x, y, z) => {
            if (l) gl.uniform3f(handles[l], x, y, z);
        },
        Uniform4f: (l, x, y, z, w) => {
            if (l) gl.uniform4f(handles[l], x, y, z, w);
        },
    };
    for (const key of [
        'ActiveTexture',
        'TexParameteri',
        'GenerateMipmap',
        'EnableVertexAttribArray',
        'VertexAttribPointer',
        'DrawElements',
        'DrawArrays',
        'PixelStorei',
        'RenderbufferStorage',
        'CheckFramebufferStatus',
        'ClearColor',
        'Viewport',
        'Enable',
        'Disable',
        'Clear',
        'CopyTexSubImage2D',
        'ColorMask',
        'DepthFunc',
        'BlendFunc',
        'DepthMask',
        'Scissor',
        'PolygonOffset',
        'BufferSubData',
        'CullFace',
    ]) {
        const name = key[0].toLowerCase() + key.slice(1);
        api[key] = gl[name].bind(gl);
    }
    return {
        ready,
        imports: {
            gl: api,
            host: {
                panic(p) {
                    throw new Error(read(p));
                },
            },
        },
        setMemory(m) {
            memory = m;
            refresh();
        },
    };
}

function decode64(data) {
    return Uint8Array.fromBase64
        ? Uint8Array.fromBase64(data)
        : Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
}

async function initEngine(canvas) {
    const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: 'default',
    });
    if (!gl)
        throw new Error(
            'Earthshift requires WebGL 2. Enable hardware acceleration in your browser, then reload.'
        );
    const load = async (name) => {
        const img = new Image();
        img.src = 'data:image/jpeg;base64,' + embedded[name];
        await img.decode();
        return img;
    };
    const [mare, hardware, compiled] = await Promise.all([
        load('mare'),
        load('hardware'),
        WebAssembly.compile(decode64(embedded.game)),
    ]);
    const photos = [mare, null, hardware];
    const bridge = createBridge(gl, photos);
    const game = (await WebAssembly.instantiate(compiled, bridge.imports)).exports;
    bridge.setMemory(game.memory);
    game._initialize();
    const soundSize = game.init();
    await bridge.ready();
    photos.length = 0;
    const code = gl.getError();
    if (code !== gl.NO_ERROR) throw new Error('WebGL initialization error ' + code);
    let paper;
    function pin(image) {
        if (!image) return game.pin(0);
        if (!paper) paper = gl.createTexture();
        gl.activeTexture(gl.TEXTURE7);
        gl.bindTexture(gl.TEXTURE_2D, paper);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.activeTexture(gl.TEXTURE0);
        game.pin(image.width / image.height);
    }
    return { game, gl, soundSize, pin };
}

// Task IDs are shared with game.h. The telemetry points into WASM memory
// and is refreshed after every simulation step, never copied frame by frame.
function telemetry(game) {
    const ptr = game.status();
    let data;
    const keys = [
        'bay',
        'stage',
        'choice',
        'aim',
        'target',
        'needed',
        'arcTarget',
        'amps',
        'pressure',
        'channel',
        'tool',
        'caseOpen',
        'lift',
        'cursor',
        'carry',
        'work',
        'working',
        'valve',
        'lever',
        'use',
        'torch',
        'focus',
        'crouch',
        'time',
        'key',
        'screenAim',
        'raised',
        'motor',
        'fineMotor',
        'x',
        'y',
        'z',
        'yaw',
        'pitch',
        'notice',
        'enabled',
        'ack',
        'shown',
        'engaged',
        'complete',
    ];
    const view = {
        update() {
            game.status();
            this.refresh();
        },
        refresh() {
            if (data?.buffer === game.memory.buffer) return;
            data = new Float32Array(game.memory.buffer, ptr, 118);
            this.tasks = data.subarray(40, 72);
            this.slots = data.subarray(72, 78);
            this.fixed = data.subarray(78, 81);
            this.pages = data.subarray(81, 84);
            this.doors = data.subarray(84, 87);
            this.keyTimes = data.subarray(87, 90);
        },
        project(task) {
            const p = game.project(task);
            return p && new Float32Array(game.memory.buffer, p, 4);
        },
        done(i) {
            return data[40 + i] >= 1;
        },
        slot(tool) {
            return this.slots.indexOf(tool) + 1;
        },
    };
    keys.forEach((name, i) => Object.defineProperty(view, name, { get: () => data[i] }));
    [
        'outside',
        'cycle',
        'flight',
        'boundary',
        'leaving',
        'shield',
        'specimen',
        'survey',
        'boarding',
        'driving',
        'speed',
        'distance',
        'roverX',
        'roverZ',
        'heading',
        'departed',
        'destination',
        'contacts',
        'receiver',
        'tuning',
        'alignment',
        'blipX',
        'blipY',
        'replay',
        'replaySite',
        'braking',
        'rangeOpen',
        'approach',
    ].forEach((name, i) => Object.defineProperty(view, name, { get: () => data[i + 90] }));
    view.update();
    return view;
}
