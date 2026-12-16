#!/usr/bin/env bash
set -euo pipefail

tag="$1"
run_id="$2"
attempt="$3"
[[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]
[[ "$run_id" =~ ^[0-9]+$ && "$attempt" =~ ^[0-9]+$ ]]

root=/home/autopress
exec 9>"$root/.bilgiotu-deploy.lock"
flock 9
release="$root/bilgiotu-frontend-$tag-$run_id-$attempt"
next="$root/.bilgiotu-frontend-$run_id-$attempt"
mkdir "$release"
trap 'rm -f -- "$next"' EXIT

tar -xzf - -C "$release" --no-same-owner --no-same-permissions
for file in index.html 404.html sitemap.xml robots.txt rss.xml; do
  test -s "$release/$file"
done
chmod -R a+rX "$release"

bash "$root/.ssh/bilgiotu-promote-release" "$(basename "$release")"
ln -s "$release" "$next"
mv -Tf "$next" "$root/bilgiotu-frontend"
printf 'Activated %s\n' "$release"
bash "$root/.ssh/bilgiotu-prune-releases"
