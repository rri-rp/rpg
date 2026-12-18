# Sprint 01 presentation interface

Muse owns loading screen, HUD, room, choreography and visual effects. Specter/Codex owns combat rules and integration. Branch visual work from sprint-01-integration and review it against this branch, not main. Do not post private references to GitHub.

- engine.mjs owns rules and emits events; ui.mjs is the temporary consumer, style.css the temporary display skin. Outcome must be independent of whether an animation finishes or even renders.
- Commands use stable actor and action IDs. Events carry type, actorId, targetId and, as applicable, actionId, amount or assignedTo. Read approach, impact and return as one visual sequence, not repeated damage calls. Keep independent heal, intercept and deploy signals; preserve visual-only sprint and grappling movement.
- Current hero WebPs are exact previously published reference art, included for review only, not production poses. The inline Commons are distinct temporary shapes. Replace only with cleared art; use stable IDs, consistent foot pivots, matching idle/basic/power canvas bounds, separate drone sprites and separate VFX. Use no unpublished references or private URLs in Git commits.
- First acceptance: approved facility with Kika in an iPhone-width landscape frame; check her active and target marks, projectile and statuses, then a Grit grapple and an independently targetable Protocol deployable. Validate iPhone Safari before declaring mobile acceptance.
