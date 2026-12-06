# tree-sitter-ranuncula

言語 Ranuncula (言語仕様 Draft 0.27) の tree-sitter の文法と、Helix 向けのクエリ (強調表示、字下げ、テキストオブジェクト、局所的な名前) です。

字句 (コメント、文字列、数、名前、記号) と、束縛の並び、`#case` のアーム、構文糖の入れ子を読みます。型の検査などの意味は持ちません。トークンの切り方は標準実装 Rana の字句解析 (`src/lexer.ml`) に、束縛の並びの読み方は仕様「文法」に合わせています。外部のスキャナ (C) は使いません。

## 文法の要点

- 束縛の並び `束縛 , 式`: `,` は「まだ `,` を受け取っていない束縛のうち一番内側のもの」が受け取ります (仕様「文法」)。LR の shift を優先すると (`prec.right`)、この規則のとおりになります。
- 束縛の位置の構文糖 (`#sum` `#derive` `#ns` `#as` `#deprecated` `#extern` `#project`) は `declaration` の節で、束縛と同じく `,` を受け取ります。
- 構文糖の中は「atom の並びの後ろに、束縛で始まる並び」です (`#ns(main f : 1 , g : 2)` の `main` と、その後ろの束縛)。
- 括弧の中が `式 , 本体` の形なら `arm` (`#case` のアーム) の節にします。

## 節の種類

| 節 | 内容 |
|---|---|
| `source_file` | ソース全体。先頭の `shebang` と、束縛の並び (単独のソースのモードの束縛の並び、`#ns(...) , #ns(...)` など) |
| `binding` | `名前 : 式`。`name` は `identifier` か、分解のパターンの `list`。`value` は `body` |
| `body` | 束縛の右辺とアームの本体 (束縛の並びと、最後の式) |
| `parameters` | `\ 型...` (ラムダの引数)。`lambda` は `\` |
| `declaration` | 束縛の位置の構文糖。`name` は `sugar_name` |
| `expression` | 関数適用 (atom の並び) |
| `list` | `( ... )` |
| `arm` | `(パターン , 本体)`。`pattern` は `expression`、`body` は `body` |
| `sugar`、`sugar_name` | `#名前( ... )` と `#( ... )` (`#case`、`#list`、`#map` など) |
| `comment` | 文字列の外の `;` から行末まで (D60。トークンの途中からでもよい) |
| `doc_comment` | `;;;` から行末まで (文書のためのコメント。`rana doc` が拾う) |
| `shebang` | ファイルの先頭の `#!` の行 (D50) |
| `string`、`string_content`、`escape_sequence` | 文字列。エスケープ (`\n` `\t` `\r` `\"` `\\` `\u{XXXX}`) は別の節 |
| `fmt`、`fmt_string`、`fmt_content`、`interpolation`、`brace_escape` | `#fmt("...")`。`{名前}` は `interpolation`、`{{` と `}}` は `brace_escape` |
| `integer` | 10 進数、16 進数 (`0x`)、2 進数 (`0b`)、桁の区切り (`_`)、負の数 (`-3`、`~3`。D45) |
| `rational` | `Num` の小数の形、指数表記、分数の形 (`1.5e-3`、`1/3`、`-22/7`。D61) |
| `float` | 接尾辞 `f` の付いた `Float` のリテラル (`0.1f`、`1f`、`-2.5e3f`。D61) |
| `invalid_number` | 数字 (または `-` や `~` と数字) で始まるが数の形でない語 (Rana では構文エラー) |
| `identifier` | 名前 (`num.add`、`+`、`<=`、`even?`、`->`、`Maybe`、`_x` など) |
| `positional` / `reserved` | `%n` / `_` |

## クエリ

### 強調表示 (queries/highlights.scm)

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
| 束縛の名前 | `function` |
| 型注釈の名前 (右辺が型の世界の名前か、型の世界の名前で始まる括弧で始まる束縛) | `label` |
| `_` で始まる名前 | `variable.other.member.private` |
| `(` `)` / `:` `,` / `\` | `punctuation.bracket` / `punctuation.delimiter` / `punctuation.special` |

1つの節に合うパターンが多くても1つになるように書いています。そのため、編集器がパターンの順序で優先を決める方法によらず、結果は同じです。

### 字下げ (queries/indents.scm)

`rana fmt` の規則に合わせています。

- 括弧 (`( )`、`#名前( )`) の中で改行すると、括弧を開いた行の字下げ + 2。行の先頭の `)` は、括弧を開いた行に揃えます。
- `#list` `#array` `#set` `#bytes` `#map` `#pipe` `#pipef` `#then` `#io` の要素は、最初の要素の列に揃えます。
- `#case` のアームと、`#new` `#copy` のフィールドは、値 (コンストラクタ、元の値) の次の要素の列に揃えます。

### テキストオブジェクト (queries/textobjects.scm)

