'use strict';

// Independent display model. It has no board thickness, cut lines, or dieline data.
(() => {
  const byId = (id) => document.getElementById(id);
  const art = byId('art');
  const figure = byId('figure');
  const stage = byId('stage');
  const dimensions = ['width', 'depth', 'height'];
  const defaults = { width: 70, depth: 42, height: 98, angle: -26 };
  const inputs = Object.fromEntries([...dimensions, 'angle'].map((key) => [key, byId(key)]));
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const round = (n) => Math.round(n * 100) / 100;
  const rad = (n) => n * Math.PI / 180;
  const num = (input, fallback) =>
    clamp(Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : fallback, +input.min, +input.max);
  const wrap = (angle) => ((angle + 180) % 360 + 360) % 360 - 180;
  let pitch = 22;
  let mode = 'preview';
  let drag = null;
  let queued = false;

  function panelArtwork(id) {
    if (id === 'front') {
      return '<rect x="0" y="0" width="100" height="65" fill="#fce8d9"/>' +
        '<path d="M0 65H100V100H0Z" fill="#a61439"/>' +
        '<path d="M45 100C64 63 77 70 100 56M54 100C76 70 80 75 100 67M65 100C81 77 92 78 100 76" fill="none" stroke="#e88b9a" stroke-width=".6"/>' +
        '<path d="M8 29H88" stroke="#6a2d3b" stroke-width=".6" opacity=".55"/>' +
        '<g font-family="system-ui, sans-serif" font-weight="700">' +
        '<text x="8" y="21" fill="#a61439" font-size="6" letter-spacing="1.7">BOXDESIGN / FYUO</text>' +
        '<text x="8" y="45" fill="#2e2024" font-size="14" letter-spacing=".2">FORM</text>' +
        '<text x="8" y="59" fill="#2e2024" font-size="14" letter-spacing=".2">STUDY</text>' +
        '<text x="8" y="88" fill="#fff2ea" font-size="10" letter-spacing="1.4">01</text></g>';
    }
    if (id === 'right' || id === 'left') {
      return '<path d="M0 65H100V100H0Z" fill="#82112d"/>' +
        '<path d="M0 65H100M0 72H100" fill="none" stroke="#f1bac1" stroke-width=".55" opacity=".55"/>' +
        '<text x="12" y="23" fill="#5a2b35" font-family="system-ui, sans-serif" font-size="10" font-weight="700" letter-spacing="1.3">01</text>';
    }
    if (id === 'top') {
      return '<path d="M0 78H100" stroke="#996b6d" stroke-width="1" fill="none" />' +
        '<path d="M44 51H56M50 45V57" stroke="#a61439" stroke-width="1.2" stroke-linecap="round"/>';
    }
    if (id === 'back') {
      return '<path d="M0 65H100V100H0Z" fill="#a61439"/>' +
        '<text x="8" y="25" fill="#a61439" font-family="system-ui, sans-serif" font-size="8" font-weight="700" letter-spacing="1">BOXDESIGN</text>';
    }
    return '<path d="M9 9H91V91H9Z" fill="none" stroke="#996b6d" stroke-width=".8" stroke-dasharray="2 4"/>';
  }

  function preview(width, depth, height, yaw) {
    const [w, d, h] = [width, depth, height].map((n) => n / 2);
    const [cx, sx, cy, sy] = [Math.cos(rad(yaw)), Math.sin(rad(yaw)), Math.cos(rad(pitch)), Math.sin(rad(pitch))];
    const rotate = ([x, y, z]) => {
      const cameraDepth = -x * sx + z * cx;
      return [x * cx + z * sx, y * cy + cameraDepth * sy, -y * sy + cameraDepth * cy];
    };
    const points = [-w, w].flatMap((x) => [-h, h].flatMap((y) => [-d, d].map((z) => rotate([x, y, z]))));
    const right = Math.max(...points.map(([x]) => x));
    const bottom = Math.max(...points.map(([, y]) => y));
    const scale = Math.min(2.7, 177 / Math.max(right, 1), 153 / Math.max(bottom, 1));
    const screen = ([x, y, z]) => [320 + x * scale, 205 + y * scale, z];
    const project = (p) => screen(rotate(p));
    const faces = [
      ['front', [-w, -h, d], [w, -h, d], [-w, h, d], [0, 0, 1], '#fce8d9'],
      ['back', [w, -h, -d], [-w, -h, -d], [w, h, -d], [0, 0, -1], '#f2d8c8'],
      ['left', [-w, -h, -d], [-w, -h, d], [-w, h, -d], [-1, 0, 0], '#d9949d'],
      ['right', [w, -h, d], [w, -h, -d], [w, h, d], [1, 0, 0], '#d18591'],
      ['top', [-w, -h, -d], [w, -h, -d], [-w, -h, d], [0, -1, 0], '#fff3e7'],
      ['bottom', [-w, h, d], [w, h, d], [-w, h, -d], [0, 1, 0], '#ca9da0'],
    ];
    const panels = faces
      .filter((face) => rotate(face[4])[2] > .002)
      .map(([id, a, b, c, normal, color]) => {
        const [ax, ay, az] = project(a);
        const [bx, by, bz] = project(b);
        const [cx, cy, cz] = project(c);
        const matrix = [(bx - ax) / 100, (by - ay) / 100, (cx - ax) / 100, (cy - ay) / 100, ax, ay].map(round).join(' ');
        const rect = '<rect width="100" height="100"';
        const svg = '<g transform="matrix(' + matrix + ')">' + rect + ' fill="' + color + '"/>' +
          panelArtwork(id) + rect + ' fill="none" stroke="#704454" stroke-width=".85" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></g>';
        return { svg, distance: (bz + cz) / 2 };
      })
      .sort((a, b) => a.distance - b.distance)
      .map(({ svg }) => svg)
      .join('');
    const floor = round(205 + bottom * scale + 22);
    return '<g fill="none" stroke="#8d5366" stroke-opacity=".22"><path d="M78 112V78H112M528 78H562V112M78 326V360H112M528 360H562V326" /></g>' +
      '<ellipse cx="325" cy="' + floor + '" rx="' + round(right * scale * .88 + 20) + '" ry="24" fill="url(#floor-shadow)"/>' +
      panels +
      '<text x="320" y="411" fill="#714855" text-anchor="middle" font-family="monospace" font-size="10" letter-spacing="2">FORM STUDY / CONCEPT ONLY</text>';
  }

  function diagram(width, depth, height) {
    const gap = 10;
    const scale = Math.min(2.1, (478 - gap * 3) / (2 * width + 2 * depth), 170 / height);
    const ring = [width, depth, width, depth].map((n) => n * scale);
    const start = (640 - ring.reduce((sum, n) => sum + n, 0) - gap * 3) / 2;
    const panelHeight = height * scale;
    const y = (440 - panelHeight) / 2;
    const tag = (x, y, label) => '<text x="' + round(x) + '" y="' + round(y) +
      '" fill="#633646" font-family="system-ui, sans-serif" font-size="12" text-anchor="middle">' + label + '</text>';
    const panel = (x, y, w, h, fill) => '<rect x="' + round(x) + '" y="' + round(y) + '" width="' + round(w) +
      '" height="' + round(h) + '" rx="4" fill="' + fill + '" stroke="#865368" stroke-width="1.1"/>';
    const join = (x1, y1, x2, y2) => '<path d="M' + [x1, y1, x2, y2].map(round).join(' ') +
      '" fill="none" stroke="#987282" stroke-width="1.2" stroke-dasharray="2 3"/>';
    const names = ['正面', '侧面', '背面', '侧面'];
    let x = start;
    let drawing = '';
    ring.forEach((w, i) => {
      drawing += panel(x, y, w, panelHeight, i === 0 ? '#f0b2bf' : (i === 2 ? '#f9e2df' : '#f0c5c9'));
      drawing += tag(x + w / 2, y + panelHeight / 2 + 4, names[i]);
      if (i < ring.length - 1) drawing += join(x + w, 220, x + w + gap, 220);
      x += w + gap;
    });
    const capHeight = clamp(depth * .92, 27, 58);
    const mid = start + ring[0] / 2;
    drawing += panel(start, y - capHeight - gap, ring[0], capHeight, '#ffede3');
    drawing += panel(start, y + panelHeight + gap, ring[0], capHeight, '#ffede3');
    drawing += tag(mid, y - gap - capHeight / 2 + 4, '盖片');
    drawing += tag(mid, y + panelHeight + gap + capHeight / 2 + 4, '底片');
    drawing += join(mid, y - gap, mid, y) + join(mid, y + panelHeight, mid, y + panelHeight + gap);
    return drawing + '<text x="320" y="394" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13" fill="#71394d">结构概念图 · 非比例刀版 · 不用于生产</text>';
  }

  function render() {
    const [width, depth, height] = dimensions.map((key) => num(inputs[key], defaults[key]));
    const angle = num(inputs.angle, defaults.angle);
    dimensions.forEach((key, i) => { byId(key + '-out').textContent = [width, depth, height][i]; });
    byId('angle-out').textContent = String(angle).replace('-', '−') + '°';
    // Only controlled drawing markup, bounded numbers and fixed labels reach this SVG.
    art.innerHTML = mode === 'preview' ? preview(width, depth, height, angle) : diagram(width, depth, height);
  }

  function queueRender() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; render(); });
  }

  function setMode(next) {
    mode = next;
    stage.dataset.mode = mode;
    const isPreview = mode === 'preview';
    byId('view-preview').setAttribute('aria-pressed', String(isPreview));
    byId('view-diagram').setAttribute('aria-pressed', String(!isPreview));
    byId('angle-row').hidden = !isPreview;
    byId('figure-label').textContent = isPreview ? '3D 外观预览' : '平面展开概念';
    byId('figure-title').textContent = isPreview ? '可旋转的简化纸盒外观' : '四个盒身面及盖底片的分解关系';
    byId('gesture-hint').textContent = isPreview ? '拖动旋转 · 或使用角度滑杆' : '滑杆可调整结构示意比例';
    render();
  }

  Object.values(inputs).forEach((input) => input.addEventListener('input', queueRender));
  byId('view-preview').addEventListener('click', () => setMode('preview'));
  byId('view-diagram').addEventListener('click', () => setMode('diagram'));
  byId('reset').addEventListener('click', () => {
    Object.keys(inputs).forEach((key) => { inputs[key].value = defaults[key]; });
    pitch = 22;
    render();
  });
  figure.addEventListener('pointerdown', (event) => {
    if (mode !== 'preview' || drag || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: num(inputs.angle, defaults.angle), pitch };
    figure.setPointerCapture(event.pointerId);
    figure.classList.add('is-dragging');
  });
  figure.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    inputs.angle.value = Math.round(wrap(drag.yaw + (event.clientX - drag.x) * .65));
    pitch = clamp(drag.pitch + (event.clientY - drag.y) * .32, 12, 55);
    queueRender();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => {
    figure.addEventListener(type, (event) => {
      if (drag?.id !== event.pointerId) return;
      drag = null;
      figure.classList.remove('is-dragging');
    });
  });

  render();
})();
