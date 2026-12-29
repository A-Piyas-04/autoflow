/** Things agency credits can buy. All optional: no contract ever needs one. */
export type Tech = {
  readonly id: string;
  readonly name: string;
  readonly about: string;
  readonly price: number;
  readonly kind: 'tool' | 'casing' | 'light';
};

export const TECH: readonly Tech[] = [
  { id: 'tier3', name: 'Turbo cores', price: 900, kind: 'tool', about: 'One more upgrade for most machines.' },
  { id: 'replay', name: 'New crowds', price: 500, kind: 'tool', about: 'Replay a level with new customers.' },
  { id: 'casing-moss', name: 'Moss paint', price: 250, kind: 'casing', about: 'Green machines.' },
  { id: 'casing-clay', name: 'Clay paint', price: 250, kind: 'casing', about: 'Terracotta machines.' },
  { id: 'casing-slate', name: 'Slate paint', price: 250, kind: 'casing', about: 'Blue-grey machines.' },
  { id: 'light-dusk', name: 'Evening light', price: 300, kind: 'light', about: 'Low, warm sun.' },
];
export const techById = (id: string): Tech | undefined => TECH.find((t) => t.id === id);
