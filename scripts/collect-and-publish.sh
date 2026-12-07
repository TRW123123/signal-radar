#!/usr/bin/env bash
# Run only in the collect workflow's dedicated, clean master checkout.
set -euo pipefail

[ "$#" -gt 0 ] || { echo "Missing collection command" >&2; exit 2; }
[ "$(git branch --show-current)" = master ] || { echo "Refusing to publish outside master" >&2; exit 2; }
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "Refusing a dirty tracked checkout" >&2; exit 2; }

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"

git config user.name "signal-radar-bot"
git config user.email "signal-radar-bot@users.noreply.github.com"

collect() {
  base="$(git rev-parse HEAD)"
  "$@"
  # A non-due run may update local diagnostics without writing a snapshot.
  # Never publish diagnostics alone as a live data update.
  if git diff --quiet HEAD -- frontend/data/snapshot.json &&
     { git cat-file -e HEAD:frontend/data/snapshot.json 2>/dev/null || [ ! -f frontend/data/snapshot.json ]; }; then
    return 0
  fi
  node "$script_dir/write-snapshot-freshness.mjs"
  git add -- frontend/data/snapshot-freshness.json
  git add -- data frontend/data/snapshot.json
  if ! git diff --cached --quiet; then
    git commit -m "data: $(date -u +%Y-%m-%dT%H:%MZ) [skip netlify]"
  fi
}

collect "$@"
remaining_recollections=1
for backoff in 1 2 4 8 16; do
  [ "$(git rev-parse HEAD)" != "$base" ] || exit 0
  if git push origin HEAD:refs/heads/master; then exit 0; fi

  # A rejection can be caused by a concurrent push or a temporary network outage.
  # An ambiguous push can already have landed; treat that as success.
  if ! git fetch --no-tags origin refs/heads/master; then sleep "$backoff"; continue; fi
  remote="$(git rev-parse FETCH_HEAD)"
  local_commit="$(git rev-parse HEAD)"
  if git merge-base --is-ancestor "$local_commit" "$remote"; then exit 0; fi
  if [ "$remote" = "$base" ]; then sleep "$backoff"; continue; fi
  if ! git merge-base --is-ancestor "$base" "$remote"; then
    echo "Remote history changed unexpectedly; refusing to publish" >&2
    exit 1
  fi

  if git diff --quiet "$base" "$remote" -- data frontend/data/snapshot.json frontend/data/snapshot-freshness.json src catalog package.json scripts/write-snapshot-freshness.mjs; then
    # Nothing this run consumes or publishes changed. Preserve the existing
    # result, rebasing only its single data commit onto the current tip.
    if ! git rebase --onto "$remote" "$base"; then
      git rebase --abort
      exit 1
    fi
    base="$remote"
  else
    # Combining snapshots with a textual merge would drop data or publish a
    # snapshot based on mismatched inputs. Regenerate once from the fresh tip.
    [ "$remaining_recollections" -gt 0 ] || {
      echo "Another relevant update raced with recollection; no stale data published" >&2
      exit 1
    }
    remaining_recollections=$((remaining_recollections - 1))
    git reset --keep "$remote"
    collect "$@"
  fi
done
echo "Collection could not be published within the retry limit" >&2
exit 1
