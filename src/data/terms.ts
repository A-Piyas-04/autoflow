export type Term = { id: string; label: string; real: string; tip: string; blurb: string };

/** Tooltip copy is spec section 13, verbatim: nine words at most, shown once ever. */
export const TERMS: readonly Term[] = [
  { id: 'agent', label: 'AGENT', real: 'AI Agent', tip: 'Reads the message and pulls out what matters.',
    blurb: 'A model that reads an incoming message and decides what matters in it.' },
  { id: 'cabinet', label: 'CABINET', real: 'CRM', tip: 'Remembers the customer. This is a CRM.',
    blurb: 'The system of record for customers. Every automation eventually writes to one.' },
  { id: 'gate', label: 'GATE', real: 'Filter / Condition', tip: 'Sorts by condition. One way or the other.',
    blurb: 'A condition in the flow. Matching items go one way, everything else goes the other.' },
  { id: 'library', label: 'LIBRARY', real: 'RAG', tip: 'Looks things up in the business documents.',
    blurb: 'Retrieval: the model looks an answer up in your documents instead of guessing.' },
  { id: 'clock', label: 'CLOCK', real: 'Delay / Scheduler', tip: 'Waits, then releases. A scheduler.',
    blurb: 'A delay or a schedule. Holds work until the right moment, and drains a backlog.' },
  { id: 'desk', label: 'DESK', real: 'Human review', tip: 'A person checks the uncertain ones.',
    blurb: 'Human in the loop. The uncertain cases get a person before they go out.' },
  { id: 'dispatcher', label: 'DISPATCHER', real: 'Action / API', tip: 'Sends it out. This is an API call.',
    blurb: 'The action at the end: an API call that actually sends, books or charges.' },
  { id: 'bin', label: 'BIN', real: 'Discard', tip: 'Throw it away. Nothing to automate here.',
    blurb: 'Not everything deserves a workflow. Dropping work is a design decision.' },
  { id: 'trigger', label: 'INLET', real: 'Trigger', tip: 'Where the work arrives from.',
    blurb: 'The event that starts a run: a form, an email, a webhook, a schedule.' },
  { id: 'retry', label: 'GLITCH', real: 'Retry / Debug', tip: 'Something broke. Fix it while it runs.',
    blurb: 'Real automations drift and fail. Watching and repairing them is most of the job.' },
];

const BY_ID = new Map<string, Term>(TERMS.map((t) => [t.id, t]));
export const term = (id: string): Term | undefined => BY_ID.get(id);
