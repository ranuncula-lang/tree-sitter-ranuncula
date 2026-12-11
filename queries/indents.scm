; Ranuncula 0.5 indentation (for Helix). Indentation is only for the eye (A48); it follows the rules of rana fmt:
; - Directly in a file, a namespace or `{ }`, a line that continues an item (`where`, `derive`, `deprecated`, `|>`, `>>`,
;   `|`) is indented 2 more than the line that starts the item: the binding or definition is an indent node. Several indent
;   nodes that start on the same line count once (Helix), so `f: \x. case x` indents its arms once.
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
  (effect_row)
  (list)
  (map)
  (record)
] @indent

[")" "]" "}"] @outdent

((list . "[" . (_) @anchor) @align)
((map . "%{" . (_) @anchor) @align)
