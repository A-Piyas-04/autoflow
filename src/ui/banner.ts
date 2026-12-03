export const BANNER_MS = 1200;
export const TIP_MS = 1600;

export type BannerState = { left: number; title: string; sub: string };
export type Tip = { left: number; text: string; cell: number };

export const newBanner = (): BannerState => ({ left: 0, title: '', sub: '' });

export function showBanner(b: BannerState, title: string, sub: string): void {
  b.left = BANNER_MS;
  b.title = title;
  b.sub = sub;
}
