#!/bin/sh
# Shallow-fetch each pinned client at its clients.json commit into $1/<id>.
# Usage: sh scripts/fetch-sources.sh /path/to/src [id...]
set -e
DEST=${1:-$HOME/dev/evmclients-src}
shift 2>/dev/null || true
IDS=${*:-"geth nethermind besu erigon reth rethevm ethrex nimbus"}
cd "$(dirname "$0")/.."
for id in $IDS; do
  repo=$(node -e "console.log(require('./clients.json')['$id'].repo)")
  sha=$(node -e "console.log(require('./clients.json')['$id'].commit)")
  dir="$DEST/$id"
  if [ -d "$dir/.git" ] && [ "$(git -C "$dir" rev-parse HEAD)" = "$sha" ]; then echo "$id: present"; continue; fi
  mkdir -p "$dir"
  if [ ! -d "$dir/.git" ]; then git -C "$dir" init -q && git -C "$dir" remote add origin "https://github.com/$repo.git"; fi
  git -C "$dir" fetch -q --depth 1 origin "$sha"
  git -C "$dir" checkout -q FETCH_HEAD
  echo "$id: $(git -C "$dir" rev-parse --short HEAD)"
done
