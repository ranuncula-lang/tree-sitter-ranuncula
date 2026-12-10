; Ranuncula 0.4 indentation (for Helix). Follows the rules of rana fmt:
; - Directly in a file, a namespace or `{ }`, a line that continues the previous one (`where`, `derive`, `deprecated`, `|>`, `>>`,
;   `|`) is indented 2 more than the line it continues: the binding or definition is an indent node. Several indent nodes that
;   start on the same line count once (Helix), so `f: \x. case x` indents its arms once. (In 0.4 a line deeper than
;   its block continues the item (A44), so these indents keep the meaning of the code.)
; - Inside brackets, a line is indented 2 more than the line with the opening bracket. A closing bracket at the start of a line
;   aligns with the line that opened it
; - Inside `[ ]` and `%{ }`, when the first element is on the line of the opening bracket, the following elements align with it

[
  (binding)
  (type_definition)
  (alias_definition)
  (bind_step)
  (effect_definition)
  (block_body)
  (project)
  (parenthesized)
  (list)
  (map)
  (record)
] @indent

[")" "]" "}"] @outdent

((list . "[" . (_) @anchor) @align)
((map . "%{" . (_) @anchor) @align)
