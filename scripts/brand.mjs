// Draw the app icons from the mark in src/components/logo.tsx:
//   src/app/icon.svg        the tab icon (browsers that take SVG)
//   src/app/favicon.ico     16, 32 and 48 px, for everything else
//   src/app/apple-icon.png  180 px, a paper stub on carbon (iOS rounds the corners itself)
//
//   node scripts/brand.mjs      (needs rsvg-convert and ImageMagick: brew install librsvg imagemagick)
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";

const src = readFileSync("src/components/logo.tsx", "utf8");
const pick = (name) => src.match(new RegExp(`${name}\\s*=\\s*"([^"]+)"`))[1];
const ticket = pick("TICKET_PATH");
const letter = pick("L_PATH");
const CARBON = "#1f33c7";
const PAPER = "#f4f0e6";

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 4 56 56"><path d="${ticket}" fill="${CARBON}"/><path d="${letter}" fill="${PAPER}"/></svg>\n`;
writeFileSync("src/app/icon.svg", icon);

const apple = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${CARBON}"/><g transform="translate(32 32) scale(0.72) translate(-32 -32)"><path d="${ticket}" fill="${PAPER}"/><path d="${letter}" fill="${CARBON}"/></g></svg>`;

const dir = mkdtempSync(join(tmpdir(), "brand-"));
const svg = (name, body) => {
  const p = join(dir, name);
  writeFileSync(p, body);
  return p;
};
const iconSvg = svg("icon.svg", icon);
const appleSvg = svg("apple.svg", apple);

execFileSync("rsvg-convert", ["-w", "180", "-h", "180", appleSvg, "-o", "src/app/apple-icon.png"]);
const sizes = [16, 32, 48].map((n) => {
  const out = join(dir, `i${n}.png`);
  execFileSync("rsvg-convert", ["-w", String(n), "-h", String(n), iconSvg, "-o", out]);
  return out;
});
execFileSync("magick", [...sizes, "src/app/favicon.ico"]);
console.log("wrote src/app/icon.svg, src/app/favicon.ico, src/app/apple-icon.png");
