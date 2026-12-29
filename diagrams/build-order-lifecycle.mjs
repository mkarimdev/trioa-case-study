import fs from 'node:fs';
import path from 'node:path';

const SCRATCH = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const fontCss = fs.readFileSync(path.join(SCRATCH, 'shantell-font.css'), 'utf8');

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rj = (rng, amp) => (rng() - 0.5) * 2 * amp;

function sketchLine(x1, y1, x2, y2, { seed = 1, stroke = '#8b949e', strokeWidth = 1.2, dash = '', opacity = 1, bow = 1.1, jitter = 0.6 } = {}) {
  const rng = makeRng(seed);
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const b = rj(rng, bow);
  const cx = (x1 + x2) / 2 + nx * b + rj(rng, jitter);
  const cy = (y1 + y2) / 2 + ny * b + rj(rng, jitter);
  const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
  return `<path d="M ${(x1 + rj(rng, jitter * 0.4)).toFixed(1)} ${(y1 + rj(rng, jitter * 0.4)).toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${(x2 + rj(rng, jitter * 0.4)).toFixed(1)} ${(y2 + rj(rng, jitter * 0.4)).toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round"${dashAttr} opacity="${opacity}" />`;
}

function sketchRect(x, y, w, h, { seed = 1, stroke = '#8b949e', strokeOpacity = 0.55, fill = 'none', fillOpacity = 1, strokeWidth = 1.5, dash = '', rx = 12, double = true, jitter = 1.2, bow = 1.5 } = {}) {
  const rng = makeRng(seed);
  const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
  const bg = fill !== 'none'
    ? `<rect x="${(x + 1).toFixed(1)}" y="${(y + 1).toFixed(1)}" width="${(w - 2).toFixed(1)}" height="${(h - 2).toFixed(1)}" rx="${rx}" fill="${fill}" opacity="${fillOpacity}" />`
    : '';
  const pass = (amp) => {
    const c = Math.min(rx, w / 4, h / 4);
    const tlx = x + rj(rng, amp), tly = y + rj(rng, amp);
    const trx = x + w + rj(rng, amp), try_ = y + rj(rng, amp);
    const brx = x + w + rj(rng, amp), bry = y + h + rj(rng, amp);
    const blx = x + rj(rng, amp), bly = y + h + rj(rng, amp);
    return [
      `M ${(tlx + c).toFixed(1)} ${tly.toFixed(1)}`,
      `Q ${((tlx + trx) / 2 + rj(rng, amp)).toFixed(1)} ${((tly + try_) / 2 + rj(rng, bow)).toFixed(1)} ${(trx - c).toFixed(1)} ${try_.toFixed(1)}`,
      `Q ${trx.toFixed(1)} ${try_.toFixed(1)} ${trx.toFixed(1)} ${(try_ + c).toFixed(1)}`,
      `Q ${((trx + brx) / 2 + rj(rng, bow)).toFixed(1)} ${((try_ + bry) / 2 + rj(rng, amp)).toFixed(1)} ${brx.toFixed(1)} ${(bry - c).toFixed(1)}`,
      `Q ${brx.toFixed(1)} ${bry.toFixed(1)} ${(brx - c).toFixed(1)} ${bry.toFixed(1)}`,
      `Q ${((brx + blx) / 2 + rj(rng, amp)).toFixed(1)} ${((bry + bly) / 2 + rj(rng, bow)).toFixed(1)} ${(blx + c).toFixed(1)} ${bly.toFixed(1)}`,
      `Q ${blx.toFixed(1)} ${bly.toFixed(1)} ${blx.toFixed(1)} ${(bly - c).toFixed(1)}`,
      `Q ${((blx + tlx) / 2 + rj(rng, bow)).toFixed(1)} ${((bly + tly) / 2 + rj(rng, amp)).toFixed(1)} ${tlx.toFixed(1)} ${(tly + c).toFixed(1)}`,
      `Q ${tlx.toFixed(1)} ${tly.toFixed(1)} ${(tlx + c).toFixed(1)} ${tly.toFixed(1)}`,
    ].join(' ');
  };
  let out = bg + `<path d="${pass(jitter)}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${dashAttr} opacity="${strokeOpacity}" />`;
  if (double) {
    out += `<path d="${pass(jitter * 1.4)}" fill="none" stroke="${stroke}" stroke-width="${(strokeWidth * 0.7).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"${dashAttr} opacity="${(strokeOpacity * 0.45).toFixed(2)}" />`;
  }
  return out;
}

