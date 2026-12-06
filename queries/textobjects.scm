; Ranuncula text objects (for Helix)
;   mf / ]f: function (binding `name : expr`). inside is the right-hand side
;   ma / ]a: lambda parameter types (the Num in `\ Num Num ,`)
;   me / ]e: #case arm `(pattern , body)`. inside is the body
;   mt / ]t: type definition (#sum)
;   mc / ]c: comment

; Bindings. Both those whose right-hand side starts with a lambda and value definitions are selected as functions
(binding
  value: (body) @function.inside) @function.around

; Lambda parameters
(parameters
  [
    (identifier)
    (list)
    (sugar)
    (reserved)
  ] @parameter.inside @parameter.around)

; #case arms
(list
  (arm
    body: (body) @entry.inside)) @entry.around

; Type definitions
((declaration
  name: (sugar_name) @_name
  (binding
    value: (body) @class.inside)) @class.around
  (#eq? @_name "sum"))

; Comments
(comment) @comment.inside
(comment)+ @comment.around
(doc_comment) @comment.inside
(doc_comment)+ @comment.around
