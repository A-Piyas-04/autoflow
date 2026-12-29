/** Shared vocabulary of the simulation. Plain data only: every type here survives JSON. */

export type Channel = 'gmail' | 'whatsapp' | 'telegram' | 'form';
export type Intent = 'lead' | 'support' | 'spam';
/** A side effect in the outside world, written to the ledger exactly when it happens. */
export type Effect = 'email' | 'crm' | 'alert' | 'reply';

export type MachineType =
  | Channel
  | 'extract' | 'check' | 'filter' | 'blacklist' | 'classify' | 'review'
  | 'email' | 'crm' | 'alert' | 'reply'
  | 'buffer' | 'balance' | 'dedup' | 'retry' | 'priority' | 'limiter' | 'memory';

export type PortId =
  | 'out' | 'yes' | 'no' | 'match' | 'maybe' | 'clear' | 'blocked'
  | 'lead' | 'support' | 'spam' | 'unsure'
  | 'ok' | 'failed' | 'a' | 'b' | 'c' | 'first' | 'again' | 'dead';

export type ConfigValue = number | string | string[];
export type Config = Record<string, ConfigValue>;

export type Machine = {
  id: number;
  type: MachineType;
  tier: number;
  x: number;
  y: number;
  /** Quarter turns: which side the inputs and exits face. */
  rot: number;
  cfg: Config;
  /** The client's own equipment: it cannot be removed. */
  fixed: boolean;
  /** Tier this machine came with for free; 0 means the player bought it. */
  base: number;
};

export type Edge = { id: number; from: number; port: PortId; to: number };

export type Graph = {
  nextId: number;
  /** Index into FLOOR_SIZES, and the size the contract started with. */
  floor: number;
  baseFloor: number;
  machines: Machine[];
  edges: Edge[];
};

/** One incoming message as the outside world sent it. Never mutated. */
export type Msg = {
  readonly id: number;
  /** The customer's case: every effect is judged against it. */
  readonly root: number;
  /** Webhook event id: a duplicate delivery repeats it. */
  readonly event: string;
  /** Conversation: later messages from the same person share it. */
  readonly corr: string;
  readonly channel: Channel;
  readonly name: string;
  readonly from: string;
  readonly text: string;
  /** Address the channel itself carries (Gmail, web form). */
  readonly sender: string | null;
  /** Address typed in the text. */
  readonly typed: string | null;
  /** Ground truth. Only the grader and a human reviewer may read it. */
  readonly intent: Intent;
  /** Arrival in simulated ms, or null when it waits for our question first. */
  readonly at: number | null;
  /** For answers: ms between our question and the customer's reply. */
  readonly delay: number;
};

/** An effect a case needs exactly once, and how soon a happy customer expects it. */
export type Need = { readonly effect: Effect; readonly within: number; readonly msg: number };

export type CaseDef = {
  readonly root: number;
  readonly name: string;
  readonly channel: Channel;
  readonly intent: Intent;
  readonly needs: readonly Need[];
  readonly msgs: readonly number[];
};

export type ServiceEvent = {
  readonly kind: 'outage' | 'throttle' | 'surge' | 'spamwave';
  readonly service: Effect | null;
  readonly from: number;
  readonly to: number;
  /** Throttle: accepted calls per minute. */
  readonly limit: number;
  readonly label: string;
};

export type Demand = { readonly label: string; readonly ms: number; readonly perMin: number };

export type Scenario = {
  readonly seed: number;
  readonly msgs: readonly Msg[];
  readonly cases: readonly CaseDef[];
  readonly events: readonly ServiceEvent[];
  readonly demand: readonly Demand[];
  /** The operation must have drained by now, in simulated ms. */
  readonly hardStop: number;
};

export type Fault = { kind: 'transient' | 'permanent'; action: Effect; why: string };

/** One travelling copy of a message plus what the workflow has learned about it. */
export type Packet = {
  id: number;
  msg: number;
  parent: number;
  email: string | null;
  label: Intent | null;
  conf: number;
  hops: number;
  err: Fault | null;
};

export type Queued = { p: Packet; at: number };
export type Job = {
  p: Packet;
  start: number;
  doneAt: number;
  tries: number;
  /** Null while working; then the copies still waiting for room downstream. */
  out: { edge: number; p: Packet }[] | null;
};

export type MState = {
  q: Queued[];
  jobs: Job[];
  /** Packets on wires heading here: they hold a reserved queue slot. */
  inbound: number;
  /** Rate limiter: earliest next release. Balancer: next exit. */
  gate: number;
  turn: number;
  /** Duplicate shield and conversation memory. */
  mem: Record<string, { at: number; email: string | null }>;
  done: number;
  failed: number;
  busy: number;
  waitSum: number;
  peak: number;
  cost: number;
  /** Completion times inside the sliding window. */
  recent: number[];
  blocked: boolean;
};

export type Transit = { edge: number; p: Packet; from: number; at: number };

export type LedgerEntry = {
  t: number; effect: Effect; root: number; machine: number; packet: number; msg: number; to: string;
  /** False when it was not wanted (forbidden or repeated). */
  wanted: boolean;
};

export type EndPoint = { machine: number; port: PortId | null; t: number; why: string };

export type CaseState = {
  live: number;
  arrived: number;
  counts: Record<Effect, number>;
  first: Record<Effect, number>;
  ends: EndPoint[];
  /** Where this case was first copied to more than one wire. */
  split: { machine: number; port: PortId; t: number } | null;
  lost: string | null;
  answered: boolean;
};

export type TraceRow = {
  t: number; packet: number; parent: number; root: number; machine: number;
  port: PortId | null; wait: number; note: string; bad: boolean;
};

export type Sample = { t: number; queue: number; done: number; arrived: number };

export type SimState = {
  now: number;
  rng: number;
  nextPacket: number;
  nextMsg: number;
  /** Answers on their way: message index and arrival time. */
  pending: { msg: number; at: number }[];
  machines: Record<string, MState>;
  transit: Transit[];
  cases: CaseState[];
  /** When each message really arrived, by message index; -1 until it has. */
  times: number[];
  ledger: LedgerEntry[];
  trace: TraceRow[];
  samples: Sample[];
  /** Recent accepted calls per throttled service. */
  calls: number[];
  peakCapital: number;
  over: 'drained' | 'timeout' | null;
};

/** What just happened, for the renderer, the audio and the HUD. Never read by the rules. */
export type SimEvent =
  | { k: 'arrive' | 'start' | 'done' | 'fail' | 'split'; machine: number; note: string; port: PortId | null }
  | { k: 'effect'; machine: number; effect: Effect; wanted: boolean; root: number }
  | { k: 'lost'; machine: number; root: number }
  | { k: 'service'; on: boolean; label: string }
  | { k: 'over'; how: 'drained' | 'timeout' };
