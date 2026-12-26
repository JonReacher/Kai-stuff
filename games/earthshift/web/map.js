// The chart lives entirely in the paused work order. Each elevation comes
// from the same surface sampled by the wheels, including the graded pads.
function chartMenu(s) {
    const entries = siteNames.map((name, i) => {
        const recovered = i < 3 && !!(s.contacts & (1 << i));
        const iconLabel = recovered ? icon('check') : i === 3 ? '09' : two(i + 1);
        return (
            '<div><button data-do="route:' +
            i +
            '" class="waypoint' +
            (s.destination === i ? ' chosen' : '') +
            '" data-row>' +
            '<b>' +
            iconLabel +
            '</b><span>' +
            name +
            '</span><small>' +
            Math.round(siteDistance(s, i)) +
            ' m</small></button>' +
            (recovered
                ? '<button data-do="play:' +
                  i +
                  '" data-row class="tape" aria-label="Replay ' +
                  name +
                  ' tape">' +
                  icon('play') +
                  '</button>'
                : '') +
            '</div>'
        );
    });
    return (
        '<div class="chart"><canvas id="topo" width="912" height="816" aria-label="Survey range. North is up. Pick a numbered station or use the destination list to set a bearing."></canvas>' +
        '<div class="map-list"><h3>Set bearing</h3>' +
        entries.join('') +
        '<p>' +
        (s.contacts === 7
            ? s.portrait
                ? 'You can play any of the three tapes again. Your crew is at LARK 07.'
                : 'Meet the new arrival at LARK 07, south of the dock, for a crew photograph.'
            : 'Orange marks the selected site. Align the receiver at each aerial to recover Lin’s recordings.') +
        '</p>' +
        '<button class="pickup" data-do="recover" data-row>' +
        icon('arrow') +
        ' Return to base with Pip</button>' +
        '</div></div>'
    );
}

