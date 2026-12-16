#!/usr/bin/env bash
set -euo pipefail

mode="${1:-}"
[[ -z "$mode" || "$mode" == --dry-run ]]
home_root=/home/autopress
public_root=/var/www/bilgiotu/published
release_root="$public_root/releases"
pattern='^bilgiotu-frontend-v[0-9]+\.[0-9]+\.[0-9]+-[0-9]+-[0-9]+$'

if [[ ! -L "$public_root/previous" ]]; then
    printf 'No previous release recorded; skipping cleanup.\n'
    exit 0
fi

active="$(readlink -f -- "$public_root/current")"
previous="$(readlink -f -- "$public_root/previous")"
staged="$(readlink -f -- "$home_root/bilgiotu-frontend")"
active_name="$(basename "$active")"
previous_name="$(basename "$previous")"
[[ "$active_name" =~ $pattern && "$previous_name" =~ $pattern ]]
[[ "${active_name%-*-*}" != "${previous_name%-*-*}" ]]
[[ "$active" == "$release_root/$active_name" && "$previous" == "$release_root/$previous_name" ]]
[[ "$staged" == "$home_root/$active_name" ]]
for keep in "$active" "$previous" "$staged" "$home_root/$previous_name"; do
    test -s "$keep/index.html"
done

printf 'Keeping %s and %s\n' "$active_name" "$previous_name"
for directory in "$home_root"/bilgiotu-frontend-v* "$release_root"/bilgiotu-frontend-v*; do
    [[ -d "$directory" && ! -L "$directory" ]] || continue
    name="$(basename "$directory")"
    [[ "$name" =~ $pattern && "$name" != "$active_name" && "$name" != "$previous_name" ]] || continue
    if [[ "$mode" == --dry-run ]]; then
        printf 'Would remove %s\n' "$directory"
    else
        rm -rf -- "$directory"
        printf 'Removed %s\n' "$directory"
    fi
done
