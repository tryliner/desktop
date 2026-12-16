#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 2 ]]; then
  echo "usage: $0 <liner binary> <installer output>" >&2
  exit 2
fi

here=$(cd -- "$(dirname -- "$0")" && pwd)
manifest=$here/Cargo.toml
work=$here/../../target/installer
payload=$(realpath -e -- "$1")
[[ -f $payload && -x $payload && $(head -c 4 -- "$payload") == $'\x7fELF' ]] || {
  echo "expected a Linux executable: $payload" >&2
  exit 1
}

export LINER_SETUP_PAYLOAD=$payload
args=(--locked --manifest-path "$manifest" --target-dir "$work")
cargo fmt --manifest-path "$manifest" --check
cargo clippy "${args[@]}" --all-targets -- -D warnings
cargo test "${args[@]}"
cargo build "${args[@]}" --release
install -Dm755 -- "$work/release/liner-setup" "$2"
