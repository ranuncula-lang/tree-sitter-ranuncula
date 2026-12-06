; Ranuncula の局所的な名前 (Helix 向け)
;
; 範囲:
; - 束縛の右辺 (body)。式の中の束縛は、その右辺の中と、同じ並びの後ろの式から見える
;   (仕様「束縛」: 束縛の名前は自分の右辺 (再帰) と、続く本体から見える)
; - #case のアーム。パターンの変数はアームの本体から見える
; - 束縛を含む括弧 `(x : 1 , + x 1)`
; 名前空間の名前 (トップレベルの定義) は範囲の外 (ファイル全体) の名前なので、ここでは扱わない。

(body) @local.scope
(arm) @local.scope
((list
  (binding)) @local.scope)

; 式の中の束縛 (右辺と括弧の中の束縛だけ。名前空間の直下の定義は除く)
(body
  (binding
    name: (identifier) @local.definition.variable))
(list
  (binding
    name: (identifier) @local.definition.variable))

; 分解の束縛 `(コンストラクタ 変数...) : 式`
(binding
  name: (list
    (expression
      .
      (identifier)
      (identifier) @local.definition.variable)))

; ラムダの名前付きの引数 `\ #(名前 型) ,`
(parameters
  (sugar
    !name
    .
    (identifier) @local.definition.variable.parameter))

; #case のパターンの変数 (コンストラクタの後ろの名前。入れ子のパターンを含む)
(arm
  pattern: (expression
    .
    (identifier)
    (identifier) @local.definition.variable))
(arm
  pattern: (expression
    (list
      (expression
        .
        (identifier)
        (identifier) @local.definition.variable))))

(identifier) @local.reference
