#!/bin/sh
# Copies site/ to an output folder with the styles, scripts, data and fonts under a folder named
# after the release. Usage: publish.sh <release> <output folder>
set -eu
v="v-$(printf %.10s "$1")"
out="$2"
rm -rf "$out"
cp -R site "$out"
mkdir "$out/$v"
for d in css js data fonts; do mv "$out/$d" "$out/$v/$d"; done
for f in index.html 404.html; do
  sed -E "s#(href|src)=\"(/?)(css|js|data|fonts)/#\1=\"\2$v/\3/#g" "$out/$f" > "$out/$f.tmp"
  mv "$out/$f.tmp" "$out/$f"
done
# every file the pages ask for must be there, or the release stops here
for u in $(grep -hoE "(href|src)=\"/?$v/[^\"]+" "$out/index.html" "$out/404.html" | sed -E 's/^[^"]*"\/?//'); do
  [ -f "$out/$u" ] || { echo "missing $u" >&2; exit 1; }
done
grep -q "$v/js/main.js" "$out/index.html"
