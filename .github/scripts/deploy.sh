#!/usr/bin/env bash
set -euo pipefail

release="$1"
target="$DEPLOY_USER@$DEPLOY_HOST"
root=/var/www/archipelago
api=https://api.crossworldcreative.com/archipelago/health/ready
site=https://archipelago.crossworldcreative.com
if ! curl -fsS --retry 2 --max-time 15 "$api" | jq -e '.status == "ready"' >/dev/null; then
  echo "::error::The public API failed its health check. The site release was not activated."
  exit 1
fi
stage=$(ssh "$target" "mktemp -d '$root/.release.XXXXXXXX'")
rsync -az --chmod=D755,F644 "$release/" "$target:$stage/"

ssh "$target" bash -s -- "$root" "$stage" <<'REMOTE'
set -euo pipefail
root="$1"
stage="$2"
# Old HTML may still reference its fingerprinted assets.
mkdir -p "$root/assets" "$stage/previous"
rsync -a --omit-dir-times "$stage/assets/" "$root/assets/"
cp -p "$root/index.html" "$stage/previous/index.html"
for icon in favicon.svg icons.svg; do
  test -s "$stage/$icon"
  if [[ -f "$root/$icon" ]]; then cp -p "$root/$icon" "$stage/previous/$icon"; fi
done
restore() {
  for icon in favicon.svg icons.svg; do
    if [[ -f "$stage/previous/$icon" ]]; then
      cp -p "$stage/previous/$icon" "$root/$icon"
    else
      rm -f "$root/$icon"
    fi
  done
}
trap restore ERR
for icon in favicon.svg icons.svg; do
  install -m 644 "$stage/$icon" "$root/$icon"
done
mv -f "$stage/index.html" "$root/index.html"
REMOTE

if curl -fsS --retry 2 --max-time 15 "$site/?deployment=$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT" |
  cmp "$release/index.html" - &&
  entry=$(sed -n 's/.*src="\(\/assets\/[^"]*\)".*/\1/p' "$release/index.html") &&
  [[ -n "$entry" ]] &&
  curl -fsS --retry 2 --max-time 30 "$site$entry" | cmp "$release$entry" -; then
  ssh "$target" "rm -rf -- '$stage'"
else
  ssh "$target" bash -s -- "$root" "$stage" <<'REMOTE'
set -euo pipefail
root="$1"
stage="$2"
for icon in favicon.svg icons.svg; do
  if [[ -f "$stage/previous/$icon" ]]; then
    mv -f "$stage/previous/$icon" "$root/$icon"
  else
    rm -f "$root/$icon"
  fi
done
mv -f "$stage/previous/index.html" "$root/index.html"
rm -rf -- "$stage"
REMOTE
  echo "::error::Public site smoke test failed. The previous entry point was restored."
  exit 1
fi
