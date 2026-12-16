; Ranuncula 0.5 highlighting (for Helix)
;
; Each node is matched by at most one pattern (overlaps are removed with the predicates #match? / #not-match?),
; so the result does not depend on how an editor orders patterns.
;
; Names of the type world (types, constructors, namespaces) are type_name nodes: names whose last `.`-separated
; part starts with an ASCII upper-case letter.

; ---- Comments ----
(doc_comment) @comment.line.documentation
(comment) @comment
(shebang) @keyword.directive

; ---- Strings ----
(escape_sequence) @constant.character.escape
(string) @string
(interpolation
  "\\(" @punctuation.special
  ")" @punctuation.special)

; ---- Numbers ----
(integer) @constant.numeric.integer
(rational) @constant.numeric
(float) @constant.numeric.float
(version) @constant.numeric

; ---- Keywords ----
[
  "type"
  "alias"
  "case"
  "if"
  "where"
  "has"
  "derive"
  "deprecated"
  "do"
  "project"
  "extern"
  "effect"
  "handle"
  "resume"
] @keyword



; ---- Type world ----
(namespace_name) @namespace
(constructor_name) @constructor
(type_name) @type

; ---- Defined names ----
; Binding names (except names starting with `_`, which are private)
(binding
  name: [(identifier) (operator)] @function
  (#not-match? @function "^_"))
(implementation_name
  name: [(identifier) (operator)] @function
  (#not-match? @function "^_"))
; The items of project { }
(property) @variable.other.member
(bind_step name: (identifier) @variable)

; The operation an arm of handle handles (Ask.ask)
(handler_arm operation: (identifier) @function
  (#not-eq? @function "pure"))
; `pure` in the arm of handle for the final value
(handler_arm operation: (identifier) @keyword
  (#eq? @keyword "pure"))

; Lambda parameters
(lambda (identifier) @variable.parameter
  (#not-match? @variable.parameter "^_"))

; ---- Names starting with `_` (private names and holes such as _a) ----
((identifier) @variable.other.member.private
  (#match? @variable.other.member.private "^_"))
(wildcard) @variable.builtin

; ---- Sugars ----
(record name: (sugar_name) @function.macro)

; ---- Operators and punctuation ----
(operator) @operator
(strict_field "!" @keyword.storage.modifier)
["->" "<-"] @operator
["\\" "." "@" ".." "..="] @punctuation.special
["(" "[" "]"] @punctuation.bracket
; `)` of parentheses and of `#record(`; the `)` of an interpolation is punctuation.special (above)
(parenthesized ")" @punctuation.bracket)
(has_type ")" @punctuation.bracket)
(record ")" @punctuation.bracket)
(block_body ["{" "}"] @punctuation.bracket)
(project ["{" "}"] @punctuation.bracket)
(effect_row ["{" "}"] @punctuation.bracket)
(map ["%{" "}"] @punctuation.bracket)
[":" "|" ","] @punctuation.delimiter