function sketchArrow(d, endX, endY, angleDeg, { stroke = '#8b949e', strokeWidth = 1.45, dash = '', seed = 10, arrowSize = 7.5, opacity = 1 } = {}) {
  const rng = makeRng(seed);
  const rad = (angleDeg * Math.PI) / 180;
  const a1 = rad + Math.PI - 0.46 + rj(rng, 0.05);
  const a2 = rad + Math.PI + 0.46 + rj(rng, 0.05);
  const x1 = endX + Math.cos(a1) * arrowSize;
  const y1 = endY + Math.sin(a1) * arrowSize;
  const x2 = endX + Math.cos(a2) * arrowSize;
  const y2 = endY + Math.sin(a2) * arrowSize;
  const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${dashAttr} opacity="${opacity}" />` +
    `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${endX.toFixed(1)} ${endY.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}" />`;
}

const FONT = `'Shantell Sans', 'Segoe UI', sans-serif`;

const THEMES = {
  dark: {
    bg: '#0d1117',
    text: '#e6edf3',
    sub: '#9ea7b3',
    label: '#9ea7b3',
    boxFill: '#151b23',
    boxStroke: '#8b949e',
    boxStrokeOpacity: 0.52,
    dashedBoxStroke: '#586069',
    syncLine: '#9ea7b3',
    asyncLine: '#6e7681',
    glyph: '#c9d1d9',
    check: '#56d364',
    divider: '#30363d',
  },
  light: {
    bg: '#ffffff',
    text: '#1f2328',
    sub: '#4b535d',
    label: '#57606a',
    boxFill: '#f6f8fa',
    boxStroke: '#57606a',
    boxStrokeOpacity: 0.58,
    dashedBoxStroke: '#afb8c1',
    syncLine: '#57606a',
    asyncLine: '#8c959f',
    glyph: '#424a53',
    check: '#1a7f37',
    divider: '#d0d7de',
  },
};

function buildStudioGrid(w, h, themeName) {
  const line = themeName === 'dark' ? 'rgba(255,255,255,0.038)' : 'rgba(31,35,40,0.048)';
  const cross = themeName === 'dark' ? 'rgba(255,255,255,0.16)' : 'rgba(31,35,40,0.18)';
  const pts = [];
  for (let x = 120; x < w; x += 120) {
    for (let y = 120; y < h; y += 120) {
      pts.push(`<path d="M${x - 4} ${y}H${x + 4}M${x} ${y - 4}V${y + 4}" stroke="${cross}" stroke-width="1" stroke-linecap="square" />`);
    }
  }
  return `<defs>
    <pattern id="draftGrid" width="60" height="60" patternUnits="userSpaceOnUse">
      <path d="M 60 0 L 0 0 0 60" fill="none" stroke="${line}" stroke-width="1" />
    </pattern>
    <radialGradient id="gridFade" cx="50%" cy="50%" r="58%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
      <stop offset="62%" stop-color="#ffffff" stop-opacity="0.92" />
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
    </radialGradient>
    <mask id="gridMask">
      <rect width="${w}" height="${h}" fill="url(#gridFade)" />
    </mask>
  </defs>
  <g mask="url(#gridMask)">
    <rect width="${w}" height="${h}" fill="url(#draftGrid)" />
    ${pts.join('\n    ')}
  </g>`;
}

