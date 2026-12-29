/** Small runtime validators. Each returns a fresh, typed copy or throws with the path that failed. */
export type Decoder<T> = (v: unknown, path: string) => T;

export class BadData extends Error {}
const bad = (path: string, want: string): never => {
  throw new BadData(`${path || 'file'}: expected ${want}`);
};

export const num = (min: number, max: number): Decoder<number> => (v, p) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : bad(p, `a number from ${min} to ${max}`);
export const int = (min: number, max: number): Decoder<number> => (v, p) =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : bad(p, `a whole number from ${min} to ${max}`);
export const bool: Decoder<boolean> = (v, p) => (typeof v === 'boolean' ? v : bad(p, 'true or false'));

/** Text is only ever shown with textContent, but control characters have no place in it either. */
export const text = (max: number): Decoder<string> => (v, p) => {
  if (typeof v !== 'string' || v.length > max) return bad(p, `text up to ${max} characters`);
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u2028\u2029]/g, '');
};

export const oneOf = <T extends string | number>(...options: readonly T[]): Decoder<T> => (v, p) =>
  options.find((o) => o === v) ?? bad(p, `one of ${options.join(', ')}`);

export const list = <T>(item: Decoder<T>, max: number): Decoder<T[]> => (v, p) => {
  if (!Array.isArray(v) || v.length > max) return bad(p, `a list of up to ${max}`);
  return v.map((x, i) => item(x, `${p}[${i}]`));
};

export const maybe = <T>(item: Decoder<T>): Decoder<T | null> => (v, p) => (v === null ? null : item(v, p));
/** A missing or damaged optional value falls back instead of failing the whole file. */
export const or = <T>(item: Decoder<T>, fallback: T): Decoder<T> => (v, p) => {
  try {
    return v === undefined ? fallback : item(v, p);
  } catch {
    return fallback;
  }
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const FORBIDDEN = ['__proto__', 'constructor', 'prototype'];

export const record = <T>(item: Decoder<T>, max: number): Decoder<Record<string, T>> => (v, p) => {
  if (!isObj(v)) return bad(p, 'an object');
  const keys = Object.keys(v);
  if (keys.length > max) return bad(p, `up to ${max} entries`);
  const out: Record<string, T> = {};
  for (const k of keys) {
    if (FORBIDDEN.includes(k) || k.length > 120) return bad(p, 'a safe key');
    out[k] = item(v[k], `${p}.${k}`);
  }
  return out;
};

type Shape<T> = { [K in keyof T]: Decoder<T[K]> };
/** Copies only the listed keys, so nothing unexpected rides along. */
export const obj = <T extends object>(shape: Shape<T>): Decoder<T> => (v, p) => {
  if (!isObj(v)) return bad(p, 'an object');
  const out: Partial<T> = {};
  for (const k in shape) out[k] = shape[k](Object.hasOwn(v, k) ? v[k] : undefined, p ? `${p}.${k}` : k);
  return out as T;
};

export const field = (v: unknown, key: string): unknown => (isObj(v) && Object.hasOwn(v, key) ? v[key] : undefined);
export const isObject = isObj;
