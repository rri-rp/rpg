# OUTLIERS RPG

One shared web-first game. Sprint 01 is a fixed-position 3v4 training encounter. Start in `sprint-01-integration`; see [Sprint work order](docs/SPRINT-01.md) and [presentation interface](docs/PRESENTATION.md).

```sh
node --test engine.test.mjs
sh build.sh
python3 -m http.server 8080 --directory dist
```

Open localhost:8080. In landscape, select an action, then a highlighted target. Use Restart for a fresh encounter. No dependencies or external runtime assets are required. Energy tuning and artwork are temporary review values, not release decisions. Do not deploy publicly from this branch.

### Review candidate and artwork

This branch reconciles the Level One combat presentation from private source
`27610f05e4a862e3097a6cb5106dd33dab1cba8f` onto the shared game. The engine
and approved kits are unchanged. Use `node --test *.test.mjs` for engine
and presentation tests.

`sh build.sh` uses the existing development art. For an authorized local
review with the ten original WebPs, run
`REVIEW_ART_DIR=/absolute/path/to/approved-review-pack sh build.sh`.
The source pack is intentionally not tracked in GitHub. Keep it outside
this checkout; never publish the review-art build or its generated `dist/`
without Director approval. A normal build removes any previous art-pack
copy from `dist/`. The existing private review retains the original
illustrated facility, sprites and Grit poses.

### Mechanics and personnel review (draft)
This branch adds isolated mechanics fixtures for approved working kits and a chapter shell (Home, Personnel, Operations). The default 3v4 Level One is unchanged. The review mode allows any three of seven implemented personnel. Checkmate is encounter-gated and disabled in normal review. Final art and numeric tuning are excluded. Remaining personnel and operations in this public codebase are **neutral placeholders**; authorized private review uses replacement `personnel.mjs` and `levels.mjs` data from the shared production exchange. Do not commit the private overlay, source records, artwork or packaged build to this public repository. No production release authorized.
Run `node --test *.test.mjs`, then `sh build.sh` and local HTTP server as above. Independent rendered/mobile QA remains required.

### Field Assignment revision
The Chapter One staging shell uses a standing lineup, explicit preview/confirm replacement, and a compact operation selector. Approved working kits were checked and source-bound defects tested. Public source uses neutral held-roster and operation labels; private review art/standing cutouts are excluded. The build auto-detects available local personnel WebPs in assets/personnel. The existing Sprint 01 GitHub Pages review remains unchanged; no merged or production-ready claim.
