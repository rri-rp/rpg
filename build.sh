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
cp index.html style.css engine.mjs rig.mjs ready-kits.mjs ui.mjs presentation.mjs review-art.mjs campaign.mjs shell.mjs shell.css personnel.mjs levels.mjs dist/
cp -R assets/. dist/assets/
rm -rf dist/assets/visual-refinement
if [ -n "$pack" ]; then
  mkdir -p dist/assets/visual-refinement
  for asset in $files; do
    cp "$pack/$asset.webp" dist/assets/visual-refinement/
  done
  printf 'export const hasReviewArt = true;\n' > dist/review-art.mjs
fi
