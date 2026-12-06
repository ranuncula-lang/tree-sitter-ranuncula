; Ranuncula の強調表示 (Helix 向け)
;
; 1つの節には、多くても1つのパターンだけが合うように書いている (述語 #match? / #not-match? と
; 右辺の先頭の場合分けで重なりを除く)。そのため、パターンの順序による優先の決め方
; (先に書いたものか、後に書いたものか) が編集器ごとに違っても、結果は変わらない。
;
; 型の世界の名前: ASCII の大文字で始まる名前 (`geo.Shape` のように `.` で区切った最後の部分が
; 大文字で始まるものを含む) と `->`。

; ---- コメント ----
(doc_comment) @comment.line.documentation
(comment) @comment
(shebang) @keyword.directive

; ---- 文字列 ----
(escape_sequence) @constant.character.escape
(brace_escape) @constant.character.escape
(string) @string
(fmt_string) @string
; #fmt の {名前}
(interpolation
  "{" @punctuation.special
  "}" @punctuation.special)
(interpolation (identifier) @variable)

; ---- 数 ----
(integer) @constant.numeric.integer
(rational) @constant.numeric
(float) @constant.numeric.float

; ---- 構文糖の名前 (#name) ----
(sugar
  "#" @function.macro
  name: (sugar_name) @function.macro)
(declaration
  "#" @function.macro
  name: (sugar_name) @function.macro)
(fmt
  "#" @function.macro
  name: (sugar_name) @function.macro)
; 名前のない `#( ... )`
(sugar
  !name
  "#" @punctuation.special)

; `#ns(名前 ...)` の名前空間の名前
(declaration
  name: (sugar_name) @_sugar
  .
  (identifier) @namespace
  (#eq? @_sugar "ns"))

; ---- 型の世界 ----
((identifier) @type
  (#match? @type "^(->$|([^.]*[.])*[A-Z])"))

; ---- 定義される名前 (束縛の名前) ----
; 右辺の先頭の名前も捕まえて述語で調べる。先頭の名前には、ほかのパターンと同じ捕捉の名前を付け、
; 1つの節に違う捕捉の名前が付かないようにする。

; 右辺が型の世界で始まる束縛 (型注釈) の名前。例: `f : -> Num Num ,`、`x : (Maybe Num) ,`
(binding
  name: (identifier) @label
  value: (body
    .
    (expression
    .
    [
      (identifier) @type
      (list . (expression . (identifier) @type))
    ]))
  (#match? @type "^(->$|([^.]*[.])*[A-Z])")
  (#not-match? @label "^_|^(->$|([^.]*[.])*[A-Z])"))

; それ以外の束縛の名前 (定義)。右辺の先頭が `_` で始まる名前の場合
(binding
  name: (identifier) @function
  value: (body
    .
    (expression
    .
    [
      (identifier) @variable.other.member.private
      (list . (expression . (identifier) @variable.other.member.private))
    ]))
  (#match? @variable.other.member.private "^_")
  (#not-match? @function "^_|^(->$|([^.]*[.])*[A-Z])"))

; 右辺の先頭がほかの名前の場合 (@_plain は判定のためだけの捕捉で、色は付けない)
(binding
  name: (identifier) @function
  value: (body
    .
    (expression
    .
    [
      (identifier) @_plain
      (list . (expression . (identifier) @_plain))
    ]))
  (#not-match? @_plain "^_|^(->$|([^.]*[.])*[A-Z])")
  (#not-match? @function "^_|^(->$|([^.]*[.])*[A-Z])"))

; 右辺の先頭が名前でない場合 (ラムダ、束縛、構文糖、リテラルなど)
(binding
  name: (identifier) @function
  value: (body
  .
  [
    (parameters)
    (binding)
    (declaration)
    (expression
      .
      [
        (sugar)
        (fmt)
        (string)
        (integer)
        (rational)
        (float)
        (invalid_number)
        (positional)
        (reserved)
        (list . [(binding) (parameters) (declaration) (arm) (expression . [(list) (sugar) (fmt) (string) (integer) (rational) (float) (invalid_number) (positional) (reserved)])])
      ])
  ])
  (#not-match? @function "^_|^(->$|([^.]*[.])*[A-Z])"))

; 右辺のない束縛 (書きかけ)
(binding
  name: (identifier) @function
  !value
  (#not-match? @function "^_|^(->$|([^.]*[.])*[A-Z])"))

; ---- %n と _ ----
(positional) @variable.parameter
(reserved) @variable.builtin

; ---- 名前 ----
; `_` で始まる名前 (名前空間の外から見えない名前)。定義の位置でもこちらになる
((identifier) @variable.other.member.private
  (#match? @variable.other.member.private "^_"))

; ほかの名前 (コンストラクタや関数) は色を付けない

; ---- 記号 ----
["(" ")"] @punctuation.bracket
[":" ","] @punctuation.delimiter
(lambda) @punctuation.special
