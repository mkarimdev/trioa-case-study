import fs from 'node:fs';
import path from 'node:path';

const SCRATCH = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const SLUGS = ['nextdotjs', 'dotnet', 'postgresql', 'docker', 'clerk', 'meta', 'tiktok', 'cloudflare'];
const CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function ensureShantellFontCss() {
  const cacheJson = path.join(SCRATCH, 'shantell-font.css');
  if (fs.existsSync(cacheJson) && fs.statSync(cacheJson).size > 20000) {
    console.log('Shantell Sans CSS cached.');
    return fs.readFileSync(cacheJson, 'utf8');
  }
  const cssRes = await fetch('https://fonts.googleapis.com/css2?family=Shantell+Sans:wght@400;500;600&display=swap', {
    headers: { 'User-Agent': CHROME_UA },
  });
  if (!cssRes.ok) throw new Error(`Google Fonts failed: ${cssRes.status}`);
  const rawCss = await cssRes.text();

  // Extract /* latin */ @font-face blocks
  const blocks = [...rawCss.matchAll(/\/\*\s*latin\s*\*\/\s*@font-face\s*\{([^}]+)\}/g)];
  if (blocks.length === 0) {
    throw new Error(`No latin @font-face found in Google Fonts CSS:\n${rawCss.slice(0, 600)}`);
  }

  let outCss = '';
  const urlCache = new Map();
  for (const b of blocks) {
    const body = b[1];
    const urlMatch = body.match(/url\((https:[^)]+\.woff2)\)/);
    const weightMatch = body.match(/font-weight:\s*([^;]+);/);
    const styleMatch = body.match(/font-style:\s*([^;]+);/);
    if (!urlMatch) continue;
    const url = urlMatch[1];
    const weight = weightMatch ? weightMatch[1].trim() : '400';
    const style = styleMatch ? styleMatch[1].trim() : 'normal';
    let b64 = urlCache.get(url);
    if (!b64) {
      const fRes = await fetch(url);
      if (!fRes.ok) throw new Error(`Font download failed ${url}: ${fRes.status}`);
      const buf = Buffer.from(await fRes.arrayBuffer());
      b64 = buf.toString('base64');
      urlCache.set(url, b64);
      console.log(`Downloaded Shantell Sans woff2 (${weight}, ${buf.length} bytes)`);
    }
    outCss += `@font-face {\n  font-family: 'Shantell Sans';\n  font-style: ${style};\n  font-weight: ${weight};\n  font-display: block;\n  src: url('data:font/woff2;base64,${b64}') format('woff2');\n}\n`;
  }
  fs.writeFileSync(cacheJson, outCss, 'utf8');
  return outCss;
}

async function fetchLogos() {
  const logos = {};
  for (const slug of SLUGS) {
    const res = await fetch(`https://cdn.simpleicons.org/${slug}`);
    if (!res.ok) throw new Error(`Failed to fetch ${slug}: ${res.status}`);
    const svg = await res.text();
    const vbMatch = svg.match(/viewBox="([^"]+)"/);
    const paths = [...svg.matchAll(/<path[^>]*d="([^"]+)"[^>]*\/?>/g)].map(m => m[1]);
    logos[slug] = { viewBox: vbMatch[1], paths };
  }
  console.log(`Fetched ${SLUGS.length} official Simple Icons.`);
  return logos;
}

function renderLogo(logos, slug, x, y, size, color) {
  const { viewBox, paths } = logos[slug];
  const [, , vw, vh] = viewBox.split(/\s+/).map(Number);
  const scale = size / Math.max(vw, vh);
  const ox = x + (size - vw * scale) / 2;
  const oy = y + (size - vh * scale) / 2;
  return `<g transform="translate(${ox.toFixed(2)}, ${oy.toFixed(2)}) scale(${scale.toFixed(4)})">${paths.map(d => `<path d="${d}" fill="${color}" />`).join('')}</g>`;
}

// Deterministic PRNG for organic hand-drawn strokes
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

