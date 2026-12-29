import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..');
const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const files = walk(join(root, 'src')).map((f) => ({ name: relative(root, f).replaceAll('\\', '/'), text: readFileSync(f, 'utf8') }));
const code = files.filter((f) => f.name.endsWith('.ts')).map((f) => ({ ...f, bare: f.text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '') }));
const hits = (list: typeof code, re: RegExp): string[] => list.filter((f) => re.test(f.bare)).map((f) => f.name);
const inside = (...dirs: string[]): typeof code => code.filter((f) => dirs.some((d) => f.name.startsWith(`src/${d}/`)));

describe('house rules', () => {
  it('keeps the simulation pure: no three, no page, no clock, no dice', () => {
    const pure = inside('core', 'content');
    expect(hits(pure, /from 'three|\bdocument\b|\bwindow\.\w|localStorage/)).toEqual([]);
    expect(hits(pure, /Math\.random|Date\.now|new Date\(|performance\.now/)).toEqual([]);
    expect(hits(pure, /from '\.\.\/(render|ui|audio|game)\//)).toEqual([]);
  });
  it('keeps three out of everything but the renderer, and the page out of the game rules', () => {
    expect(hits(code.filter((f) => !f.name.startsWith('src/render/')), /from 'three/)).toEqual([]);
    expect(hits(inside('game'), /\bdocument\b|\bwindow\.\w|from '\.\.\/(render|ui|audio)\//)).toEqual([]);
  });
  it('names colours in the palette only', () => {
    const loose = files.filter((f) => f.name !== 'src/art/palette.ts' && /['"\s:(]#[0-9a-fA-F]{3,8}\b/.test(f.text)).map((f) => f.name);
    expect(loose).toEqual([]);
  });
  it('has no any, no non-null assertions, no double casts', () => {
    expect(hits(code, /:\s*any\b|<any>|as any\b|as unknown as/)).toEqual([]);
    expect(hits(code, /[\w)\]]!(\.|\[|;|,|\))/)).toEqual([]);
  });
  it('runs on frames, not timers', () => {
    expect(hits(code, /setInterval/)).toEqual([]);
    expect(hits(inside('core', 'content', 'game', 'render'), /setTimeout/)).toEqual([]);
  });
  it('talks to no server: only the narrator loads files, and only the ones shipped with the game', () => {
    expect(hits(code, /XMLHttpRequest|WebSocket|sendBeacon|https?:\/\/(?!www\.w3\.org)/)).toEqual([]);
    expect(hits(code, /\bfetch\(/)).toEqual(['src/audio/narrator.ts']);
  });
  it('needs nothing but three at runtime', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    expect(Object.keys(pkg.dependencies)).toEqual(['three']);
  });
});
