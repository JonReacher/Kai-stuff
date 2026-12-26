// Portable shift files are local. Preview against the same validator as
// Continue, then restore its checkpoint until the player accepts the file.
function saveFile(blob, name) {
    const a = document.createElement('a');
    a.download = name;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function readShift(game, file) {
    const invalid = () => {
        throw Error('This file does not contain a valid Relay 09 shift.');
    };
    const bytes = new Uint8Array(file);
    let save, image, origin;
    if (bytes.length > 560000) invalid();
    // Current Windows Profile layout: revision, Checkpoint and 36 bytes
    // of device settings. Leave display and input settings on each device.
    const length = game.checkpointSize();
    if (bytes.length === length + 40 && new DataView(file).getUint32(0, true) === 0x45530901) {
        if (new DataView(file).getUint32(4, true) >= 1 << 26) invalid();
        save = { point: Array.from(bytes.subarray(4, 4 + length)) };
        origin = 'Windows';
    } else {
        let content;
        try {
            content = JSON.parse(new TextDecoder().decode(bytes));
        } catch {
            invalid();
        }
        if (content?.format !== 'Earthshift / Relay 09' || content?.version !== 1) invalid();
        save = content.shift;
        image = content.locker;
        origin = 'Browser';
    }
    const point = save?.point;
    if (
        !Array.isArray(point) ||
        point.length !== length ||
        !point.every((v) => Number.isInteger(v) && v >= 0 && v <= 255)
    )
        invalid();
    const view = new Uint8Array(game.memory.buffer, game.checkpointBuffer(), length);
    const current = view.slice();
    try {
        view.set(point);
        const room = game.checkpointRoom();
        if (room < 0) invalid();
        const flags = new DataView(view.buffer, view.byteOffset).getUint32(0, true);
        const choice = game.checkpointChoice();
        const outside = !!(flags & (1 << 26)),
            complete = !!(flags & (1 << 13));
        const bay = outside ? 'Surface' : 'Bay ' + two(room + 1) + ' / ' + stationName(room, choice);
        const shift = { point, complete, outside };
        for (const [field, max] of [
            ['seen', 65535],
            ['heard', 65535],
            ['survey', 63],
        ]) {
            const x = save[field] ?? 0;
            if (!Number.isInteger(x) || x < 0 || x > max) invalid();
            shift[field] = x;
        }
        shift.flight = save.flight ?? 0;
        if (!Number.isFinite(shift.flight) || shift.flight < 0 || shift.flight > 55) invalid();
        if (save.journey != null) {
            if (
                !Array.isArray(save.journey) ||
                save.journey.length !== 17 ||
                !save.journey.every((v) => Number.isFinite(v) && Math.abs(v) < 1e7)
            )
                invalid();
            shift.journey = save.journey;
            if (save.trail) shift.trail = readTrail(save.trail);
        }
        if (Array.isArray(save.radio)) {
            shift.radio = save.radio
                .slice(0, messages.length)
                .filter((row) => Array.isArray(row) && row.length === 3 && row.every(Number.isFinite));
        }
        shift.portrait = save.portrait === true;
        return { origin, bay, shift, image };
    } finally {
        view.set(current);
    }
}

async function readPrint(src) {
    if (typeof src !== 'string' || src.length > 500000 || !src.startsWith('data:image/jpeg;base64,/9j/'))
        return null;
    const img = new Image();
    img.src = src;
    try {
        await img.decode();
        if (img.naturalWidth <= 800 && img.naturalHeight <= 800) return img;
    } catch {}
    return null;
}

class ShiftFiles {
    constructor(app) {
        this.app = app;
    }
    export() {
        const a = this.app;
        if (!a.hasSave()) return;
        const locker = a.pin instanceof HTMLCanvasElement ? a.pin.toDataURL('image/jpeg', 0.88) : a.pin?.src;
        const data = { format: 'Earthshift / Relay 09', version: 1, shift: a.saved, locker };
        const day = new Date().toISOString().slice(0, 10);
        saveFile(
            new Blob([JSON.stringify(data)], { type: 'application/json' }),
            'Earthshift-' + day + '.json'
        );
    }
    choose() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,.dat';
        input.onchange = () => this.preview(input.files[0]);
        input.click();
    }
    async preview(file) {
        this.previewing = null;
        if (!file) return;
        const a = this.app;
        try {
            if (file.size > 560000) throw Error();
            const item = readShift(a.game, await file.arrayBuffer());
            if (item.image != null) {
                item.print = await readPrint(item.image);
                if (!item.print) throw Error();
            }
            if (a.menu.section !== 'settings' || a.menu.tab !== 3) return;
            this.previewing = item;
            a.menu.open('import');
        } catch {
            a.notify('Unrecognized or damaged shift. Your progress is unchanged.', 5000);
        }
    }
    accept() {
        const item = this.previewing;
        if (!item) return;
        const a = this.app;
        const bytes = item.shift.point;
        new Uint8Array(a.game.memory.buffer, a.game.checkpointBuffer(), bytes.length).set(bytes);
        a.saved = item.shift;
        if (item.print) {
            a.pin = item.print;
            a.engine.pin(item.print);
            try {
                localStorage.setItem(PIN_KEY, JSON.stringify(item.image));
            } catch {
                a.notify('Photograph loaded for this session only.');
            }
        }
        this.previewing = null;
        a.begin(true);
    }
}
