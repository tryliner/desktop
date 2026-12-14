#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 2 || -z ${DISPLAY:-} ]]; then
  echo "Usage (in an X11 session): tools/ui-parity/capture.sh ELECTRON_CHECKOUT OUTPUT_DIR" >&2
  exit 2
fi

checkout=$(realpath "$1")
mkdir -p "$2"
output=$(realpath "$2")
root=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
cd "$root"

unset WAYLAND_DISPLAY HYPRLAND_INSTANCE_SIGNATURE XDG_CURRENT_DESKTOP XDG_SESSION_DESKTOP
node tools/ui-parity/capture-electron.mjs "$checkout" "$output"
cargo build --locked
profile=$(mktemp -d)
app_pid=
cleanup() {
  if [[ -n $app_pid ]]; then
    kill "$app_pid" 2>/dev/null || true
    wait "$app_pid" 2>/dev/null || true
  fi
  rm -rf "$profile"
}
trap cleanup EXIT

XDG_CONFIG_HOME="$profile" LINER_REMEMBER_WINDOW=0 LINER_CHANNEL=production \
  LINER_FRAME_TRACE="$profile/gpui.json" ./target/debug/liner >"$output/gpui.log" 2>&1 &
app_pid=$!
window=
for ((attempt=0; attempt<100; attempt++)); do
  window=$(xdotool search --onlyvisible --pid "$app_pid" --name '^Liner$' 2>/dev/null | head -n1 || true)
  [[ -n $window && -s $profile/gpui.json ]] && break
  kill -0 "$app_pid" 2>/dev/null || break
  sleep 0.1
done

if [[ -z $window || ! -s $profile/gpui.json ]]; then
  echo "The GPUI window did not produce a frame. See $output/gpui.log" >&2
  exit 1
fi

cp "$profile/gpui.json" "$output/gpui.json"
# The trace is taken during layout. Allow the compositor to present that frame.
sleep 0.25
magick import -window "$window" "$output/gpui.png"

for engine in electron gpui; do
  dimensions=$(magick identify -format '%wx%h' "$output/$engine.png")
  if [[ $dimensions != 1200x780 ]]; then
    echo "$engine.png has dimensions $dimensions, expected 1200x780" >&2
    exit 1
  fi
done

magick "$output/electron.png" -background black -alpha remove -alpha off "$output/gpui.png" \
  -define compose:args=50,50 -compose Blend -composite "$output/overlay.png"
magick "$output/electron.png" -background black -alpha remove -alpha off "$output/gpui.png" \
  -compose Difference -composite -evaluate Multiply 4 "$output/difference.png"
node tools/ui-parity/compare.mjs "$output"
