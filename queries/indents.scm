; Ranuncula indentation (for Helix). Follows the rules of rana fmt:
; - After a line break inside brackets, the indent is the indent of the line that opened the bracket + 2. A `)` at the start of a line aligns with the line that opened the bracket
; - Sugars with parallel elements align the second and later elements with the column of the first element
;   (the value of #case, the constructor of #new and the original value of #copy come first, and alignment is with the element after them)

[
  (list)
  (sugar)
  (declaration)
  (fmt)
] @indent

")" @outdent

; Element sequences: #list #array #set #bytes #map #pipe #pipef #then #io
((sugar
  name: (sugar_name) @_name
  .
  (_) @anchor) @align
  (#any-of? @_name "list" "array" "set" "bytes" "map" "pipe" "pipef" "then" "io"))

; A value first, followed by the sequence: #case arms, #new #copy fields
((sugar
  name: (sugar_name) @_name
  .
  (_)
  .
  (_) @anchor) @align
  (#any-of? @_name "case" "new" "copy"))
