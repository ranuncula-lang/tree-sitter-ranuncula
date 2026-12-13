; Ranuncula 0.5 locals (for Helix)
;
; Scopes: a lambda, a case arm, an arm of handle, a block `{ }` and `do { }`. Bindings in a block are visible in the whole block (the order does not
; matter; A1), parameters in the lambda, pattern variables in the arm, and `x <-` in the rest of the do block.
; Names directly in a file or a namespace are visible everywhere, so they are not handled here.

(lambda) @local.scope
(arm) @local.scope
(handler_arm) @local.scope
(block) @local.scope
(do) @local.scope

; Bindings in a block and in do { }
(block
  (block_body
    (binding
      name: (identifier) @local.definition.variable)))
(do
  (block_body
    (binding
      name: (identifier) @local.definition.variable)))
(bind_step
  name: (identifier) @local.definition.variable)

; Destructuring bindings `(Constructor x y): value` (the names after the constructor)
(binding
  name: (parenthesized
    (expression
      (identifier) @local.definition.variable)))

; Lambda parameters: `\x y`, `\(x Num)` and destructuring `\(Pair a b)`
(lambda
  (identifier) @local.definition.variable.parameter)
(lambda
  (parenthesized
    (expression
      .
      (identifier) @local.definition.variable.parameter)))
(lambda
  (parenthesized
    (expression
      .
      (type_name)
      (identifier) @local.definition.variable.parameter)))

; Variables in case patterns (also inside constructor patterns, lists and `..rest`)
(arm
  pattern: (pattern
    (identifier) @local.definition.variable))
(arm
  pattern: (pattern
    (parenthesized
      (expression
        (identifier) @local.definition.variable))))
(arm
  pattern: (pattern
    (list
      (identifier) @local.definition.variable)))
(arm
  pattern: (pattern
    (list
      (spread
        (identifier) @local.definition.variable))))

; Variables in the patterns of the arms of handle (`| Ask.ask x -> ...`, `| pure x -> ...`)
(handler_arm
  pattern: (pattern
    (identifier) @local.definition.variable))
(handler_arm
  pattern: (pattern
    (parenthesized
      (expression
        (identifier) @local.definition.variable))))

(identifier) @local.reference
