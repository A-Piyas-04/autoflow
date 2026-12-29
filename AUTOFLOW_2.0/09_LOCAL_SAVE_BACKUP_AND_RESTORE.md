# Browser-only persistence and portable saves

## Contract
Use localStorage for compact JSON state. No accounts, backend, Supabase, database service or cloud sync. Storage is origin/browser/profile specific; clearing site data, private mode or eviction may remove it. Clearing browsing history alone does not always clear storage. Vercel preview and production origins have separate saves. Provide portable backup across origins/devices. Use `.autoflow.json` file (UTF-8 JSON, MIME application/json), not Markdown or opaque binary.

## Schema
```ts
interface SaveEnvelope {
  format: 'autoflow-save';
  schemaVersion: number;
  gameVersion: string;
  savedAt: string; // ISO timestamp, not simulation clock
  revision: number;
  data: {
    settings: Settings;
    campaign: { completed: Record<string, MissionResult>; unlocked: string[]; credits: number; reputation: number; rewardIds: string[]; };
    activeContract: ContractCheckpoint | null;
    blueprints: Blueprint[];
    sandboxWorkspaces: Workspace[];
    tutorials: Record<string, boolean>;
  };
}
```
Define concrete runtime schemas for nested graph, machine config, results, checkpoint and settings; no unchecked casting. Include graph positions, wires, tiers/config, active contract ID/revision, budget, seed, state of deterministic scheduler (clock, PRNG, queue, active jobs, pending events, root trackers, action/idempotency ledgers, client state), bounded trace history and camera preferences. Save during operation only at atomic tick boundary; restore paused. If full checkpoint incompatible after update, preserve graph, restart operation from safe pre-run checkpoint with explicit warning; never double grant rewards. Exclude textures/audio, real personal data, secrets and unbounded logs. Blueprint export separate format `autoflow-blueprint` with graph only; never masquerade as full backup.

## Storage keys and reliability
`autoflow.save.v2`, `autoflow.save.previous`, optional pending key. Single canonical serialized envelope commits with one setItem; keep previous validated snapshot best-effort. Debounce edits 400–800ms, immediate save after rewards, mission transition, settings/reset/import and pause; periodic checkpoint every 10–15 seconds during run and flush on visibilitychange/pagehide (not only beforeunload). Save UI shows Saving/Saved locally/Not saved. Catch SecurityError/QuotaExceededError; continue in memory, keep last valid save, offer immediate export. Target <1MB compact save, bounded histories and workspace counts; do not rely on a universal quota. Validate previous fallback and show recovery banner. Avoid multiple tabs overwriting: listen for storage events, use revision + writer ID, detect conflict before write, prompt reload or export own copy; do not pretend localStorage is transactional across tabs. Prefer single active writer, warn when another tab writes.

## Export/import user flow
Settings > Save & Backup and title/hub shortcuts. Export serializes latest in-memory validated checkpoint, Blob, object URL, download `AUTOFLOW-save-YYYY-MM-DD-HHmm.autoflow.json`, revoke URL after download. Show backup date and recommend periodic download; download initiation is not proof user kept file. Import via file picker, maximum 2MB initial safety limit (adjust consistently with export limits). Read text, parse JSON in try/catch, verify format/version, finite nonnegative numbers, ID uniqueness, valid types/ports, graph bounds, array limits, known mission IDs, ledger invariants and safe strings. No eval, HTML injection, arbitrary URL fetch or unsafe object merges. Reject future schema with clear update guidance. Migrate older supported schema via pure migration chain then revalidate. Preview saved date, missions, credits, workspace count; confirm replacement, offer export existing progress first. Apply only after complete validation, keep old state if storage commit fails (or explicit in-memory session). Restore paused and route to hub/resume. Never merge currencies or reward histories automatically. Reset requires explicit confirmation, removes game keys only, preserves settings optionally; do not call localStorage.clear().

## Legacy migration
Inspect actual old storage key and shape; map solved request IDs, best stars to legacy achievement metadata (do not invent performance metrics), settings, unlocks. Seed agency rewards consistently exactly once, no lost progress. Old half-built boards were not persisted, cannot recover them. Keep backup until successful migration. New campaign revision can offer replay without locking already earned access.

## Acceptance tests
Round-trip export/import after a completed mission and mid-run, including queues and dedup ledger; clear site data and recover; reload during building and paused run; malformed JSON, wrong format, future version, oversized file, invalid edges, duplicate IDs, quota/security errors, corrupt current save with previous fallback, cancel import, multiple tabs, origin change, repeated import/replay without duplicate reward. Confirm no network calls for save, no raw HTML rendered from imported labels, and export works even when storage is unavailable.
