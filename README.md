# OUTLIERS RPG

One shared web-first game. Sprint 01 is a fixed-position 3v4 training encounter. Start in `sprint-01-integration`; see [Sprint work order](docs/SPRINT-01.md) and [presentation interface](docs/PRESENTATION.md).

```sh
node --test engine.test.mjs
sh build.sh
python3 -m http.server 8080 --directory dist
```

Open localhost:8080. In landscape, select an action, then a highlighted target. Use Restart for a fresh encounter. No dependencies or external runtime assets are required. Energy tuning and artwork are temporary review values, not release decisions. Do not deploy publicly from this branch.