function buildSvg(themeName) {
  const t = THEMES[themeName];
  const check = (x, y) => `<path d="M${x} ${y + 4.5} l3 3 6-7" fill="none" stroke="${t.check}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" />`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 480" width="1200" height="480" role="img" aria-label="Order Lifecycle and Atomic Checkout Flow (${themeName} theme)">
  <rect width="1200" height="480" fill="${t.bg}" />
  ${buildStudioGrid(1200, 480, themeName)}

  <!-- Column 1: Channels (unboxed) -->
  <g transform="translate(36, 118)">
    <g transform="translate(0, 3)" fill="none" stroke="${t.glyph}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 6.2 Q10 5.5 17 6.1 L15.4 17.1 Q10 18.2 4.6 17.2 Z" />
      <path d="M6.8 6 C7 1.2, 13.1 1.4, 13.2 6" />
    </g>
    <text x="28" y="16" font-family="${FONT}" font-weight="600" font-size="15.5" fill="${t.text}">Storefront Web</text>
    <text x="28" y="36" font-family="${FONT}" font-weight="400" font-size="11.5" fill="${t.sub}">guest or account checkout</text>
    ${sketchLine(28, 46, 186, 46, { seed: 11, stroke: t.divider, strokeWidth: 1.15 })}
  </g>

  <g transform="translate(36, 224)">
    <g transform="translate(0, 4)" fill="none" stroke="${t.glyph}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M2.5 3.5 Q10 2.8 17.5 3.5 Q18.2 8.5 17.4 13.5 L8.5 13.6 L4.2 17 L4.5 13.6 L2.4 13.4 Z" />
    </g>
    <text x="28" y="16" font-family="${FONT}" font-weight="600" font-size="15.5" fill="${t.text}">WhatsApp / IG / Phone</text>
    <text x="28" y="36" font-family="${FONT}" font-weight="400" font-size="11.5" fill="${t.sub}">manual terminal · standalone</text>
    ${sketchLine(28, 46, 186, 46, { seed: 12, stroke: t.divider, strokeWidth: 1.15 })}
  </g>

  <!-- Subtle Legend -->
  <g transform="translate(36, 396)">
    ${sketchArrow('M 0 6 Q 14 4.8 28 6', 28, 6, 0, { stroke: t.syncLine, strokeWidth: 1.35, seed: 91, arrowSize: 6 })}
    <text x="38" y="10" font-family="${FONT}" font-weight="500" font-size="11.5" fill="${t.label}">sync flow</text>
    ${sketchArrow('M 0 26 Q 14 27.2 28 26', 28, 26, 0, { stroke: t.asyncLine, strokeWidth: 1.35, dash: '5 5', seed: 92, arrowSize: 6 })}
    <text x="38" y="30" font-family="${FONT}" font-weight="500" font-size="11.5" fill="${t.label}">async / worker</text>
  </g>

  <!-- Column 2: Atomic Checkout & Stock Lock -->
  ${sketchRect(316, 102, 268, 166, { seed: 31, stroke: t.boxStroke, strokeOpacity: t.boxStrokeOpacity, fill: t.boxFill, strokeWidth: 1.6, rx: 13, double: true })}
  <text x="336" y="132" font-family="${FONT}" font-weight="600" font-size="16" fill="${t.text}">Checkout &amp; Stock Lock</text>
  ${sketchLine(336, 145, 564, 145, { seed: 32, stroke: t.divider, strokeWidth: 1.1 })}
  ${check(336, 163)}
  <text x="358" y="172" font-family="${FONT}" font-weight="400" font-size="12" fill="${t.sub}">Row locks (ascending ID)</text>
  ${check(336, 194)}
  <text x="358" y="203" font-family="${FONT}" font-weight="400" font-size="12" fill="${t.sub}">Hamilton-Hare promo split</text>
  ${check(336, 225)}
  <text x="358" y="234" font-family="${FONT}" font-weight="400" font-size="12" fill="${t.sub}">Checkout-time cost snapshot</text>

  <!-- Quiet dashed worker box below Checkout -->
  ${sketchRect(326, 354, 248, 76, { seed: 39, stroke: t.dashedBoxStroke, strokeOpacity: 0.9, fill: 'none', strokeWidth: 1.35, dash: '6 5', rx: 11, double: false })}
  <text x="450" y="385" text-anchor="middle" font-family="${FONT}" font-weight="600" font-size="14.5" fill="${t.text}">Unpaid / Stale Cleanup</text>
  <text x="450" y="407" text-anchor="middle" font-family="${FONT}" font-weight="400" font-size="11.5" fill="${t.sub}">worker cancels &amp; restores stock</text>

  <!-- Column 3: Payment Ledger + Fulfillment & Shipping -->
  ${sketchRect(654, 78, 246, 98, { seed: 42, stroke: t.boxStroke, strokeOpacity: t.boxStrokeOpacity, fill: t.boxFill, strokeWidth: 1.55, rx: 12, double: true })}
  <text x="674" y="109" font-family="${FONT}" font-weight="600" font-size="15.5" fill="${t.text}">Payment Ledger</text>
  <text x="674" y="132" font-family="${FONT}" font-weight="400" font-size="11.8" fill="${t.sub}">COD deposit, local transfer,</text>
  <text x="674" y="150" font-family="${FONT}" font-weight="400" font-size="11.8" fill="${t.sub}">or payment gateway adapter</text>

  ${sketchRect(654, 224, 246, 98, { seed: 53, stroke: t.boxStroke, strokeOpacity: t.boxStrokeOpacity, fill: t.boxFill, strokeWidth: 1.55, rx: 12, double: true })}
  <text x="674" y="255" font-family="${FONT}" font-weight="600" font-size="15.5" fill="${t.text}">Fulfillment &amp; Shipping</text>
  <text x="674" y="278" font-family="${FONT}" font-weight="400" font-size="11.8" fill="${t.sub}">Regional rate matrix &amp;</text>
  <text x="674" y="296" font-family="${FONT}" font-weight="400" font-size="11.8" fill="${t.sub}">pluggable courier adapter</text>

  <!-- Column 4: Outcomes (unboxed) -->
  <g transform="translate(964, 108)">
    <g transform="translate(0, 3)" fill="none" stroke="${t.glyph}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M2 15 L6.5 9.5 L11 12.5 L16.5 5" />
      <path d="M2 17 H17.5" />
    </g>
    <text x="27" y="16" font-family="${FONT}" font-weight="600" font-size="15.5" fill="${t.text}">Analytics &amp; Profit</text>
    <text x="27" y="36" font-family="${FONT}" font-weight="400" font-size="11.5" fill="${t.sub}">Cairo-time charts</text>
    <text x="27" y="53" font-family="${FONT}" font-weight="400" font-size="11.5" fill="${t.sub}">frozen COGS &amp; margins</text>
  </g>

  <g transform="translate(964, 246)">
    <g transform="translate(0, 4)" fill="none" stroke="${t.glyph}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 8 H13 A4 4 0 0 1 13 16 H9" />
      <path d="M6 5 L2.5 8 L6 11" />
    </g>
    <text x="27" y="16" font-family="${FONT}" font-weight="600" font-size="15.5" fill="${t.text}">Returns &amp; Exchanges</text>
    <text x="27" y="36" font-family="${FONT}" font-weight="400" font-size="11.5" fill="${t.sub}">proportional refund math</text>
    <text x="27" y="53" font-family="${FONT}" font-weight="400" font-size="11.5" fill="${t.sub}">restocked via ledger</text>
  </g>

  <!-- Arrows -->
  <!-- Channels -> Checkout & Stock Lock -->
  ${sketchArrow('M 234 138 C 266 140, 282 148, 310 158', 310, 158, 18, { stroke: t.syncLine, strokeWidth: 1.45, seed: 101 })}
  ${sketchArrow('M 258 238 C 282 230, 294 214, 310 202', 310, 202, -24, { stroke: t.syncLine, strokeWidth: 1.45, seed: 102 })}
  <text x="276" y="114" text-anchor="middle" font-family="${FONT}" font-weight="500" font-size="11.2" fill="${t.label}">create</text>
  <text x="276" y="128" text-anchor="middle" font-family="${FONT}" font-weight="500" font-size="11.2" fill="${t.label}">order</text>

  <!-- Checkout -> Unpaid Cleanup (dashed down) -->
  ${sketchArrow('M 450 272 C 448 302, 452 326, 450 348', 450, 348, 92, { stroke: t.asyncLine, strokeWidth: 1.4, dash: '6 5', seed: 103 })}
  <text x="464" y="314" font-family="${FONT}" font-weight="500" font-size="11.2" fill="${t.label}">timeout</text>

  <!-- Checkout -> Payment Ledger -->
  ${sketchArrow('M 588 156 C 614 146, 628 134, 648 128', 648, 128, -16, { stroke: t.syncLine, strokeWidth: 1.5, seed: 104 })}
  <text x="618" y="120" text-anchor="middle" font-family="${FONT}" font-weight="500" font-size="11" fill="${t.label}">reserve</text>

  <!-- Payment Ledger -> Fulfillment -->
  ${sketchArrow('M 777 180 C 775 194, 779 206, 777 218', 777, 218, 92, { stroke: t.syncLine, strokeWidth: 1.5, seed: 105 })}
  <text x="792" y="203" font-family="${FONT}" font-weight="500" font-size="11" fill="${t.label}">confirmed</text>

  <!-- Payment Ledger -> Analytics & Profit -->
  ${sketchArrow('M 904 126 C 926 124, 940 124, 956 126', 956, 126, 2, { stroke: t.syncLine, strokeWidth: 1.45, seed: 106 })}

  <!-- Fulfillment -> Returns & Exchanges (dashed) -->
  ${sketchArrow('M 904 272 C 926 270, 940 270, 956 268', 956, 268, -2, { stroke: t.asyncLine, strokeWidth: 1.4, dash: '6 5', seed: 107 })}
</svg>`;
}

function writeWrapper(theme, svg) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
${fontCss}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 1200px; height: 480px; background: ${THEMES[theme].bg}; overflow: hidden; }
    svg { width: 1200px; height: 480px; display: block; }
  </style>
</head>
<body>
${svg}
</body>
</html>`;
  fs.writeFileSync(path.join(SCRATCH, `render-lifecycle-${theme}.html`), html, 'utf8');
}

for (const theme of ['dark', 'light']) {
  const svg = buildSvg(theme);
  writeWrapper(theme, svg);
}
console.log('Generated render-lifecycle-dark.html and render-lifecycle-light.html');
