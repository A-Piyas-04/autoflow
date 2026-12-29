# AUTOFLOW 2.0 | Master rebuild instructions

## Mission
Rebuild the existing game into a single-player automation engineering and management simulation. Preserve its educational authenticity but make play intrinsically rewarding. This specification supersedes conflicting legacy design decisions. Do not merely restyle the old seven puzzles.

## Instructions for the coding agent
Read every numbered document before editing. Inspect actual repository, package manifests, tests, asset pipeline and git status. The supplied overview describes commit `383aa02` as TypeScript/Vite/Three.js; verify rather than assuming Next.js or Godot. Godot is not a requirement. Keep the current engine unless concrete technical evidence justifies migration. Create a rebuild branch from the current working branch; do not overwrite unrelated user changes. Preserve old saves and useful engine tests. Build new systems alongside legacy code where beneficial; replace obsolete code once parity is established. No external service, login, API key, database or live email integration. All business data is fictional and simulated.

## Required reading order
01 vision and audit; 02 simulation; 03 machines and building; 04 campaign and narrative; 05 economy and scoring; 06 UI and UX; 07 art and animation; 08 audio; 09 persistence; 10 architecture and deployment; 11 implementation and QA; 12 mission specifications; 13 references.

## Non-negotiable release requirements
- Campaign with seven redesigned missions, agency hub, sandbox, persistent blueprints, meaningful budgets and multiple valid solutions.
- Deterministic simulation with queues, capacities, traffic waves, retry and deduplication; no fake animations pretending to simulate actual rules.
- Entire interface redesigned, no generic neon glass dashboard. UI must remain legible and keyboard/touch accessible.
- Browser-local autosave and downloadable, restorable JSON backup including current workspace and progression; no network dependency for save.
- No forced failure, first-run penalty, compulsory grinding, or arbitrary loss of progress.
- Run tests and production build; report real results, limitations and changed files. Never claim implementation complete if placeholder controls or unimplemented mission logic remain.

## Work order
Deliver one fully playable Morning Rush vertical slice (simulation, building, UI, sound, save). Validate it, then reuse its systems for the remaining missions. Treat later crisis mode, editor and advanced campaign as stretch scope, not a reason to leave primary features unfinished. Tune values in data, not scattered constants. Document decisions. Do not stop at producing another planning document.

## Copy-paste execution prompt
> Read the entire AUTOFLOW 2.0 rebuild kit. Audit the existing repository, then implement the specifications in dependency order. Reuse working code where appropriate and replace legacy systems where necessary. Prioritize real, enjoyable gameplay and the complete visual/UI redesign. Implement local-only persistence, portable backup and static Vercel deployment. Run automated tests and production build, manually exercise all core flows, fix regressions, and report any remaining limitations. Do not introduce external backend services or leave fake functionality.