| Helix のキー | 対象 | inside |
|---|---|---|
| `mf` `]f` (`function`) | 束縛 `名前 : 式` (値の定義を含む) | 右辺 |
| `ma` `]a` (`parameter`) | ラムダの引数の型 (`\ Num #(xs _) ,` の `Num` と `#(xs _)`) | 同じ |
| `me` `]e` (`entry`) | `#case` のアーム `(パターン , 本体)` | 本体 |
| `mt` `]t` (`class`) | 型の定義 `#sum(...)` | コンストラクタの並び |
| `mc` `]c` (`comment`) | コメント (続くコメントの行はまとめて around) | 1 行 |

### 局所的な名前 (queries/locals.scm)

- 範囲: 束縛の右辺 (`body`)、`#case` のアーム、束縛を含む括弧。
- 定義: 式の中の束縛の名前、分解の束縛の変数 (`(pair a b) : p ,` の `a` `b`)、ラムダの名前付きの引数 (`\ #(xs _) ,` の `xs`)、`#case` のパターンの変数 (コンストラクタの後ろの名前。入れ子のパターンを含む)。
- 名前空間の直下の定義 (トップレベルの名前) は、ファイルをまたぐ名前なので扱いません。定義への移動は `rana lsp` を使ってください。

### 制限

- `_` で始まる名前は、定義の位置でも `variable.other.member.private` になります。
- パターンの中の、引数のないコンストラクタ (`some none , ...` の `none`) も、パターンの変数として扱います (名前を引かないと区別できないため)。
- Rana が構文エラーにする入力の一部 (`%0`、`#ns` の置けない位置の `#ns`、`#case` の外の `(a , b)` など) は、この文法ではエラーになりません。
- この文法は文面のある診断を出しません (解析できない部分は tree-sitter の `ERROR` の節になります)。診断は `rana lsp` か `rana check` を使ってください。Rana の診断の番号の一覧は、Rana のリポジトリの `docs/errors.md` にあります。

## Helix で使う

`~/.config/helix/languages.toml` に次を足します。`rana` (標準実装 Rana の 0.27.2 以降) は `PATH` に置いてください。

```toml
[language-server.rana]
command = "rana"
args = ["lsp"]

[[language]]
name = "ranuncula"
scope = "source.ranuncula"
file-types = ["rncl"]
comment-token = ";;"
roots = ["proj.rncl", "main.rncl"]
indent = { tab-width = 2, unit = "  " }
grammar = "ranuncula"
language-servers = ["rana"]
formatter = { command = "rana", args = ["fmt"] }
auto-format = false

[[grammar]]
name = "ranuncula"
source = { git = "https://github.com/rei78-4e/tree-sitter-ranuncula", rev = "main" }
```

- `formatter`: `rana fmt` はファイルの名前を付けずに呼ぶと、標準入力を整形して標準出力に出します。構文エラーのあるソースは整形せず、終了コード 2 で終わります (Helix はバッファを変えません)。`auto-format = true` にすると、保存のたびに整形します。`formatter` を書かなければ、`rana lsp` の整形 (`textDocument/formatting`) を使います。結果は同じです。
- `language-servers`: `rana lsp` は標準入出力で話す LSP のサーバーです (診断、hover、定義への移動、補完、整形)。
- `rev` は、固定したい場合はコミットのハッシュにします。

文法を取ってきてビルドします。

```bash
hx --grammar fetch
```

```bash
hx --grammar build
```

クエリを置きます (`hx --grammar fetch` が取ってきたリポジトリの `queries` を写します)。

```bash
mkdir -p ~/.config/helix/runtime/queries/ranuncula
```

```bash
cp ~/.config/helix/runtime/grammars/sources/ranuncula/queries/*.scm ~/.config/helix/runtime/queries/ranuncula/
```

確かめます。`ranuncula` の Highlight、Textobject、Indent が ✓ になり、Language server に `rana` が出れば使えます。

```bash
hx --health ranuncula
```

`;` から行末までがコメントなので (D60)、`comment-token = ";;"` で行全体をコメントにできます。

## 開発

```bash
npm install
```

```bash
npx tree-sitter generate --abi 14
```

```bash
npm test
```

`npm test` は次の 3 つを動かします。

- `tree-sitter test`: 構文木のテスト (`test/corpus/`) と強調表示のテスト (`test/highlight/`)
- `scripts/check_no_error.sh`: 仕様の例の構文木 (`test/corpus/spec_all.txt`) に `ERROR` と `MISSING` がないこと
- `scripts/check_queries.sh`: 字下げ、テキストオブジェクト、局所的な名前のクエリの捕捉が `test/queries/*.expected` と同じこと

`test/corpus/spec_all.txt` は、言語仕様 (Rana のリポジトリの `docs/spec.typ`) のコードの例のうち、Rana が構文エラーにしないもの (112 個のうち 65 個) です。仕様が変わったら作り直します。

```bash
python3 scripts/gen_spec_examples.py ../tmep_lang/docs/spec.typ rana
```

```bash
npx tree-sitter test --update
```

生成した構文解析器 (`src/parser.c`) もリポジトリに含めています。ABI 14 で生成しているので、古い tree-sitter のライブラリでも読み込めます。
