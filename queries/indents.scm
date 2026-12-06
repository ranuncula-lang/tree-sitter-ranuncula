; Ranuncula の字下げ (Helix 向け)。rana fmt の規則に合わせる:
; - 括弧の中で改行した後の字下げは、括弧を開いた行の字下げ + 2。行の先頭の `)` は、括弧を開いた行に揃える
; - 並列の要素を持つ構文糖は、2 つ目以降の要素を最初の要素の列に揃える
;   (#case の値、#new のコンストラクタ、#copy の元の値は先頭に置き、その次の要素に揃える)

[
  (list)
  (sugar)
  (declaration)
  (fmt)
] @indent

")" @outdent

; 要素の並び: #list #array #set #bytes #map #pipe #pipef #then #io
((sugar
  name: (sugar_name) @_name
  .
  (_) @anchor) @align
  (#any-of? @_name "list" "array" "set" "bytes" "map" "pipe" "pipef" "then" "io"))

; 先頭に値を置き、その後ろに並ぶ: #case のアーム、#new #copy のフィールド
((sugar
  name: (sugar_name) @_name
  .
  (_)
  .
  (_) @anchor) @align
  (#any-of? @_name "case" "new" "copy"))
