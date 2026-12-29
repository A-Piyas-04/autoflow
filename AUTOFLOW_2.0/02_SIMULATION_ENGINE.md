# Deterministic living simulation

## Model
Separate pure simulation from renderer and UI. State contains graph, simulated clock, event queue, machines, pending jobs, packets, business state, ledger and traces. Use integer milliseconds and seeded PRNG. Stable event ordering `(time, priority, sequence)`; never use wall-clock time for grading. Fixed tick (e.g. 50ms) or discrete event scheduler; rendering interpolates independently. Cap catch-up work and pause on hidden tab. Same seed and edit schedule must yield identical outcomes at all playback speeds.

```ts
type Packet = { id:string; rootId:string; eventId:string; correlationId:string; source:string; kind:'lead'|'support'|'spam'|'unknown'; email?:string; priority:number; bornAt:number; hops:number; payload:Record<string,string> };
type Machine = { id:string; type:string; tier:number; x:number; y:number; rotation:number; config:Record<string,unknown> };
type Edge = { id:string; from:string; port:string; to:string; input:string };
```
Ground truth belongs to scenario grader, never player classifier input. Preserve root identity across fanout; branch instances have distinct IDs. Track all descendants and terminal outcomes. Keep event IDs stable across retries and duplicate webhooks.

## Processing
Each machine has service time, concurrent worker count, finite input capacity, operating cost and typed output ports. Jobs transition queued → processing → completed/failed. FIFO default; priority router may use stable priority ordering. On full downstream queue, hold completed job and show blocked output; source backlog is bounded, overflow visible and graded. Never silently discard critical packets. Explicit spam drop terminal is permitted. Empty required port causes unresolved output. Fanout is explicit, copies immutable payload and tracks required side effects. Multiple inputs merge safely; multiple outputs use labeled ports. Reject duplicate edges, invalid ports, trigger input and self links. Reject cycles except controlled retry internal to machine; legacy cycles flagged. Cap hops, packet counts and event queue; surface meaningful simulation safety errors.

| Machine | Initial service time | Nominal capacity / min (1 worker) |
|---|---:|---:|
| Extractor | 500ms | 120 |
| Filter | 200ms | 300 |
| AI Classifier | 2000ms | 30 |
| Dispatcher | 1000ms | 60 |
| CRM | 1500ms | 40 |
| Review | 5000ms | 12 |

Illustrative tuning only. Throughput = workers × 60000/serviceMs. At 60 arrivals/min, one classifier at 30/min accumulates 30/min; two stabilize only at ideal load, so leave headroom. Buffer delays overload, does not create capacity. Report actual throughput over a sliding simulated window, mean/p95 latency and queue counts. Show warming-up status for insufficient samples.

## Modes
Build: paused, free undo/redo. Test: small labeled sample, immediate accelerated results, no campaign charges. Operate: finite seeded waves with visible upcoming demand, pause/step/1×/2×/4× and optional fast-forward. Structural edits during run require pause; preserve jobs for unaffected machines; show confirmation for edits affecting active jobs, requeue safely or restart operation checkpoint without charge. Never let editing erase side effects. Separate test and scored operation ledgers. No offline traffic progression.

## Events and recovery
Flash sale: rate multiplier; rate limit: service token budget; CRM outage: temporary failed writes; duplicate webhook: repeated event ID; classifier uncertainty: confidence below configured threshold routes to review; email outage: transient failure; VIP: priority; spam surge: changed mix. Telegraph event and duration where appropriate. Retry bounded exponential delay with seeded jitter, max attempts and dead-letter route; retry only transient errors. Dedup keyed by event ID and action scope; idempotency ledger ensures retry does not duplicate external effect. CRM upsert by normalized contact key is distinct from per-event dedup. Recovery must be possible with unlocked tools. Test seed is fixed; optional challenge seeds vary and are shared across compared scores.

## Diagnostics
Per-packet trace records machine, port, sim time, queue wait, action, outcome, reason and parent branch. Provide filters and injection of synthetic test packets. Trace inspector highlights path without changing camera automatically. Limit retained historical events (e.g. 5000) while retaining aggregate counts and active traces. Show first causal failure and suggested concept, not exact wiring.
