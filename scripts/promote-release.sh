#!/usr/bin/env bash
set -euo pipefail
umask 022

release_name="$1"
[[ "$release_name" =~ ^bilgiotu-frontend-v[0-9]+\.[0-9]+\.[0-9]+-[0-9]+-[0-9]+$ ]]
source_dir="/home/autopress/$release_name"
public_root=/var/www/bilgiotu/published
release_dir="$public_root/releases/$release_name"
test -d "$source_dir" && test ! -L "$source_dir"
unexpected_entry="$(find "$source_dir" ! -type f ! -type d -print -quit)"
test -z "$unexpected_entry"
stage="$(mktemp -d "$public_root/releases/.stage.XXXXXX")"
next="$public_root/.current-$release_name"
previous_next="$public_root/.previous-$release_name"
trap 'rm -rf -- "$stage"; rm -f -- "$next" "$previous_next"' EXIT

cp -R -- "$source_dir/." "$stage/"
for file in index.html 404.html sitemap.xml robots.txt rss.xml; do
    test -s "$stage/$file"
done
chmod -R a+rX "$stage"
mv -T -- "$stage" "$release_dir"
if [[ -L "$public_root/current" ]]; then
    current="$(readlink -f -- "$public_root/current")"
    current_name="$(basename "$current")"
    [[ "$current" == "$public_root/releases/$current_name" && -d "$current" ]]
    [[ "$current_name" =~ ^bilgiotu-frontend-v[0-9]+\.[0-9]+\.[0-9]+-[0-9]+-[0-9]+$ ]]
    # Re-running a tag can replace its build without displacing the previous version.
    if [[ "${current_name%-*-*}" != "${release_name%-*-*}" ]]; then
        ln -s "$current" "$previous_next"
        mv -Tf -- "$previous_next" "$public_root/previous"
    fi
fi
ln -s "$release_dir" "$next"
mv -Tf -- "$next" "$public_root/current"
printf 'Published %s\n' "$release_dir"
