#!/bin/sh
set -eu
cd "$(dirname "$0")"
pack=${REVIEW_ART_DIR:-}
files='bulwark facility grit-clinch grit-punch grit-stance grit kika mender protocol striker'
if [ -n "$pack" ]; then
  for asset in $files; do
    if [ ! -s "$pack/$asset.webp" ]; then
      printf 'Missing review-art dependency: %s.webp\n' "$asset" >&2
      exit 1
    fi
  done
fi
mkdir -p dist/assets
rm -rf dist/assets/personnel
cp index.html style.css engine.mjs combat-initiative.mjs candidate-status.mjs candidate-review.mjs held-10.mjs held-6.mjs held-5.mjs held-15.mjs held-14.mjs rig.mjs ready-kits.mjs ui.mjs presentation.mjs review-art.mjs campaign.mjs encounter.mjs shell.mjs shell.css personnel.mjs levels.mjs dist/
cp -R assets/. dist/assets/
rm -rf dist/assets/visual-refinement
if [ -n "$pack" ]; then
  mkdir -p dist/assets/visual-refinement
  for asset in $files; do
    cp "$pack/$asset.webp" dist/assets/visual-refinement/
  done
  printf 'export const hasReviewArt = true;\n' > dist/review-art.mjs
fi

# Standalone private art assets are never required to run code-only tests.
python3 - <<'ARTFLAGS'
from pathlib import Path
import json
p=Path('dist/review-art.mjs'); s=p.read_text().splitlines(); s=[x for x in s if not x.startswith('export const standingArt')]; ids=['kika','grit','protocol','rig','rook','tensile','bastion','title']; available=[x for x in ids if (Path('dist/assets/personnel')/(x+'.webp')).is_file()]; p.write_text('\n'.join(s)+'\nexport const standingArt = '+json.dumps(available)+';\n')
ARTFLAGS
