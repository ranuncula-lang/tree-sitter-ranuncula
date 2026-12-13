; Ranuncula 0.5 text objects (for Helix)
;   mf / ]f: function (a binding `name: value`, inside is the right side; a lambda, inside is its body)
;   ma / ]a: lambda parameter
;   me / ]e: arm of case or handle `| pattern -> body`. inside is the body
;   mt / ]t: type definition. inside is a constructor
;   mc / ]c: comment

(binding
  value: (expression) @function.inside) @function.around
(lambda
  body: (expression) @function.inside) @function.around

(lambda
  [
    (identifier)
    (wildcard)
    (parenthesized)
  ] @parameter.inside @parameter.around)

(arm
  body: (expression) @entry.inside) @entry.around
(handler_arm
  body: (expression) @entry.inside) @entry.around

(type_definition
  (constructor) @class.inside) @class.around

(comment) @comment.inside
(comment)+ @comment.around
(doc_comment) @comment.inside
(doc_comment)+ @comment.around
