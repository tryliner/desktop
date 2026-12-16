#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 2 ]]; then
  echo "usage: $0 <installer> <liner binary>" >&2
  exit 2
fi

setup=$(realpath -e -- "$1")
app=$(realpath -e -- "$2")
version=$("$app" --version)
[[ $version == "liner "* ]]
sandbox=$(mktemp -d)
trap 'rm -rf -- "$sandbox"' EXIT
export HOME="$sandbox/home" XDG_DATA_HOME="$sandbox/user data"
export XDG_CONFIG_HOME="$sandbox/config" XDG_CACHE_HOME="$sandbox/cache"
export XDG_STATE_HOME="$sandbox/state"
# retain the session runtime directory so Wayland can find its socket
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-$sandbox/runtime}"
profile=$XDG_CONFIG_HOME/com.hkamori.liner
dir=$XDG_DATA_HOME/liner-gpui
entry=$XDG_DATA_HOME/applications/liner-gpui.desktop
mkdir -p -m 700 "$HOME" "$profile" "$sandbox/runtime"
echo keep > "$profile/marker"

check_install() {
  cmp "$app" "$dir/liner"
  [[ -x $dir/liner ]]
  local installed
  installed=$("$dir/liner" --version)
  [[ $installed == "$version" ]]
  for file in icon.png LICENSE Inter-OFL.txt Montserrat-OFL.txt Roboto-Flex-OFL.txt; do
    test -s "$dir/$file"
  done
  desktop-file-validate "$entry"
  grep -Fxq "Exec=\"$dir/liner\"" "$entry"
  grep -Fxq "Icon=$dir/icon.png" "$entry"
  grep -Fxq keep "$profile/marker"
}

"$setup" --silent
check_install
if [[ -n ${DISPLAY:-} || -n ${WAYLAND_DISPLAY:-} ]]; then
  "$setup" --no-launch
else
  "$setup" --silent
fi
check_install

"$setup" --uninstall
[[ ! -e $dir && ! -e $entry ]]
grep -Fxq keep "$profile/marker"
