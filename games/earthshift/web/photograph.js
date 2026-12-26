// Print once, straight from the live framebuffer. Type is baked into the
// white border, so the same handwriting survives the PNG, locker and backup.
// No typed text ever goes into HTML or a separate document.
class FieldPrint {
    constructor(source, label) {
        const paper = (this.canvas = document.createElement('canvas'));
        this.label = label;
        this.ink = '';
        const w = source.width,
            h = source.height;
        this.edge = Math.max(12, Math.round(w * 0.025));
        this.footer = Math.max(70, Math.round(w * 0.116));
        paper.width = w + 2 * this.edge;
        paper.height = h + this.edge + this.footer;
        const ctx = paper.getContext('2d');
        ctx.fillStyle = '#e9e8dd';
        ctx.fillRect(0, 0, paper.width, paper.height);
        ctx.drawImage(source, this.edge, this.edge);
        this.inscribe('');
        document.fonts
            ?.load('500 36px Ink')
            .then(() => this.inscribe(this.ink))
            .catch(() => {});
    }
    inscribe(line) {
        this.ink = line;
        const c = this.canvas,
            p = c.getContext('2d');
        const { edge, footer } = this;
        const top = c.height - footer;
        const w = c.width - 2 * edge;
        const message = line.trim();
        const base = top + footer * (message ? 0.832 : 0.605);
        p.fillStyle = '#e9e8dd';
        p.fillRect(0, top, c.width, footer);
        p.save();
        p.textAlign = 'left';
        p.fillStyle = '#192f40';
        p.font = '600 ' + Math.round(footer * (message ? 0.206 : 0.285)) + 'px Barlow';
        p.fillText('EARTHSHIFT', edge, base, w * 0.263);
        p.fillStyle = '#395363';
        p.textAlign = 'right';
        p.font = Math.round(footer * (message ? 0.114 : 0.148)) + 'px DM';
        p.fillText(this.label, c.width - edge, base, w * 0.673);
        p.fillStyle = '#df873b';
        p.fillRect(
            edge,
            base + footer * 0.046,
            footer * (message ? 0.71 : 0.94),
            Math.max(2, footer * 0.024)
        );
        if (message) {
            p.translate(c.width * 0.5, top + footer * 0.393);
            p.rotate(-0.016);
            p.textAlign = 'center';
            p.textBaseline = 'middle';
            p.fillStyle = '#1c4672';
            p.font = '500 ' + Math.round(footer * 0.433) + 'px Ink, cursive';
            p.fillText(message, 0, 0, w * 0.965);
        }
        p.restore();
    }
    mount(locked) {
        $('#print').append(this.canvas);
        if (locked) return;
        const field = $('#pen');
        field.value = this.ink;
        field.addEventListener('input', () => this.inscribe(field.value));
        field.addEventListener('keydown', (event) => {
            event.stopPropagation();
            if (!event.isComposing && (event.key === 'Escape' || event.key === 'Enter')) {
                event.preventDefault();
                field.blur();
            }
        });
    }
}
