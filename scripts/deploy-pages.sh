#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
REMOTE_URL=$(git remote get-url origin)

npm test
npm run build
touch dist/.nojekyll

TMP_STAGE=$(mktemp -d)
trap 'rm -rf "$TMP_STAGE"' EXIT
cp -R dist/. "$TMP_STAGE/"
rm -f "$TMP_STAGE/.DS_Store"

git -C "$TMP_STAGE" init -q -b gh-pages
git -C "$TMP_STAGE" add -A
git -C "$TMP_STAGE" commit -q -m "Deploy DGame to GitHub Pages"
git -C "$TMP_STAGE" push -f "$REMOTE_URL" gh-pages
