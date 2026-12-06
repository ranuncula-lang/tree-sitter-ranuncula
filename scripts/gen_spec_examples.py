#!/usr/bin/env python3
"""Build the tree-sitter tests (test/corpus/spec_all.txt) from the code examples in the language specification (docs/spec.typ).

  python3 scripts/gen_spec_examples.py <spec.typ> <rana>

Only examples that rana fmt of the standard implementation Rana accepts without a syntax error (readable in single-source mode) are included.
Fragments such as type lists (which Rana cannot read either) are excluded. The expected trees are left empty;
fill them with `tree-sitter test --update`, then check with `scripts/check_no_error.sh` that there is no ERROR or MISSING.
"""
import subprocess, sys

spec, rana = sys.argv[1], sys.argv[2]
blocks, cur = [], None
for line in open(spec, encoding='utf-8').read().split('\n'):
    if line.startswith('```'):
        if cur is None:
            cur = []
        else:
            blocks.append('\n'.join(cur))
            cur = None
    elif cur is not None:
        cur.append(line)

out, n = [], 0
for i, b in enumerate(blocks, 1):
    src = b + '\n'
    r = subprocess.run([rana, 'fmt'], input=src.encode(), capture_output=True)
    if r.returncode != 0:
        continue
    n += 1
    out.append('=' * 60 + f'\nspec.typ code example {i}\n' + '=' * 60 + '\n\n' + src + '\n---\n\n(source_file)\n')
open('test/corpus/spec_all.txt', 'w', encoding='utf-8').write('\n'.join(out))
print(f'{n} / {len(blocks)} examples')
