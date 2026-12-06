; Ranuncula highlighting (for Helix)
;
; Each node is matched by at most one pattern (overlaps are removed with the predicates #match? / #not-match?
; and with case analysis on the head of the right-hand side). So even if editors differ in how pattern order
; decides priority (first or last written wins), the result is the same.
;
; Names of the type world: names starting with an ASCII upper-case letter (including names whose last `.`-separated
; part starts with an upper-case letter, as in `geo.Shape`) and `->`.

; ---- Comments ----
(doc_comment) @comment.line.documentation
(comment) @comment
(shebang) @keyword.directive

; ---- Strings ----
(escape_sequence) @constant.character.escape
(brace_escape) @constant.character.escape
(string) @string
(fmt_string) @string
; {name} in #fmt
(interpolation
  "{" @punctuation.special
  "}" @punctuation.special)
(interpolation (identifier) @variable)

; ---- Numbers ----
(integer) @constant.numeric.integer
(rational) @constant.numeric
(float) @constant.numeric.float

; ---- Sugar names (#name) ----
(sugar
  "#" @function.macro
  name: (sugar_name) @function.macro)
(declaration
  "#" @function.macro
  name: (sugar_name) @function.macro)
(fmt
  "#" @function.macro
  name: (sugar_name) @function.macro)
; Unnamed `#( ... )`
(sugar
  !name
  "#" @punctuation.special)

; The namespace name of `#ns(name ...)`
(declaration
  name: (sugar_name) @_sugar
  .
  (identifier) @namespace
  (#eq? @_sugar "ns"))

; ---- Type world ----
((identifier) @type
  (#match? @type "^(->$|([^.]*[.])*[A-Z])"))

; ---- Defined names (binding names) ----
; The head name of the right-hand side is also captured and tested with predicates. It gets the same capture name as
; the other patterns, so that one node never gets different capture names.

; Names of bindings whose right-hand side starts with the type world (type annotations). Example: `f : -> Num Num ,`, `x : (Maybe Num) ,`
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

; Other binding names (definitions). When the head of the right-hand side is a name starting with `_`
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

; When the head of the right-hand side is another name (@_plain is a capture used only for the test; it gets no color)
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

; When the head of the right-hand side is not a name (lambda, binding, sugar, literal, etc.)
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

; Bindings without a right-hand side (incomplete)
(binding
  name: (identifier) @function
  !value
  (#not-match? @function "^_|^(->$|([^.]*[.])*[A-Z])"))

; ---- %n and _ ----
(positional) @variable.parameter
(reserved) @variable.builtin

; ---- Names ----
; Names starting with `_` (names invisible outside their namespace). Also used in definition position
((identifier) @variable.other.member.private
  (#match? @variable.other.member.private "^_"))

; Other names (constructors and functions) get no color

; ---- Symbols ----
["(" ")"] @punctuation.bracket
[":" ","] @punctuation.delimiter
(lambda) @punctuation.special
