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
rm -rf dist/assets
cp enemy-cycle.mjs training-rules.mjs scene-catalog.mjs formation.mjs ability-lab.mjs lab-controls.mjs visual-pack.mjs index.html style.css engine.mjs combat-initiative.mjs candidate-status.mjs candidate-review.mjs held-10.mjs held-6.mjs held-5.mjs held-15.mjs held-14.mjs held-1.mjs held-2.mjs rig.mjs ready-kits.mjs ui.mjs presentation.mjs review-art.mjs campaign.mjs encounter.mjs shell.mjs shell.css personnel.mjs levels.mjs dist/
for path in assets/environments/training-facility/bg-far.svg assets/environments/training-facility/bg-mid.svg assets/environments/training-facility/floor.svg assets/grit.webp assets/icons/grit/clinch.svg assets/icons/grit/combination.svg assets/icons/grit/overthrow.svg assets/icons/grit/pursuit.svg assets/icons/grit/redline.svg assets/icons/grit/square.svg assets/icons/grit/uppercut.svg assets/icons/kika-bias.svg assets/icons/kika-borrowed-motion.svg assets/icons/kika-current.svg assets/icons/kika-impulse.svg assets/icons/kika-inertia.svg assets/icons/kika-open-flow.svg assets/kika.webp assets/loading/loading-screen.svg assets/personnel/bastion.webp assets/personnel/grit.webp assets/personnel/kika.webp assets/personnel/protocol.webp assets/personnel/rig.webp assets/personnel/rook.webp assets/personnel/tensile.webp assets/personnel/title.webp assets/protocol-support.webp assets/ui/active-ring.svg assets/ui/target-ring.svg assets/ui/turn-chip.svg assets/vfx/chevron-drag.svg assets/vfx/chevron-light.svg assets/vfx/constriction-bands.svg assets/vfx/damping-ring.svg assets/vfx/deploy-ring.svg assets/vfx/flow-wave.svg assets/vfx/grapple-lock.svg assets/vfx/grit-redline.svg assets/vfx/grit-taunt.svg assets/vfx/grit-throw.svg assets/vfx/grit-uppercut.svg assets/vfx/heal-sparkle.svg assets/vfx/impact-burst.svg assets/vfx/motion-swirl.svg assets/vfx/open-field.svg assets/vfx/pulse-ripple.svg assets/vfx/shield-pulse.svg assets/vfx/speed-lines.svg; do
  if [ -f "$path" ]; then
    mkdir -p "dist/$(dirname "$path")"
    cp "$path" "dist/$path"
  fi
done
printf 'export const revision = "%s";\n' "$(printf '%s' "${BUILD_SHA:-local}" | tr -cd 'a-zA-Z0-9_-')" > dist/revision.mjs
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
