#!/bin/zsh
# usage: gen.sh batchname  (reads batchname.txt, lines: filename|prompt)
cd "$(dirname $0)/../raw"
{ cat ../prompts/common.txt; echo; cat ../prompts/$1.txt; } | codex exec --skip-git-repo-check -s workspace-write -C "$PWD" - > ../prompts/$1.log 2>&1
echo "done $1"
