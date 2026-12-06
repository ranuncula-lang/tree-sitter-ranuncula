#!/bin/sh
# Apply queries/indents.scm, textobjects.scm and locals.scm to test/queries/sample.rncl and
# check that the captures (names and ranges) equal test/queries/<name>.expected.
#   sh scripts/check_queries.sh          check
#   sh scripts/check_queries.sh --update rewrite the expected results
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
