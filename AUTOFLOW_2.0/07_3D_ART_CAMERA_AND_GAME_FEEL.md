# 3D art direction and game feel

## Visual language
Miniature industrial diorama: rounded low-poly silhouettes with smooth bevels, matte painted metal, soft plastic, brushed metal accents, subdued roughness variation. Neutral floor with physical sockets and cable channels; no endless neon plane. Use warm ambient key, soft cool fill, subtle contact shadows. Bakery props (crate, oven silhouette) and gym props (locker, equipment silhouette) outside build area. Preserve readability. No real brand logos required; generic app symbols. Use shared material palette from UI doc, differentiate machine families by silhouettes and small labeled accents, not full rainbow bodies.

## Machine motion
Receiver: envelope slides from chute. Extractor: scanning bar reveals data fragment. Filter: gate moves. Classifier: restrained rotating core and directional gate. CRM: drawer opens and stores record. Dispatcher: envelope exits. Buffer: visible stacked tokens and capacity gauge. Balancer: alternating gate. Dedup: overlapping tokens merge with clear discard symbol. Retry: holding loop and timer. Review: stamp/approval. Animations reflect actual job start/complete/fail events; never imply success before ledger records it. At high traffic, represent aggregate count with pooled tokens, not one expensive mesh per message.

## Camera and composition
Orthographic isometric ~45° yaw, ~35° elevation; tune framing based on board. Zoom bounds allow overview and readable port detail. Pan via drag mode/middle mouse/touch, frame all button. Maintain cursor-centered zoom and stable camera when editing. Selection subtle rim, not forced focus. Optional completion reveal skippable; reduced motion static. Avoid excessive empty background; environmental props never obstruct interaction.

## Game juice table
| Action | Feedback |
|---|---|
| Select | subtle lift/outline, soft tick |
| Place | 150–220ms weighty settle, contact shadow, muted clunk |
| Wire | magnetic preview, lock click, brief pulse |
| Disconnect | cable retract, restrained spark |
| Start | staggered power-up ≤600ms, skippable |
| Process | machine motion synchronized to sim state |
| Error | amber/red pulse once, icon and causal message |
| Upgrade | casing swap and brief mechanical animation |
| Win | network illumination, reward motif, optional reveal |

Tokens distinguish lead/support/spam/unknown by shape + label and muted accent. Show extracted address fragment and branching, trace selection isolates relevant path. Use consistent visual density; no flickering or aggressive flashes. Animation interpolation never changes outcomes. Pool particles and geometry; pause effects offscreen. Author assets via existing Blender pipeline or procedural Three.js geometry; GLB optimized, reuse materials, texture atlases. Store asset source and license. No copied reference-game art.

## Performance targets
Provisional target 60 FPS desktop, 30 FPS on modest mobile; adapt pixel ratio (cap ~1.5 mobile), shadows, particles and antialiasing. Instancing for tiles/tokens, shared geometry, dispose resources on scene exit, avoid per-frame allocations. Keep initial compressed transfer modest (target <5MB excluding optional music); measure actual. WebGL context loss pauses and restores saved graph or offers safe reload. Do not degrade simulation correctness in low-quality mode.