function sketchLine(x1, y1, x2, y2, { seed = 1, stroke = '#8b949e', strokeWidth = 1.2, dash = '', opacity = 1, bow = 1.2, jitter = 0.7 } = {}) {
  const rng = makeRng(seed);
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const b = rj(rng, bow);
  const cx = (x1 + x2) / 2 + nx * b + rj(rng, jitter);
  const cy = (y1 + y2) / 2 + ny * b + rj(rng, jitter);
  const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
  return `<path d="M ${(x1 + rj(rng, jitter * 0.4)).toFixed(1)} ${(y1 + rj(rng, jitter * 0.4)).toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${(x2 + rj(rng, jitter * 0.4)).toFixed(1)} ${(y2 + rj(rng, jitter * 0.4)).toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round"${dashAttr} opacity="${opacity}" />`;
}

function sketchRect(x, y, w, h, { seed = 1, stroke = '#8b949e', strokeOpacity = 0.65, fill = 'none', fillOpacity = 1, strokeWidth = 1.5, dash = '', rx = 12, double = true, jitter = 1.25, bow = 1.7 } = {}) {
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
    boundaryStroke: '#484f58',
    syncLine: '#9ea7b3',
    asyncLine: '#6e7681',
    glyph: '#c9d1d9',
    underline: '#30363d',
    docker: '#2496ED',
    nextjs: '#f0f6fc',
    dotnet: '#9d82ff',
    postgres: '#5B8DEF',
    clerk: '#a795ff',
    meta: '#1d8fff',
    tiktok: '#f0f6fc',
    cloudflare: '#F38020',
  },
  light: {
    bg: '#ffffff',
    text: '#1f2328',
    sub: '#4b535d',
    label: '#57606a',
    boxFill: '#f6f8fa',
    boxStroke: '#57606a',
    boxStrokeOpacity: 0.58,
    boundaryStroke: '#afb8c1',
    syncLine: '#57606a',
    asyncLine: '#8c959f',
    glyph: '#424a53',
    underline: '#d0d7de',
    docker: '#2496ED',
    nextjs: '#1f2328',
    dotnet: '#512BD4',
    postgres: '#336791',
    clerk: '#6C47FF',
    meta: '#0082FB',
    tiktok: '#1f2328',
    cloudflare: '#F38020',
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

function buildSvg(logos, themeName) {
  const t = THEMES[themeName];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 520" width="1200" height="520" role="img" aria-label="TrioA Perfumes System Architecture (${themeName} theme)">
  <rect width="1200" height="520" fill="${t.bg}" />
  ${buildStudioGrid(1200, 520, themeName)}

  <!-- Left: Clients (unboxed) -->
  <g transform="translate(42, 114)">
    <g transform="translate(0, 3)" fill="none" stroke="${t.glyph}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 6.2 Q10 5.5 17 6.1 L15.4 17.1 Q10 18.2 4.6 17.2 Z" />
      <path d="M6.8 6 C7 1.2, 13.1 1.4, 13.2 6" />
    </g>
    <text x="30" y="16" font-family="${FONT}" font-weight="600" font-size="16" fill="${t.text}">Customer Storefront</text>
    <text x="30" y="38" font-family="${FONT}" font-weight="400" font-size="12" fill="${t.sub}">web &amp; mobile · EN / AR</text>
    ${sketchLine(30, 49, 198, 49, { seed: 11, stroke: t.underline, strokeWidth: 1.2, bow: 1.1, jitter: 0.6 })}
  </g>

  <g transform="translate(42, 244)">
    <g transform="translate(0, 4)" fill="none" stroke="${t.glyph}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M2.2 3.2 Q10 2.6 17.8 3.4 Q18.4 8.5 17.6 13.8 Q10 14.3 2.4 13.7 Q1.8 8.6 2.2 3.2 Z" />
      <path d="M0.6 17.1 Q10 16.4 19.4 17.2" />
    </g>
    <text x="30" y="16" font-family="${FONT}" font-weight="600" font-size="16" fill="${t.text}">Admin Portal</text>
    <text x="30" y="38" font-family="${FONT}" font-weight="400" font-size="12" fill="${t.sub}">staff operations · 25 routes</text>
    ${sketchLine(30, 49, 198, 49, { seed: 12, stroke: t.underline, strokeWidth: 1.2, bow: 1.1, jitter: 0.6 })}
  </g>

  <!-- Subtle legend bottom-left -->
  <g transform="translate(42, 434)">
    ${sketchArrow('M 0 6 Q 14 4.8 28 6', 28, 6, 0, { stroke: t.syncLine, strokeWidth: 1.35, seed: 91, arrowSize: 6 })}
    <text x="38" y="10" font-family="${FONT}" font-weight="500" font-size="11.5" fill="${t.label}">sync request</text>
    ${sketchArrow('M 0 27 Q 14 28.2 28 27', 28, 27, 0, { stroke: t.asyncLine, strokeWidth: 1.35, dash: '5 5', seed: 92, arrowSize: 6 })}
    <text x="38" y="31" font-family="${FONT}" font-weight="500" font-size="11.5" fill="${t.label}">async / webhook / backup</text>
  </g>

  <!-- Center Platform: quiet dashed hand-sketched boundary -->
  ${sketchRect(334, 38, 432, 428, { seed: 20, stroke: t.boundaryStroke, strokeOpacity: 0.9, fill: 'none', strokeWidth: 1.35, dash: '7 6', rx: 14, double: false, jitter: 1.9, bow: 2.3 })}
  ${renderLogo(logos, 'docker', 360, 52, 19, t.docker)}
  <text x="387" y="67" font-family="${FONT}" font-weight="500" font-size="12.5" fill="${t.sub}">Docker (prod &amp; staging)</text>

  <!-- Next.js 16 -->
  ${sketchRect(360, 88, 380, 86, { seed: 31, stroke: t.boxStroke, strokeOpacity: t.boxStrokeOpacity, fill: t.boxFill, strokeWidth: 1.55, rx: 12, double: true, jitter: 1.25, bow: 1.6 })}
  ${renderLogo(logos, 'nextdotjs', 384, 117, 29, t.nextjs)}
  <text x="428" y="128" font-family="${FONT}" font-weight="600" font-size="17" fill="${t.text}">Next.js 16</text>
  <text x="428" y="150" font-family="${FONT}" font-weight="400" font-size="12" fill="${t.sub}">storefront (21) &amp; admin (25 pages)</text>

  <!-- ASP.NET Core 10 -->
  ${sketchRect(360, 218, 380, 90, { seed: 42, stroke: t.boxStroke, strokeOpacity: t.boxStrokeOpacity, fill: t.boxFill, strokeWidth: 1.55, rx: 12, double: true, jitter: 1.25, bow: 1.6 })}
  ${renderLogo(logos, 'dotnet', 382, 247, 32, t.dotnet)}
  <text x="428" y="259" font-family="${FONT}" font-weight="600" font-size="17" fill="${t.text}">ASP.NET Core 10</text>
  <text x="428" y="281" font-family="${FONT}" font-weight="400" font-size="12" fill="${t.sub}">150+ endpoints · 5 workers · locking</text>

  <!-- PostgreSQL 18 -->
  ${sketchRect(360, 358, 182, 86, { seed: 53, stroke: t.boxStroke, strokeOpacity: t.boxStrokeOpacity, fill: t.boxFill, strokeWidth: 1.5, rx: 12, double: true, jitter: 1.2, bow: 1.5 })}
  ${renderLogo(logos, 'postgresql', 376, 377, 24, t.postgres)}
  <text x="408" y="395" font-family="${FONT}" font-weight="600" font-size="15" fill="${t.text}">PostgreSQL 18</text>
  <text x="376" y="422" font-family="${FONT}" font-weight="400" font-size="11.5" fill="${t.sub}">28 entities · 30 migrations</text>

  <!-- Media Volume -->
  ${sketchRect(558, 358, 182, 86, { seed: 64, stroke: t.boxStroke, strokeOpacity: t.boxStrokeOpacity, fill: t.boxFill, strokeWidth: 1.5, rx: 12, double: true, jitter: 1.2, bow: 1.5 })}
  <g transform="translate(575, 379)" fill="none" stroke="${t.glyph}" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">
    <path d="M2 3.2 Q11 2.5 20 3.3 Q20.5 11 19.8 18.8 Q11 19.5 2.2 18.7 Q1.5 11 2 3.2 Z" />
    <circle cx="8" cy="8.5" r="1.5" />
    <path d="M2.6 16 Q7 11.5 11.2 15 Q14.5 12 19.4 16" />
  </g>
  <text x="606" y="395" font-family="${FONT}" font-weight="600" font-size="15" fill="${t.text}">Media Volume</text>
  <text x="575" y="422" font-family="${FONT}" font-weight="400" font-size="11.5" fill="${t.sub}">product &amp; brand assets</text>

  <!-- Right: External Services (unboxed) -->
  <!-- 1. Clerk -->
  <g transform="translate(886, 66)">
    ${renderLogo(logos, 'clerk', 0, 7, 24, t.clerk)}
    <text x="38" y="18" font-family="${FONT}" font-weight="600" font-size="16" fill="${t.text}">Clerk</text>
    <text x="38" y="39" font-family="${FONT}" font-weight="400" font-size="12" fill="${t.sub}">auth, JWKS &amp; staff sync</text>
  </g>

  <!-- 2. SMTP Failover -->
  <g transform="translate(886, 154)">
    <g transform="translate(0, 7)" fill="none" stroke="${t.glyph}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M1.5 3.6 Q11.5 2.9 21.5 3.6 Q22 10.2 21.4 16.8 Q11.5 17.5 1.6 16.8 Q1 10.2 1.5 3.6 Z" />
      <path d="M2.5 5 Q11.5 11.8 20.5 5" />
    </g>
    <text x="38" y="18" font-family="${FONT}" font-weight="600" font-size="16" fill="${t.text}">SMTP Failover</text>
    <text x="38" y="39" font-family="${FONT}" font-weight="400" font-size="12" fill="${t.sub}">multi-provider circuit breaker</text>
  </g>

  <!-- 3. Shipping Rates -->
  <g transform="translate(886, 242)">
    <g transform="translate(0, 7)" fill="none" stroke="${t.glyph}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M1.2 4.6 Q7.5 4 13.8 4.6 L13.8 14.5 Q7.5 15 1.2 14.5 Z" />
      <path d="M13.8 8 L18.5 8 L21.2 11.4 L21.2 14.6 L13.8 14.6" />
      <circle cx="6.2" cy="16.4" r="1.9" fill="${t.bg}" />
      <circle cx="17" cy="16.4" r="1.9" fill="${t.bg}" />
    </g>
    <text x="38" y="18" font-family="${FONT}" font-weight="600" font-size="16" fill="${t.text}">Shipping Rates</text>
    <text x="38" y="39" font-family="${FONT}" font-weight="400" font-size="12" fill="${t.sub}">regional matrix · adapter-ready</text>
  </g>

  <!-- 4. Ad Attribution (Meta + TikTok) -->
  <g transform="translate(886, 330)">
    ${renderLogo(logos, 'meta', -2, 9, 19, t.meta)}
    ${renderLogo(logos, 'tiktok', 18, 10, 16, t.tiktok)}
    <text x="44" y="18" font-family="${FONT}" font-weight="600" font-size="16" fill="${t.text}">Ad Attribution</text>
    <text x="44" y="39" font-family="${FONT}" font-weight="400" font-size="12" fill="${t.sub}">Meta CAPI &amp; TikTok events</text>
  </g>

  <!-- 5. Cloudflare R2 -->
  <g transform="translate(886, 418)">
    ${renderLogo(logos, 'cloudflare', 0, 5, 26, t.cloudflare)}
    <text x="38" y="18" font-family="${FONT}" font-weight="600" font-size="16" fill="${t.text}">Cloudflare R2</text>
    <text x="38" y="39" font-family="${FONT}" font-weight="400" font-size="12" fill="${t.sub}">3-2-1 encrypted backups</text>
  </g>

  <!-- Organic Curved Arrows -->
  <!-- Storefront -> Next.js -->
  ${sketchArrow('M 256 134 C 290 129, 318 128, 354 130', 354, 130, 2, { stroke: t.syncLine, strokeWidth: 1.5, seed: 101 })}
  <!-- Admin -> Next.js -->
  ${sketchArrow('M 256 262 C 294 242, 300 152, 354 143', 354, 143, -7, { stroke: t.syncLine, strokeWidth: 1.5, seed: 102 })}
  <text x="300" y="114" text-anchor="middle" font-family="${FONT}" font-weight="500" font-size="11.5" fill="${t.label}">https</text>

  <!-- Next.js -> API -->
  ${sketchArrow('M 550 176 C 548 190, 552 202, 550 214', 550, 214, 92, { stroke: t.syncLine, strokeWidth: 1.5, seed: 103 })}
  <text x="566" y="200" font-family="${FONT}" font-weight="500" font-size="11.5" fill="${t.label}">rest · ssr · csrf</text>

  <!-- API -> Postgres & Media -->
  ${sketchArrow('M 451 310 C 449 326, 452 340, 450 354', 450, 354, 92, { stroke: t.syncLine, strokeWidth: 1.5, seed: 104 })}
  <text x="465" y="338" font-family="${FONT}" font-weight="500" font-size="11.5" fill="${t.label}">ef core</text>

  ${sketchArrow('M 649 310 C 651 326, 648 340, 649 354', 649, 354, 88, { stroke: t.syncLine, strokeWidth: 1.5, seed: 105 })}
  <text x="663" y="338" font-family="${FONT}" font-weight="500" font-size="11.5" fill="${t.label}">media i/o</text>

  <!-- Web -> Clerk -->
  ${sketchArrow('M 744 114 C 796 92, 830 82, 876 85', 876, 85, 2, { stroke: t.asyncLine, strokeWidth: 1.4, dash: '6 5', seed: 106 })}
  <text x="812" y="75" text-anchor="middle" font-family="${FONT}" font-weight="500" font-size="11.5" fill="${t.label}">auth</text>

  <!-- API -> Clerk -->
  ${sketchArrow('M 744 236 C 802 216, 812 126, 876 104', 876, 104, -15, { stroke: t.asyncLine, strokeWidth: 1.4, dash: '6 5', seed: 107 })}
  <text x="802" y="146" text-anchor="middle" font-family="${FONT}" font-weight="500" font-size="11.5" fill="${t.label}">jwks</text>

  <!-- API -> SMTP -->
  ${sketchArrow('M 744 256 C 794 242, 828 194, 876 179', 876, 179, -12, { stroke: t.asyncLine, strokeWidth: 1.4, dash: '6 5', seed: 108 })}

  <!-- API -> Shipping (sync solid) -->
  ${sketchArrow('M 744 274 C 792 278, 830 271, 876 266', 876, 266, -4, { stroke: t.syncLine, strokeWidth: 1.45, seed: 109 })}

  <!-- API -> Ad Attribution (curve goes above y=355, label cleanly below) -->
  ${sketchArrow('M 744 294 C 800 302, 832 340, 876 350', 876, 350, 9, { stroke: t.asyncLine, strokeWidth: 1.4, dash: '6 5', seed: 110 })}
  <text x="812" y="366" text-anchor="middle" font-family="${FONT}" font-weight="500" font-size="11.5" fill="${t.label}">async events</text>

  <!-- Postgres + Media -> Cloudflare R2 (dips cleanly under boundary) -->
  ${sketchArrow('M 450 446 C 450 488, 790 496, 876 442', 876, 442, -22, { stroke: t.asyncLine, strokeWidth: 1.4, dash: '6 5', seed: 111 })}
  <path d="M 649 446 C 650 462, 649 472, 649 479" fill="none" stroke="${t.asyncLine}" stroke-width="1.4" stroke-dasharray="5 4" stroke-linecap="round" />
  <circle cx="649" cy="479" r="2.2" fill="${t.asyncLine}" />
  <text x="550" y="497" text-anchor="middle" font-family="${FONT}" font-weight="500" font-size="11.5" fill="${t.label}">3-2-1 backups</text>
</svg>`;
}

function writeHtmlWrapper(themeName, svg, fontCss) {
  const bg = THEMES[themeName].bg;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
${fontCss}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 1200px; height: 520px; background: ${bg}; overflow: hidden; }
    svg { width: 1200px; height: 520px; display: block; }
  </style>
</head>
<body>
${svg}
</body>
</html>`;
  fs.writeFileSync(path.join(SCRATCH, `render-v3-${themeName}.html`), html, 'utf8');
}

const fontCss = await ensureShantellFontCss();
const logos = await fetchLogos();

for (const theme of ['dark', 'light']) {
  const svg = buildSvg(logos, theme);
  fs.writeFileSync(path.join(SCRATCH, `v3-excalidraw-${theme}.svg`), svg, 'utf8');
  writeHtmlWrapper(theme, svg, fontCss);
}
console.log('Rebuilt v3-excalidraw-dark/light with Shantell Sans.');
