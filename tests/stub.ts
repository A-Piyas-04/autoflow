/**
 * Just enough `document` for Three.js to build every model and texture without a browser.
 * The canvas context swallows whatever is painted on it.
 */
export function stubDocument(): void {
  const context = (): unknown => new Proxy({ measureText: () => ({ width: 9 }), createLinearGradient: () => ({ addColorStop: () => undefined }), createRadialGradient: () => ({ addColorStop: () => undefined }) } as Record<string, unknown>, {
    get: (o, k) => o[String(k)] ?? ((): undefined => undefined),
    set: (o, k, v) => { o[String(k)] = v; return true; },
  });
  const element = (): unknown => ({ width: 0, height: 0, style: {}, getContext: context, addEventListener: () => undefined });
  Object.defineProperty(globalThis, 'document', { value: { createElement: element, createElementNS: element }, writable: true, configurable: true });
}
