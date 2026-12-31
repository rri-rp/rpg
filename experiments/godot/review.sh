#!/bin/sh
set -eu
cd "$(dirname "$0")"
sha=${SOURCE_SHA:-$(git rev-parse HEAD)}
test "${#sha}" = 40
case "$sha" in *[!a-f0-9]*) exit 2;; esac
out="${OUT_ROOT:-$PWD/../..}/fixture-074-$(printf %.12s "$sha")"
test ! -e "$out"
mkdir -p "$out/web" "$out/linux"
test "$(godot --version)" = 4.8.stable.official.6b1d9928d
godot --headless --editor --import
godot --headless --script smoke.gd -- "$out" > "$out/trace.log"
grep 'PASS fixture 70' "$out/trace.log"
for script in tactics/tactical_test tactics/room_test loop_test; do
 godot --headless --script "$script.gd" > "$out/${script##*/}.log"
done
grep "LOOP 18/18" "$out/loop_test.log"
for flag in missing-scene invalid-asset; do
 if godot --headless --script smoke.gd -- "--$flag" > "$out/$flag.log" 2>&1; then exit 1; fi
 grep 'FAIL ' "$out/$flag.log"
done
godot --headless --export-release Web "$out/web/index.html"
godot --headless --export-release Linux "$out/linux/check.x86_64"
"$out/linux/check.x86_64" --headless --quit-after 5 > "$out/native.log"
grep 'SCREEN hub / 0 / 0' "$out/native.log"
python3 browser.py "$out"
printf '%s\n' "$sha" > "$out/SOURCE_SHA"
cp PLAY.txt "$out/"
cd "$out"
sha256sum web/* linux/* > SHA256SUMS
zip -q -r "$out.zip" .
echo "$out.zip"
