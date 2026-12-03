#!/usr/bin/env bash
# Wait for "CI passed" on a PR's CURRENT head commit, then mark the PR ready for review.
#
# Usage: scripts/dev/ready-when-green.sh <pr-number>
#
# The head SHA is re-read on every poll, and once more just before marking ready,
# so a green result for a superseded commit is never acted on.
#
# Env: GH (gh binary, default gh), REPO (default xferguson/TeutonicTrack),
#      POLL_SECONDS (default 20), MAX_POLLS (default 90).
# Exit: 0 marked ready; 1 CI failed; 2 usage; 3 timed out.
set -euo pipefail

pr="${1:-}"
if [[ ! "$pr" =~ ^[0-9]+$ ]]; then
  echo "usage: $0 <pr-number>" >&2
  exit 2
fi

gh_bin="${GH:-gh}"
repo="${REPO:-xferguson/TeutonicTrack}"
poll_seconds="${POLL_SECONDS:-20}"
max_polls="${MAX_POLLS:-90}"

head_sha() {
  "$gh_bin" api "repos/$repo/pulls/$pr" --jq .head.sha
}

# Prints "<status> <conclusion>" for the "CI passed" check on a commit (empty if not started).
ci_state() {
  "$gh_bin" api "repos/$repo/commits/$1/check-runs" \
    --jq '.check_runs[] | select(.name == "CI passed") | .status + " " + (.conclusion // "")'
}

for ((i = 1; i <= max_polls; i++)); do
  sha="$(head_sha)"
  state="$(ci_state "$sha" | head -n1)"
  case "$state" in
    "completed success")
      if [[ "$(head_sha)" == "$sha" ]]; then
        "$gh_bin" api "repos/$repo/pulls/$pr/ccr/ready_for_review" -X POST
        echo "PR #$pr is ready: CI passed on ${sha:0:7}."
        exit 0
      fi
      echo "Head moved while checking ${sha:0:7}; re-checking." >&2
      continue
      ;;
    completed*)
      echo "CI did not pass on ${sha:0:7} ($state)." >&2
      exit 1
      ;;
  esac
  echo "Waiting for CI on ${sha:0:7} (${state:-not started}), poll $i of $max_polls." >&2
  sleep "$poll_seconds"
done

echo "Timed out waiting for CI on PR #$pr." >&2
exit 3
