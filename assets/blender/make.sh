#!/bin/zsh
# make.sh name... : model + bake + export several assets at once
cd "$(dirname $0)"; for n in "$@"; do (./b.sh $n.py; ./b.sh bake.py $n) & done; wait
