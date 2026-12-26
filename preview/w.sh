#!/bin/zsh
# w.sh out.jpg "s=..&who=1" ... : render route spots two at a time, then make a contact sheet
cd "$(dirname $0)/.."; o=$1; shift; n=(); i=0; a=(); b=()
for q in "$@"; do if [[ $q == model* ]]; then u="preview/$q"; f="$(echo $u | sed -E 's/[^a-zA-Z0-9]+/_/g')"; elif [[ $q == *=* ]]; then u="preview/w.html?$q"; f="w_$(echo $q | sed -E 's/[^a-zA-Z0-9]+/_/g')"; else u=$q; f=$q; fi; n+=($f); if ((i++ % 2)); then b+=($u); else a+=($u); fi; done
node preview/shoot.mjs $a & [[ ${#b} -gt 0 ]] && node preview/shoot.mjs $b; wait; assets/.venv/bin/python preview/sheet.py $o $n
