#!/bin/sh
# Check that the expected trees of the tests contain no ERROR or MISSING (except tests that check errors)
set -e
cd "$(dirname "$0")/.."
if grep -n "ERROR\|MISSING" test/corpus/spec_all.txt; then
  echo "spec_all.txt has ERROR or MISSING" >&2
  exit 1
fi
echo "spec_all.txt: no ERROR or MISSING"
