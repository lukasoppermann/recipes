#!/usr/bin/env bash
# Builds the classic design (branch `classic`) with this checkout's recipes, print styles and shared components into dist/classic/.
# Run after `npm run build`; the Vercel build (vercel.json) does the same.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

# Clone by URL: build hosts like Vercel may have no `origin` remote or full git metadata.
git clone -q --depth=1 --branch classic https://github.com/lukasoppermann/recipes.git "$tmp/classic"

cd "$tmp/classic"
rm -rf recipes && cp -R "$root/recipes" recipes
cp "$root/src/content.config.ts" src/content.config.ts
cp "$root/src/styles/print.css" src/styles/print.css
cp "$root/src/components/PlanAhead.astro" src/components/PlanAhead.astro
npm ci --silent
BASE_PATH=/classic/ ALT_BASE_PATH=/ npx astro build --silent
rm -rf "$root/dist/classic" && mv dist "$root/dist/classic"
