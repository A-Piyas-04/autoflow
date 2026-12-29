import type { MachineType, PortId } from '../core/types';

/** One small thing to do. It is finished by being done, in any way that works. */
export type Step =
  | { readonly do: 'place'; readonly type: MachineType; readonly at: readonly [number, number]; readonly say: string }
  | { readonly do: 'wire'; readonly from: MachineType; readonly port: PortId; readonly to: MachineType; readonly say: string }
  | { readonly do: 'test'; readonly say: string }
  | { readonly do: 'open'; readonly say: string };

/**
 * The first two contracts are played hand in hand: one step at a time, and only the parts a
 * step needs are on the shelf. From the third on the player is on their own. Stars mark a name.
 */
export const LESSONS: Readonly<Record<string, readonly Step[]>> = {
  'bakery-1': [
    { do: 'place', type: 'email', at: [2, 1], say: 'Drag *Send Email* onto the floor.' },
    { do: 'wire', from: 'gmail', port: 'out', to: 'email', say: 'Now pull a wire from *Gmail* to *Send Email*.' },
    { do: 'open', say: 'It works! Open the shop.' },
  ],
  'bakery-2': [
    { do: 'place', type: 'extract', at: [1, 1], say: 'This one spots an address in a chat.' },
    { do: 'wire', from: 'whatsapp', port: 'out', to: 'extract', say: 'Feed it from *WhatsApp*.' },
    { do: 'place', type: 'check', at: [2, 1], say: 'Found one, or not? This splits them.' },
    { do: 'wire', from: 'extract', port: 'out', to: 'check', say: 'Connect them.' },
    { do: 'place', type: 'email', at: [4, 0], say: 'Has an address: welcome them.' },
    { do: 'wire', from: 'check', port: 'yes', to: 'email', say: '*yes* goes to *Send Email*.' },
    { do: 'place', type: 'reply', at: [4, 2], say: 'Has none: ask for it.' },
    { do: 'wire', from: 'check', port: 'no', to: 'reply', say: '*no* goes to *Auto-Reply*.' },
    { do: 'test', say: 'Try it first. Tests are free.' },
    { do: 'open', say: 'Everyone got an answer. Open up!' },
  ],
};
