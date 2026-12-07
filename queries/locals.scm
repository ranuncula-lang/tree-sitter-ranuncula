; Ranuncula locals (for Helix)
;
; Scopes:
; - The right-hand side of a binding (body). A binding inside an expression is visible in its right-hand side and in the following expressions of the same sequence
;   (reference "Bindings": a binding's name is visible in its own right-hand side (recursion) and in the following body)
; - #case arms. Pattern variables are visible in the arm body
; - Parentheses containing bindings `(x : 1 , + x 1)`
; Namespace names (top-level definitions) are names outside any scope (the whole file), so they are not handled here.

(body) @local.scope
(arm) @local.scope
((list
  (binding)) @local.scope)

; Bindings inside expressions (only bindings in right-hand sides and parentheses; definitions directly in a namespace are excluded)
(body
  (binding
    name: (identifier) @local.definition.variable))
(list
  (binding
    name: (identifier) @local.definition.variable))

; Destructuring bindings `(constructor variable...) : expr`
(binding
  name: (list
    (expression
      .
      (identifier)
      (identifier) @local.definition.variable)))

; Named lambda parameters `\ #(name type) ,`
(parameters
  (sugar
    !name
    .
    (identifier) @local.definition.variable.parameter))

; Variables in #case patterns (names after the constructor, including nested patterns)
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
