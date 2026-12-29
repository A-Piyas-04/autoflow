# Machine catalogue and construction

## Existing parts, redesigned
Gmail, WhatsApp, Telegram and Web Form are fixed sources; Gmail/form carry address, others require extraction or follow-up. Find Email retains known address if no valid new address. Has Email routes yes/no. AI Sorter routes lead/support/spam/uncertain using deterministic simulated classifier, never an actual LLM. Send Email requires valid address; Save CRM requires address and stores contact; Alert Team accepts support; Auto-Reply replies on source channel. Each action exposes success/failure where meaningful. Preserve plain names and real automation explanations in optional tooltips.

| New machine | Function | Design trade-off |
|---|---|---|
| Keyword filter | Configurable deterministic rules | Cheap, misses ambiguous cases |
| Sender blacklist | Known senders only | Fast, incomplete coverage |
| Buffer | Finite queue, configurable size | Space and cost; no extra throughput |
| Load balancer | Round robin or shortest queue | Enables parallel capacity |
| Duplicate shield | Event ID cache with bounded TTL | Memory/credits, finite retention |
| Retry engine | Bounded retry for transient failures | More delay and load |
| Priority router | VIP/support before ordinary work | Possible starvation; aging |
| Review station | Resolve uncertainty | Slow, expensive |
| Rate limiter | Token bucket | Protects service, adds queueing |
| Delay module | Scheduled release | Latency |
| Cache | Reuse safe classification results | TTL and stale results |
| Batch processor | Group compatible records | Wait for batch/timeout |
| Memory vault | Correlated conversation state | Expiry and capacity |
| Aggregator | Join related events | Missing inputs/timeouts |

Implement first four core infrastructure additions (buffer, load balancer, duplicate shield, retry) plus filter alternatives; priority/review/memory as campaign needs. Remaining advanced machines optional after core acceptance; never show unavailable machines as functional.

## Placement and wiring
Start 6×4 but permit expansion to 10×8 within contract bounds. Snap to sockets, ghost preview valid/invalid, occupied tiles blocked. Machine footprints initially 1×1. Camera orthographic pan and zoom; rotate only if ports and footprint remain consistent. Click tray then tile, or drag; touch tap-select then tap-place. Ports explicit directional arrows, readable labels, magnetic snap, preview path, cancel with Esc. No silent reverse wiring. Fanout preview explains copies. Cable routing avoids machine footprints visually; crossings use bridge or lane separation. Select edge independently, delete with confirmation only for destructive multi-selection. Undo/redo for graph edits (command stack, 50 entries); duplicate, move, rotate, delete, refund rules in economy doc. Keyboard alternative: focus port, Enter select, focus destination, Enter connect. No hover-only information.

## Configuration and upgrade
Inspector tabs Overview/Configure/Trace. Expose service time, capacity, queue, cost, port labels, relevant settings. Validate numeric limits. Upgrade preview shows cost and measured capacity delta; tier I remains cheap and useful. Tier II classifier 60/min, III 120/min as provisional values; higher operating cost and footprint/budget trade-off. Upgrade only paused; preserve or safely requeue jobs. Tooltips explain actual game rules and distinguish simplified simulation from real software.

## Controls
Space run/pause outside inputs; P pause, Escape cancel/back, Delete remove selection, Ctrl/Cmd+Z undo, Shift+Ctrl/Cmd+Z redo, F frame board, R rotate if enabled, M mute; number keys select visible tray slots. Touch pinch zoom, two-finger pan or explicit pan mode; touch wiring uses tap endpoints. Accessible DOM equivalents for canvas selection and operations. No stale shortcuts (legacy R/C cleanup).
