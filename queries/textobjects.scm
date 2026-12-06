; Ranuncula のテキストオブジェクト (Helix 向け)
;   mf / ]f: 関数 (束縛 `名前 : 式`)。inside は右辺
;   ma / ]a: ラムダの引数の型 (`\ Num Num ,` の Num)
;   me / ]e: #case のアーム `(パターン , 本体)`。inside は本体
;   mt / ]t: 型の定義 (#sum)
;   mc / ]c: コメント

; 束縛。右辺がラムダで始まるものも、値の定義も、関数として選ぶ
(binding
  value: (body) @function.inside) @function.around

; ラムダの引数
(parameters
  [
    (identifier)
    (list)
    (sugar)
    (reserved)
  ] @parameter.inside @parameter.around)

; #case のアーム
(list
  (arm
    body: (body) @entry.inside)) @entry.around

; 型の定義
((declaration
  name: (sugar_name) @_name
  (binding
    value: (body) @class.inside)) @class.around
  (#eq? @_name "sum"))

; コメント
(comment) @comment.inside
(comment)+ @comment.around
(doc_comment) @comment.inside
(doc_comment)+ @comment.around
