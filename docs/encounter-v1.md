# Encounter setup v1 (#45)
Public schema, read-only after validation:
```js
{version:1,mode:'training',levelId:null,sceneId:'training-facility',objectiveId:'elimination',
 heroIds:['kika'],opponents:[{id:'striker1',archetype:'striker'}],seed:1831565813,rules:{}}
{version:1,mode:'campaign',levelId:1,sceneId:'training-facility',objectiveId:'elimination',
 heroIds:['kika','grit','protocol'],opponents:[{id:'striker1',archetype:'striker'},
 {id:'bulwark',archetype:'bulwark'},{id:'striker2',archetype:'striker'},{id:'mender',archetype:'mender'}],seed:1831565813,rules:{}}
```
Use encounter.mjs validateEncounter / campaignEncounter / trainingEncounter / createEncounterBattle. The registry rejects anything other than installed facility & elimination, currently only empty training rules. 1–4 separately validated for Training; L01 remains exactly three allies / four legacy enemies. Training slot IDs are archetype names with optional 1–4 suffix. Mode and eligible forms are server-independent deterministic validation; no client opt-in flag. Campaign factory/replays unchanged; Training selects real existing engine rows and stores original slots. Training seed is explicit; campaign seed is fixed. Training UI intentionally exposes only one fighter / Striker pending #46/#47. Larger formation rendering and reusable scene catalog are Codex responsibilities.
Shell owns run gate and UI dispatch:
- outliers:launch detail = {spec,runId} (validated before state mutation).
- outliers:restart request resets exact setup with a new runId; UI cancels pending waits and stale epoch callbacks.
- outliers:level-result detail = {runId,mode,levelId,outcome,koHeroIds}; consume once if matches active run, persist only campaign.
- outliers:leave invalidates run and animations.
Only campaign launch persists personnel; Training selection remains transient. No campaign reward, KO absence, level two unlock or other unapproved progression. #50 private fixture will extend after #49.
