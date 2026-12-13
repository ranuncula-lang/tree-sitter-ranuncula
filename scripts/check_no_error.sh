#!/bin/sh
# Check that the expected trees of the tests contain no ERROR or MISSING (except tests that check errors)
set -e
cd "$(dirname "$0")/.."
if grep -n "ERROR\|MISSING" test/corpus/spec_examples.txt; then
  echo "spec_examples.txt has ERROR or MISSING" >&2
  exit 1
fi
echo "spec_examples.txt: no ERROR or MISSING"
