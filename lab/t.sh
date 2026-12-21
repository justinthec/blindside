#!/bin/bash
# lab/t.sh game [n]: even match, then each difficulty against the one below
for s in "1 1" "2 1" "1 0" "2 2"; do node "$(dirname "$0")/test.mjs" $1 ${2:-200} $s; done
