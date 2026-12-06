#!/bin/sh
# queries/indents.scm、textobjects.scm、locals.scm を test/queries/sample.rncl に当て、
# 捕捉 (名前と範囲) が test/queries/<名前>.expected と同じことを確かめる。
#   sh scripts/check_queries.sh          確かめる
#   sh scripts/check_queries.sh --update 期待する結果を書き直す
set -e
cd "$(dirname "$0")/.."
fail=0
for q in indents textobjects locals; do
  out=$(npx tree-sitter query "queries/$q.scm" test/queries/sample.rncl 2>/dev/null | grep "capture:" | sed 's/^ *//; s/capture: [0-9]* - /capture: /')
  if [ "$1" = "--update" ]; then
    printf '%s\n' "$out" > "test/queries/$q.expected"
  elif [ "$out" = "$(cat "test/queries/$q.expected")" ]; then
    echo "ok   $q"
  else
    echo "FAIL $q"
    printf '%s\n' "$out" | diff "test/queries/$q.expected" - || true
    fail=1
  fi
done
exit $fail
