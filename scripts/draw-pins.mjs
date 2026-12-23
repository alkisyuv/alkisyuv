#!/usr/bin/env node
// Draws the project cards of the profile README as SVG files, with no dependencies.
// The list of projects is the README's own pins block, so there is one place to edit.
//   GITHUB_TOKEN=... node scripts/draw-pins.mjs <output folder>
// Any failed request ends the run with an error, so a half-drawn set never replaces the old one.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WIDTH = 412, HEIGHT = 134, FONT = 12.18, MAX_LINES = 3;
const COLORS = { TypeScript: '#3178c6', JavaScript: '#f1e05a', Shell: '#89e051', Python: '#3572A5', HTML: '#e34c26', CSS: '#663399' };
const ICON = {
  repo: 'M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z',
  star: 'M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z',
  pull: 'M1.5 3.25a2.25 2.25 0 1 1 3 2.122v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.25 2.25 0 0 1 1.5 3.25Zm5.677-.177L9.573.677A.25.25 0 0 1 10 .854V2.5h1A2.5 2.5 0 0 1 13.5 5v5.628a2.251 2.251 0 1 1-1.5 0V5a1 1 0 0 0-1-1h-1v1.646a.25.25 0 0 1-.427.177L7.177 3.427a.25.25 0 0 1 0-.354ZM3.75 2.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm0 9.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm8.25.75a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Z',
};

export const escapeXml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

// Rough glyph widths, slightly generous: a line may end early but never runs over the edge.
export function textWidth(s, size = FONT) {
  let em = 0;
  for (const c of s) em += /[ .,:;'|!iIljtfr()\[\]]/.test(c) ? 0.33 : /[mwMW—@%&]/.test(c) ? 0.92 : /[A-Z]/.test(c) ? 0.7 : 0.58;
  return em * size;
}

export function wrap(text, max = WIDTH - 32) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next) > max) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length <= MAX_LINES) return lines;
  const kept = lines.slice(0, MAX_LINES);
  while (textWidth(`${kept.at(-1)}…`) > max && kept.at(-1).includes(' ')) kept[kept.length - 1] = kept.at(-1).replace(/\s+\S+$/, '');
  kept[kept.length - 1] += '…';
  return kept;
}

// The card's file number comes from the README too: image N.svg links to its project.
export function readPins(readme) {
  const block = readme.split('<!-- START: REPO-PINS -->')[1]?.split('<!-- END: REPO-PINS -->')[0] ?? '';
  const pins = [...block.matchAll(/\/repo_pin_imgs\/(\d+)\.svg\)\]\(https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)\/?\)/g)].map((m) => ({ file: `${m[1]}.svg`, repo: m[2] }));
  if (!pins.length) throw new Error('no cards found in the README pins block');
  return pins;
}

const icon = (name, x, y, scale) => `<path transform="translate(${x},${y}) scale(${scale})" d="${ICON[name]}" fill="var(--text)" fill-rule="evenodd"/>`;

export function drawCard({ repo, description, language, stars, pulls, avatars }) {
  const [owner, name] = repo.split('/');
  const out = [];
  out.push(icon('repo', 16, 18, 0.94));
  out.push(`<text x="33" y="29.1" font-size="13.1" fill="var(--link)"><tspan font-weight="500">${escapeXml(owner)}/</tspan><tspan font-weight="700">${escapeXml(name)}</tspan></text>`);
  out.push('<rect x="356" y="16.3" width="40" height="16" rx="8" fill="none" stroke="var(--border)"/><text x="376" y="27.6" font-size="9.2" text-anchor="middle" fill="var(--text)">Public</text>');
  wrap(description || '').forEach((l, i) => out.push(`<text x="16" y="${(57.3 + i * 16.45).toFixed(1)}" font-size="${FONT}" fill="var(--text)">${escapeXml(l)}</text>`));
  let x = 16;
  const label = (s) => { out.push(`<text x="${x.toFixed(1)}" y="118" font-size="${FONT}" fill="var(--text)">${escapeXml(s)}</text>`); x += textWidth(String(s)) + 12; };
  if (language) { out.push(`<circle cx="22" cy="113.7" r="6" fill="${COLORS[language] ?? '#8b949e'}"/>`); x = 34; label(language); }
  for (const [kind, n] of [['star', stars], ['pull', pulls]]) if (n > 0) { out.push(icon(kind, x.toFixed(1), 107.6, 0.72)); x += 16; label(n); }
  avatars.forEach((data, i) => {
    const cx = (x + 12).toFixed(1);
    out.push(`<clipPath id="a${i}"><circle cx="${cx}" cy="111.9" r="12"/></clipPath><image href="${data}" x="${x.toFixed(1)}" y="99.9" width="24" height="24" clip-path="url(#a${i})"/><circle cx="${cx}" cy="111.9" r="11" fill="none" stroke="var(--link)" stroke-width="2"/>`);
    x += 30;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeXml(repo)}">
<title>${escapeXml(repo)}</title>
<style>
:root { --canvas: #ffffff; --border: #d1d9e0; --text: #59636e; --link: #0969da; }
@media (prefers-color-scheme: dark) { :root { --canvas: #212830; --border: #3d444d; --text: #9198a1; --link: #478be6; } }
text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif; }
</style>
<rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${HEIGHT - 1}" rx="6" fill="var(--canvas)" stroke="var(--border)"/>
${out.join('\n')}
</svg>
`;
}

async function request(url, token) {
  const res = await fetch(url, { headers: token ? { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' } : {}, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res;
}

async function cardData(repo, token) {
  const api = async (path) => (await request(`https://api.github.com/${path}`, token)).json();
  const [info, open, people] = await Promise.all([
    api(`repos/${repo}`),
    api(`search/issues?q=${encodeURIComponent(`repo:${repo} is:pr is:open`)}&per_page=1`),
    api(`repos/${repo}/contributors?per_page=10`),
  ]);
  const avatars = await Promise.all(people.filter((p) => p.type === 'User').slice(0, 3).map(async (p) => {
    // The avatar host needs no credentials, so it gets none.
    const res = await request(`${p.avatar_url}&s=48`);
    return `data:${res.headers.get('content-type')};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`;
  }));
  return { repo, description: info.description, language: info.language, stars: info.stargazers_count, pulls: open.total_count, avatars };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2];
  if (!dir) { console.error('usage: draw-pins.mjs <output folder>'); process.exit(2); }
  const pins = readPins(readFileSync(join(fileURLToPath(new URL('.', import.meta.url)), '..', 'README.md'), 'utf8'));
  const cards = await Promise.all(pins.map(async (p) => [p.file, drawCard(await cardData(p.repo, process.env.GITHUB_TOKEN))]));
  mkdirSync(dir, { recursive: true });
  for (const [file, svg] of cards) writeFileSync(join(dir, file), svg);
  console.log(`drew ${cards.length} cards`);
}
