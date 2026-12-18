#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p dist/assets
cp index.html style.css engine.mjs ui.mjs presentation.mjs dist/
cp -R assets/. dist/assets/
