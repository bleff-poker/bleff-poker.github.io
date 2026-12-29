#!/bin/sh
# Собирает версию без сервера и выкладывает её в ветку gh-pages
set -e
cd "$(dirname "$0")"; node build.mjs --solo
T=$(mktemp -d); R=$(git remote get-url origin); S=$(git rev-parse --short HEAD); N=$(git log -1 --format=%an); M=$(git log -1 --format=%ae)
git clone -q --depth 1 -b gh-pages "$R" "$T"; cd "$T"; git rm -rq .; cp -r "$OLDPWD/dist/solo/." .
git config user.name "$N"; git config user.email "$M"; git add -A
git commit -qm "Сборка $S

Co-authored-by: Perplexity <noreply@perplexity.ai>"; git push -q origin gh-pages; rm -rf "$T"
