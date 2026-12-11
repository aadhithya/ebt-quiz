#!/bin/sh
# Publish public/ to the gh-pages branch, which GitHub Pages serves. Usage: deploy.sh DOMAIN
set -eu
domain=$1
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first." >&2; exit 1; }

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/site"
cp -R public/. "$work/site/"
# A new build name makes installed apps download the release.
sed "s/BUILD = \"dev\"/BUILD = \"$(git rev-parse --short HEAD)-$(date -u +%s)\"/" public/sw.js > "$work/site/sw.js"
sed -e "s/BUILT = \"\"/BUILT = \"$(date -u +%F)\"/" \
  -e "s/COMMIT = \"\"/COMMIT = \"$(git rev-parse --short HEAD)\"/" \
  public/js/version.js > "$work/site/js/version.js"
echo "$domain" > "$work/site/CNAME"
touch "$work/site/.nojekyll"

# Build the commit with a throwaway index, so the checkout is left alone.
tree=$(GIT_INDEX_FILE="$work/index" git --work-tree="$work/site" add -A &&
  GIT_INDEX_FILE="$work/index" git write-tree)
message="chore: deploy $(git rev-parse --short HEAD)"
if git fetch -q origin gh-pages 2>/dev/null; then
  commit=$(git commit-tree "$tree" -p FETCH_HEAD -m "$message")
else
  commit=$(git commit-tree "$tree" -m "$message")
fi
git push -q origin "$commit:refs/heads/gh-pages"
echo "Published to https://$domain"