function plotRange(game, s, trail, select) {
    const c = $('#topo'),
        ctx = c.getContext('2d');
    const w = 134,
        h = 119;
    const data = new Float32Array(game.memory.buffer, game.topography(), w * h);
    const x0 = 57,
        y0 = 54,
        step = 6;
    const point = (x, z) => [x0 + (x + 133) * step * 0.5, y0 + (87 - z) * step * 0.5];
    const p = (x, y) => ctx.lineTo(x0 + x * step, y0 + y * step);
    const amber = '#ffbe75',
        ice = '#a6def5',
        faint = '#315466',
        green = '#6edac0',
        white = '#e7f3f8';
    ctx.fillStyle = '#071620';
    ctx.fillRect(0, 0, c.width, c.height);
    // Hillshade and marching squares. Each cell is rendered once per
    // map opening. A low sun to the upper left defines the crater rims.
    for (let y = 0; y < h - 1; y++)
        for (let x = 0; x < w - 1; x++) {
            const k = x + w * y;
            const height = data[k];
            const slope = data[k + 1] + data[k + w] - 2 * height;
            ctx.fillStyle =
                'rgba(112,188,202,' +
                Math.max(0.02, Math.min(0.36, 0.08 + 0.007 * height + 0.077 * slope)) +
                ')';
            ctx.fillRect(x0 + x * step, y0 + y * step, step, step);
        }
    for (let level = -11; level <= 14; level++) {
        ctx.beginPath();
        for (let y = 0; y < h - 1; y++)
            for (let x = 0; x < w - 1; x++) {
                const k = x + y * w;
                const a = data[k],
                    b = data[k + 1],
                    d = data[k + w],
                    e = data[k + w + 1];
                if (level <= Math.min(a, b, d, e) || level > Math.max(a, b, d, e)) continue;
                let n = 0;
                const cut = (u, v) => {
                    u = x0 + u * step;
                    v = y0 + v * step;
                    if (n++ % 2) ctx.lineTo(u, v);
                    else ctx.moveTo(u, v);
                };
                if (a < level !== b < level) cut(x + (level - a) / (b - a), y);
                if (b < level !== e < level) cut(x + 1, y + (level - b) / (e - b));
                if (e < level !== d < level) cut(x + (level - d) / (e - d), y + 1);
                if (d < level !== a < level) cut(x, y + (level - a) / (d - a));
            }
        ctx.strokeStyle = level % 3 ? '#83bfc342' : '#86becb79';
        ctx.lineWidth = level % 3 ? 1.45 : 1.91;
        ctx.stroke();
    }
    ctx.strokeStyle = faint;
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, y0, step * (w - 1), step * (h - 1));
    ctx.beginPath();
    for (let x = 10; x < w; x += 10) {
        ctx.moveTo(x0 + x * step, y0);
        p(x, h - 1);
    }
    for (let y = 10; y < h; y += 10) {
        ctx.moveTo(x0, y0 + y * step);
        p(w - 1, y);
    }
    ctx.strokeStyle = '#70b8d435';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.font = '25px DM, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = ice;
    ctx.fillText('LRS  09    /    MARE    1994', x0, 37);
    ctx.fillText('50 m', 697, 799);
    ctx.fillRect(697, 772, 150, 3);
    ctx.fillText('PIP  02     ' + (s.distance / 1000).toFixed(2) + ' km', 57, 799);
    ctx.textAlign = 'center';
    ctx.fillText('N', 799, 103);
    ctx.beginPath();
    ctx.moveTo(799, 115);
    ctx.lineTo(789, 148);
    ctx.lineTo(809, 148);
    ctx.closePath();
    ctx.fill();
    const [px, py] = point(s.x, s.z),
        [vx, vy] = point(s.roverX, s.roverZ);
    const [gx, gy] = point(...terrainMarks[s.destination]);
    if (trail.length > 1) {
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath();
        let prev;
        for (const v of trail) {
            const [x, y] = point(...v);
            if (!prev || Math.hypot(x - prev[0], y - prev[1]) > 19) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
            prev = [x, y];
        }
        ctx.strokeStyle = '#04131b';
        ctx.lineWidth = 8;
        ctx.stroke();
        ctx.strokeStyle = '#64ccdd';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.lineCap = 'butt';
    }
    ctx.strokeStyle = amber;
    ctx.setLineDash([10, 9]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(gx, gy);
    ctx.stroke();
    ctx.setLineDash([]);
    function ring(x, y, r, color, fill = false) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.fillStyle = fill ? color : '#071720';
        ctx.lineWidth = 3;
        ctx.fill();
        ctx.stroke();
    }
    for (let i = 0; i < 4; ++i) {
        const [x, y] = point(...terrainMarks[i]);
        const selected = s.destination === i;
        const color = selected ? amber : s.contacts & (1 << i) ? green : ice;
        if (selected) ring(x, y, 38, color);
        ring(x, y, 27, color);
        ctx.fillStyle = color;
        ctx.fillText(i === 3 ? '09' : two(i + 1), x, y + 9);
    }
    const yaw = s.driving ? s.heading : s.yaw;
    if (!s.driving) {
        ctx.fillStyle = green;
        ctx.fillRect(vx - 10, vy - 10, 20, 20);
        ctx.fillStyle = '#04151e';
        ctx.fillRect(vx - 5, vy - 5, 10, 10);
    }
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(yaw);
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.lineTo(-15, 17);
    ctx.lineTo(0, 10);
    ctx.lineTo(15, 17);
    ctx.closePath();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#031320';
    ctx.stroke();
    ctx.fillStyle = white;
    ctx.fill();
    ctx.restore();
    // The chart may be letterboxed on a short laptop or phone. Map pointer
    // coordinates through object-fit: contain before testing the four rings.
    const nearest = (event) => {
        const rect = c.getBoundingClientRect();
        const scale = Math.min(rect.width / c.width, rect.height / c.height);
        const x = (event.clientX - rect.x - rect.width / 2) / scale + c.width / 2;
        const y = (event.clientY - rect.y - rect.height / 2) / scale + c.height / 2;
        return terrainMarks.findIndex((coords) => {
            const [u, v] = point(...coords);
            return Math.hypot(x - u, y - v) < Math.max(48, 16 / scale);
        });
    };
    c.onpointermove = (event) => {
        const i = nearest(event);
        c.style.cursor = i < 0 ? '' : 'pointer';
        c.title = siteNames[i] || '';
    };
    c.onclick = (event) => {
        const i = nearest(event);
        if (i >= 0) select(i);
    };
}
