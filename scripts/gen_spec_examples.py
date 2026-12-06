#!/usr/bin/env python3
"""言語仕様 (docs/spec.typ) のコードの例から、tree-sitter の試験 (test/corpus/spec_all.txt) を作る。

  python3 scripts/gen_spec_examples.py <spec.typ> <rana>

標準実装 Rana の rana fmt が構文エラーにしない例 (単独のソースのモードで読めるもの) だけを入れる。
型の一覧などの断片 (Rana も読めないもの) は入れない。期待する木は空にするので、
続けて `tree-sitter test --update` で埋め、`scripts/check_no_error.sh` で ERROR と MISSING がないことを確かめる。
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
    out.append('=' * 60 + f'\nspec.typ のコードの例 {i}\n' + '=' * 60 + '\n\n' + src + '\n---\n\n(source_file)\n')
open('test/corpus/spec_all.txt', 'w', encoding='utf-8').write('\n'.join(out))
print(f'{n} / {len(blocks)} 個の例')
