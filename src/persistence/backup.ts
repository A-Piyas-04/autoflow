import { BadData, field } from './check';
import { parseSave } from './migrate';
import { LIMITS, blueprint } from './schema';
import type { Blueprint, SaveEnvelope } from './schema';

export const MAX_FILE = 2 * 1024 * 1024;

const two = (n: number): string => String(n).padStart(2, '0');
export const stampName = (d: Date): string => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`;
export const backupName = (d: Date): string => `AUTOFLOW-save-${stampName(d)}.autoflow.json`;

/** Hands a file to the browser's download. Whether the person keeps it, we cannot know. */
export function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  // Revoking at once can cancel the download in some browsers.
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export type Picked = { ok: true; env: SaveEnvelope } | { ok: false; why: string };

/** Reads a chosen backup without touching the current game. */
export function readBackup(size: number, text: string): Picked {
  if (size > MAX_FILE) return { ok: false, why: 'This file is larger than 2 MB, so it is not an AUTOFLOW save.' };
  const got = parseSave(text);
  return got.ok ? { ok: true, env: got.env } : { ok: false, why: got.why };
}

export const blueprintFile = (b: Blueprint): string => JSON.stringify({ format: 'autoflow-blueprint', schemaVersion: 1, blueprint: b }, null, 1);

export function readBlueprint(size: number, text: string): { ok: true; blueprint: Blueprint } | { ok: false; why: string } {
  if (size > MAX_FILE) return { ok: false, why: 'This file is too large to be a blueprint.' };
  try {
    const raw: unknown = JSON.parse(text);
    if (field(raw, 'format') !== 'autoflow-blueprint') {
      return { ok: false, why: field(raw, 'format') === 'autoflow-save' ? 'This is a full save. Import it in Settings, under Save & Backup.' : 'This is not an AUTOFLOW blueprint.' };
    }
    if (field(raw, 'schemaVersion') !== 1) return { ok: false, why: 'This blueprint comes from a newer version of AUTOFLOW.' };
    return { ok: true, blueprint: blueprint(field(raw, 'blueprint'), 'blueprint') };
  } catch (err) {
    return { ok: false, why: err instanceof BadData ? `The blueprint is damaged (${err.message}).` : 'The file is not valid JSON.' };
  }
}

/** Opens the system file picker and gives back the text of what was chosen. */
export function pickFile(accept: string, done: (size: number, text: string) => void, failed: () => void): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE) {
      done(file.size, '');
      return;
    }
    file.text().then((text) => done(file.size, text), failed);
  });
  input.click();
}

export const cleanName = (raw: string, fallback: string): string => {
  const s = raw.replace(/\s+/g, ' ').trim().slice(0, LIMITS.name);
  return s || fallback;
};
