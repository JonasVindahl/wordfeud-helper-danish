#!/bin/sh
# Skriver en git tree-hash for arbejdsmappen uden at committe (bruges som revision i REVIEW.md)
# Prøvebevis og register holdes ude, så revisionen kun dækker produktet: src, public-sider, build, tests, data.
cd "$(dirname "$0")/.." || exit 1
T=$(mktemp); cp .git/index "$T" 2>/dev/null
GIT_INDEX_FILE="$T" git add -A -- . ':!REVIEW.md' ':!STATUS.md' ':!docs/redesign' >/dev/null 2>&1
GIT_INDEX_FILE="$T" git write-tree; rm -f "$T"
