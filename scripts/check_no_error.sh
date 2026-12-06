#!/bin/sh
# 試験の期待する木に ERROR と MISSING がないことを確かめる (エラーを確かめる試験は除く)
set -e
cd "$(dirname "$0")/.."
if grep -n "ERROR\|MISSING" test/corpus/spec_all.txt; then
  echo "spec_all.txt に ERROR か MISSING があります" >&2
  exit 1
fi
echo "spec_all.txt: ERROR と MISSING はありません"
