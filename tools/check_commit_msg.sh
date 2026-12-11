#!/bin/sh
head -n 1 "$1" | grep -Eq '^((feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([^)]+\))?!?: .+|Merge .+)$' && exit 0
echo "Commit message must follow Conventional Commits, e.g. 'feat: add mock test'." >&2
exit 1
