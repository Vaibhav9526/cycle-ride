#!/bin/zsh
# b.sh script.py [args] : run a headless Blender script, print only useful lines
cd "$(dirname $0)"; s=$1; shift; perl -e 'alarm 600; exec @ARGV' -- /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P $s -- "$@" 2>&1 | grep -E "TRIS|VIEW|EXPORT|Error|error|File|Warn|^  " | grep -v "Fra:" | tail -20
