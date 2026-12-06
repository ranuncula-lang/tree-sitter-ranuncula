# tree-sitter-ranuncula

言語 Ranuncula (言語仕様 Draft 0.27) の tree-sitter の文法と、Helix 向けの強調表示のクエリです。

字句 (コメント、文字列、数、名前、記号) と括弧の入れ子だけを読む浅い文法です。束縛 (`名前 : 式 ,`)、`#case` のアーム、`#new` のフィールドなどの構造は持ちません。トークンの切り方は標準実装 Rana の字句解析 (`src/lexer.ml`) に合わせています。外部のスキャナ (C) は使いません。

## 節の種類

| 節 | 内容 |
|---|---|
| `comment` | 文字列の外の `;` から行末まで (D60。トークンの途中からでもよい。`;` は名前に含まれない) |
| `doc_comment` | `;;;` から行末まで (文書のためのコメント。`rana doc` が拾う) |
| `shebang` | ファイルの先頭の `#!` の行 (D50) |
| `string`、`string_content`、`escape_sequence` | 文字列。エスケープ (`\n` `\t` `\"` `\\` `\u{XXXX}`) は別の節 |
| `fmt`、`fmt_string`、`fmt_content`、`interpolation`、`brace_escape` | `#fmt("...")`。`{名前}` は `interpolation` (中の名前は `identifier`)、`{{` と `}}` は `brace_escape` |
| `integer` | 10 進数、16 進数 (`0x`)、2 進数 (`0b`)、桁の区切り (`_`)、負の数 (`-3`、`~3`。D45) |
| `rational` | `Num` の小数の形、指数表記、分数の形 (`1.5e-3`、`1/3`、`-22/7`。D61) |
| `float` | 接尾辞 `f` の付いた `Float` のリテラル (`0.1f`、`1f`、`-2.5e3f`。D61。16 進数、2 進数、分数には付けられない) |
| `invalid_number` | 数字 (または `-` や `~` と数字) で始まるが数の形でない語 (Rana では構文エラー。例: `1abc`、`0x`、`1_`、`-1abc`) |
| `identifier` | 名前 (`num.add`、`+`、`-`、`<=`、`even?`、`->`、`Maybe`、`_x` など) |
| `positional` | `%n` |
| `reserved` | `_` |
| `lambda` | `\` |
| `list` | `( ... )` |
| `sugar`、`sugar_name` | `#名前( ... )` と `#( ... )` (`#map`、`#set`、`#bytes` なども同じ節) |

## 強調表示 (queries/highlights.scm)

| 対象 | 捕捉の名前 |
|---|---|
| コメント / `;;;` のコメント / 先頭の `#!` の行 | `comment` / `comment.line.documentation` / `keyword.directive` |
| 文字列 / エスケープ (`#fmt` の `{{` `}}` を含む) | `string` / `constant.character.escape` |
| `#fmt` の `{` `}` / その中の名前 | `punctuation.special` / `variable` |
| 整数 / Num の小数・分数 / Float (`f`) | `constant.numeric.integer` / `constant.numeric` / `constant.numeric.float` |
| 型の世界 (ASCII の大文字で始まる名前、`geo.Shape` のように最後の部分が大文字で始まる名前、`->`) | `type` |
| 構文糖の名前 (`#name`) | `function.macro` (`#( )` の `#` は `punctuation.special`) |
| `#ns(名前` の名前空間の名前 | `namespace` |
| `%n` / `_` | `variable.parameter` / `variable.builtin` |
| 定義される名前 (`:` の直前の名前) | `function` |
| 型注釈の名前 (`:` の直前の名前で、右辺が型の世界の名前か、型の世界の名前で始まる括弧で始まるもの) | `label` |
| `_` で始まる名前 | `variable.other.member.private` |
| `(` `)` / `:` `,` / `\` | `punctuation.bracket` / `punctuation.delimiter` / `punctuation.special` |

コンストラクタと関数は区別せず、ほかの名前には色を付けません。

1つの節に合うパターンが多くても1つになるように書いています (`#match?`、`#not-match?` と、右辺の先頭による場合分け)。そのため、編集器がパターンの順序で優先を決める方法 (先に書いたものか、後に書いたものか) によらず、結果は同じです。

### 制限

- 名前と `:` の間にコメントと改行を書いた場合、その名前は定義される名前として表示されません。
- `_` で始まる名前は、定義の位置でも `variable.other.member.private` になります。
- Rana が構文エラーにする入力 (例: `%0`、`#fmt` の閉じていない `{`) の一部は、この文法ではエラーになりません。
- この文法は文面のある診断を出しません (解析できない部分は tree-sitter の `ERROR` の節になります)。Rana の診断の番号 (`E0101` など) と英語・日本語の文面は、Rana のリポジトリの `docs/errors.md` にあります。

## Helix で使う

`~/.config/helix/languages.toml` に次を足します。

```toml
[[language]]
name = "ranuncula"
scope = "source.ranuncula"
file-types = ["rncl"]
comment-token = ";;"
roots = ["proj.rncl", "main.rncl"]
indent = { tab-width = 2, unit = "  " }
grammars = ["ranuncula"]

[[grammar]]
name = "ranuncula"
source = { git = "https://github.com/rei78-4e/tree-sitter-ranuncula", rev = "main" }
```

文法を取得してビルドし、クエリを置きます。

```bash
hx --grammar fetch
```

```bash
hx --grammar build
```

```bash
mkdir -p ~/.config/helix/runtime/queries/ranuncula && cp queries/highlights.scm ~/.config/helix/runtime/queries/ranuncula/
```

`rev` は、固定したい場合はコミットのハッシュにします。

`;` から行末までがコメントなので (D60)、`comment-token = ";;"` で行全体をコメントにできます。

## 開発

```bash
npm install
```

```bash
npx tree-sitter generate --abi 14
```

```bash
npx tree-sitter test
```

- `test/corpus/`: 構文木のテスト (コメントと数の境界、名前、文字列、入れ子、仕様の例、付録のサンプル)
- `test/highlight/`: 強調表示のテスト
- 生成した構文解析器 (`src/parser.c`) もリポジトリに含めています。ABI 14 で生成しているので、古い tree-sitter のライブラリでも読み込めます。
