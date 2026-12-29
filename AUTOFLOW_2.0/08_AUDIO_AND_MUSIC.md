# Sound identity and adaptive score

Use warm ambient synth, soft industrial texture, tactile mechanical clicks. Avoid harsh cyberpunk alarms, loud constant hum or cinematic bombast. Existing procedural effects are useful starting material. Compose original loops or bundle appropriately licensed audio; record source/license. No external audio service. Web Audio API with master, music, SFX and ambience gain buses. Initialize/resume on user gesture; silent fallback if blocked. Save settings; independent mute and sliders. Pause/suspend on hidden tab; resume without burst.

| Cue | Direction |
|---|---|
| Hover/select | quiet short tick, rate limited |
| Placement | low mechanical clunk |
| Cable connect | magnetic snap |
| Processing | short soft pulse, machine-specific timbre |
| CRM | drawer latch |
| Queue warning | restrained rhythmic signal, cooldown |
| Failure | short glitch, no loud repetition |
| Delivery | gentle harmonic tick |
| Upgrade | layered rising mechanical tone |
| Victory | warm musical resolution |

Adaptive score uses aligned loops: build ambient, operate rhythmic layer, overload subtle tension, resolution motif. Crossfade 0.5–2s; hysteresis prevents switching every tick. Schedule on audio clock, not renderer. Cap voices (e.g. 8 simultaneous SFX), prioritize player actions and alerts, aggregate repeated packet sounds (per-machine cooldown ~150ms). Compress/limit master to avoid clipping; default music ~35%, SFX ~60%, master ~70% subject to listening tests. Never rely on audio alone; equivalent visual status. Reduced motion does not imply mute. Provide quiet mode and preview sliders. Validate browser autoplay, mute, background tab, repeated scene changes and high traffic; no leaked oscillators or duplicated music loops.
