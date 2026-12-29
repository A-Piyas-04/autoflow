/** Things agency credits can buy. All optional: no contract ever needs one. */
export type Tech = {
  readonly id: string;
  readonly name: string;
  readonly about: string;
  readonly price: number;
  readonly kind: 'tool' | 'casing' | 'light';
};

export const TECH: readonly Tech[] = [
  { id: 'tier3', name: 'Tier III cores', price: 900, kind: 'tool', about: 'Machines with three tiers can be raised to the last one. Four times the speed, twice the running cost.' },
  { id: 'replay', name: 'Shift simulator', price: 500, kind: 'tool', about: 'Replay a finished contract with a different crowd. Same rules, new customers, no record at stake.' },
  { id: 'casing-moss', name: 'Moss casings', price: 250, kind: 'casing', about: 'Soft green paint for every machine.' },
  { id: 'casing-clay', name: 'Clay casings', price: 250, kind: 'casing', about: 'Warm terracotta paint for every machine.' },
  { id: 'casing-slate', name: 'Slate casings', price: 250, kind: 'casing', about: 'Cool blue-grey paint for every machine.' },
  { id: 'light-dusk', name: 'Evening light', price: 300, kind: 'light', about: 'Low, warm sun through the workshop window.' },
];
export const techById = (id: string): Tech | undefined => TECH.find((t) => t.id === id);
