#!/usr/bin/env node
/**
 * Rebuilds and renders the Excalidraw-style architecture and order-lifecycle
 * diagrams into ../assets/{architecture,order-lifecycle}-{dark,light}.png at 2x.
 *
 * Usage:
 *   node diagrams/render.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const assetsDir = path.join(repoRoot, "assets");

async function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_PATH,
    "playwright",
    path.resolve(repoRoot, "..", "TrioA", "src", "trioa-web", "node_modules", "playwright", "index.mjs"),
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      const target = candidate === "playwright" ? candidate : pathToFileURL(candidate).href;
      return await import(target);
    } catch {
      // try next candidate
    }
  }
  throw new Error(
    "Could not locate Playwright. Install it (`npm i -D playwright`) or set PLAYWRIGHT_PATH."
  );
}

// 1. Generate SVG & HTML wrappers (architecture first so shantell-font.css is cached)
execFileSync(process.execPath, [path.join(__dirname, "build-architecture.mjs")], {
  cwd: __dirname,
  stdio: "inherit",
});
execFileSync(process.execPath, [path.join(__dirname, "build-order-lifecycle.mjs")], {
  cwd: __dirname,
  stdio: "inherit",
});

// 2. Render exact 2x PNGs via system Microsoft Edge (or Chromium fallback)
const { chromium } = await loadPlaywright();
let browser;
try {
  browser = await chromium.launch({ channel: "msedge" });
} catch {
  browser = await chromium.launch();
}

const targets = [
  { html: "render-v3-dark.html", out: "architecture-dark.png", width: 1200, height: 520 },
  { html: "render-v3-light.html", out: "architecture-light.png", width: 1200, height: 520 },
  { html: "render-lifecycle-dark.html", out: "order-lifecycle-dark.png", width: 1200, height: 480 },
  { html: "render-lifecycle-light.html", out: "order-lifecycle-light.png", width: 1200, height: 480 },
];

try {
  for (const target of targets) {
    const context = await browser.newContext({
      viewport: { width: target.width, height: target.height },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    const fileUrl = pathToFileURL(path.join(__dirname, target.html)).href;
    await page.goto(fileUrl, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const outPath = path.join(assetsDir, target.out);
    await page.screenshot({ path: outPath, type: "png" });
    await context.close();
    console.log(`Rendered assets/${target.out} (${target.width * 2}x${target.height * 2})`);
  }
} finally {
  await browser.close();
  // Clean up generated HTML/SVG intermediates (keep shantell-font.css gitignored cache)
  for (const f of [
    "render-v3-dark.html",
    "render-v3-light.html",
    "render-lifecycle-dark.html",
    "render-lifecycle-light.html",
    "v3-excalidraw-dark.svg",
    "v3-excalidraw-light.svg",
  ]) {
    const p = path.join(__dirname, f);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
}
