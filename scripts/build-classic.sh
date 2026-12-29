#!/usr/bin/env bash
# Builds the classic design (branch `classic`) with this checkout's recipes into dist/classic/.
# Run after `npm run build`; the Pages workflow does the same.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'git -C "$root" worktree remove --force "$tmp/classic" >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT

if git -C "$root" fetch -q --depth=1 origin classic 2>/dev/null; then ref=FETCH_HEAD; else ref=classic; fi
git -C "$root" worktree add -q --detach "$tmp/classic" "$ref"

cd "$tmp/classic"
rm -rf recipes && cp -R "$root/recipes" recipes
npm ci --silent
BASE_PATH=/classic/ ALT_BASE_PATH=/ npx astro build --silent
rm -rf "$root/dist/classic" && mv dist "$root/dist/classic"
