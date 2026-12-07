# tree-sitter-ranuncula

A tree-sitter grammar for the language Ranuncula (Ranuncula 0.1; the Ranuncula reference is `docs/reference.typ` in [ranuncula-lang/Ranuncula](https://github.com/ranuncula-lang/Ranuncula)), with queries for Helix (highlighting, indentation, text objects, locals).

It reads the lexical elements (comments, strings, numbers, names, symbols), binding sequences, `#case` arms and nested sugars. It has no meaning such as type checking. Tokenization follows the lexer of Rana (`src/lexer.ml`), and binding sequences are read as in the reference section "Grammar". No external scanner (C) is used.

## Grammar notes

- Binding sequences `binding , expr`: the `,` is taken by "the innermost binding that has not yet taken a `,`" (reference "Grammar"). Preferring the LR shift (`prec.right`) gives exactly this rule.
- Sugars in binding position (`#sum` `#derive` `#ns` `#as` `#deprecated` `#extern` `#project`) are `declaration` nodes and take a `,` just like bindings.
- Inside a sugar: "a sequence of atoms, followed by a sequence starting with a binding" (`main` in `#ns(main f : 1 , g : 2)` and the bindings after it).
- Brackets whose contents have the form `expr , body` become an `arm` node (a `#case` arm).
- The `,` directly inside a namespace (and in single-source mode) only separates bindings, while the `,` inside an expression stacks the context (D67). The grammar reads both with the same rule, and the tree is the same flat list of bindings: the difference is in the meaning (scopes), not in the syntax tree. `queries/locals.scm` gives scopes only to bindings inside expressions.

## Node types

| Node | Contents |
|---|---|
| `source_file` | The whole source. A leading `shebang` and a binding sequence (the bindings of single-source mode, `#ns(...) , #ns(...)`, etc.) |
| `binding` | `name : expr`. `name` is an `identifier` or a destructuring `list`. `value` is a `body` |
| `body` | The right-hand side of a binding and the body of an arm (a binding sequence and a final expression) |
| `parameters` | `\ types...` (lambda parameters). `lambda` is `\` |
| `declaration` | A sugar in binding position. `name` is a `sugar_name` |
| `expression` | Function application (a sequence of atoms) |
| `list` | `( ... )` |
| `arm` | `(pattern , body)`. `pattern` is an `expression`, `body` is a `body` |
| `sugar`, `sugar_name` | `#name( ... )` and `#( ... )` (`#case`, `#list`, `#map`, etc.) |
| `comment` | From `;` outside strings to the end of the line (D60; may start in the middle of a token) |
| `doc_comment` | From `;;;` to the end of the line (a documentation comment; picked up by `rana doc`) |
| `shebang` | A `#!` line at the start of the file (D50) |
| `string`, `string_content`, `escape_sequence` | Strings. Escapes (`\n` `\t` `\r` `\"` `\\` `\u{XXXX}`) are separate nodes |
| `fmt`, `fmt_string`, `fmt_content`, `interpolation`, `brace_escape` | `#fmt("...")`. `{name}` is an `interpolation`, `{{` and `}}` are `brace_escape` |
| `integer` | Decimal, hexadecimal (`0x`), binary (`0b`), digit separators (`_`), negative numbers (`-3`, `~3`; D45) |
| `rational` | `Num` decimals, exponent notation and fractions (`1.5e-3`, `1/3`, `-22/7`; D61) |
| `float` | `Float` literals with the suffix `f` (`0.1f`, `1f`, `-2.5e3f`; D61) |
| `invalid_number` | Words that start with a digit (or `-` or `~` and a digit) but are not a number (a syntax error in Rana) |
| `identifier` | Names (`num.add`, `+`, `<=`, `even?`, `->`, `Maybe`, `_x`, etc.) |
| `positional` / `reserved` | `%n` / `_` |

## Queries

### Highlighting (queries/highlights.scm)

| Target | Capture name |
|---|---|
| Comments / `;;;` comments / a leading `#!` line | `comment` / `comment.line.documentation` / `keyword.directive` |
| Strings / escapes (including `{{` `}}` in `#fmt`) | `string` / `constant.character.escape` |
| `{` `}` of `#fmt` / the name inside | `punctuation.special` / `variable` |
| Integers / Num decimals and fractions / Float (`f`) | `constant.numeric.integer` / `constant.numeric` / `constant.numeric.float` |
| The type world (names starting with an ASCII upper-case letter, names whose last part starts with an upper-case letter as in `geo.Shape`, `->`) | `type` |
| Sugar names (`#name`) | `function.macro` (the `#` of `#( )` is `punctuation.special`) |
| The namespace name in `#ns(name` | `namespace` |
| `%n` / `_` | `variable.parameter` / `variable.builtin` |
| Binding names | `function` |
| Names of type annotations (bindings whose right-hand side starts with a type-world name, or with brackets starting with one) | `label` |
| Names starting with `_` | `variable.other.member.private` |
| `(` `)` / `:` `,` / `\` | `punctuation.bracket` / `punctuation.delimiter` / `punctuation.special` |

The patterns are written so that at most one pattern matches each node. So the result is the same regardless of how an editor uses pattern order to decide priority.

### Indentation (queries/indents.scm)

Follows the rules of `rana fmt`.

- A line break inside brackets (`( )`, `#name( )`) indents to the indent of the line that opened the bracket + 2. A `)` at the start of a line aligns with the line that opened the bracket.
- The elements of `#list` `#array` `#set` `#bytes` `#map` `#pipe` `#pipef` `#then` `#io` align with the column of the first element.
- `#case` arms and the fields of `#new` `#copy` align with the column of the element after the value (the constructor, the original value).

### Text objects (queries/textobjects.scm)

| Helix key | Target | inside |
|---|---|---|
| `mf` `]f` (`function`) | A binding `name : expr` (including value definitions) | The right-hand side |
| `ma` `]a` (`parameter`) | Lambda parameter types (`Num` and `#(xs _)` in `\ Num #(xs _) ,`) | The same |
| `me` `]e` (`entry`) | A `#case` arm `(pattern , body)` | The body |
| `mt` `]t` (`class`) | A type definition `#sum(...)` | The constructors |
| `mc` `]c` (`comment`) | Comments (consecutive comment lines together for around) | One line |

### Locals (queries/locals.scm)

- Scopes: the right-hand side of a binding (`body`), `#case` arms, brackets that contain bindings.
- Definitions: binding names inside expressions, variables of destructuring bindings (`a` `b` in `(pair a b) : p ,`), named lambda parameters (`xs` in `\ #(xs _) ,`), variables in `#case` patterns (names after the constructor, including nested patterns).
- Definitions directly in a namespace (top-level names) span files and are not handled. Use `rana lsp` for go to definition.

### Limitations

- Names starting with `_` are `variable.other.member.private` even in definition position.
- Constructors without arguments in patterns (`none` in `some none , ...`) are also treated as pattern variables (they cannot be told apart without looking the names up).
- Some inputs that Rana rejects as syntax errors (`%0`, `#ns` where `#ns` is not allowed, `(a , b)` outside `#case`, etc.) are not errors in this grammar.
- This grammar produces no diagnostics with messages (unparsable parts become tree-sitter `ERROR` nodes). Use `rana lsp` or `rana check` for diagnostics. The list of Rana's diagnostic codes is `docs/errors.md` in the Ranuncula repository.

## Using with Helix

Add the following to `~/.config/helix/languages.toml`. Put `rana` (Rana 0.1.0 or later; Draft-period 0.27.2 or later also works) on your `PATH`.

```toml
[language-server.rana]
command = "rana"
args = ["lsp"]

[[language]]
name = "ranuncula"
scope = "source.ranuncula"
file-types = ["rncl"]
comment-token = ";;"
roots = ["proj.rncl", "main.rncl"]
indent = { tab-width = 2, unit = "  " }
grammar = "ranuncula"
language-servers = ["rana"]
formatter = { command = "rana", args = ["fmt"] }
auto-format = false

[[grammar]]
name = "ranuncula"
source = { git = "https://github.com/ranuncula-lang/tree-sitter-ranuncula", rev = "main" }
```

- `formatter`: called without a file name, `rana fmt` formats standard input to standard output. A source with a syntax error is not formatted and the exit code is 2 (Helix leaves the buffer unchanged). With `auto-format = true`, it formats on every save. Without `formatter`, the formatting of `rana lsp` (`textDocument/formatting`) is used. The result is the same.
- `language-servers`: `rana lsp` is an LSP server over standard input and output (diagnostics, hover, go to definition, completion, formatting).
- To pin the grammar, set `rev` to a commit hash.

Fetch and build the grammar.

```bash
hx --grammar fetch
```

```bash
hx --grammar build
```

Install the queries (copy `queries` from the repository fetched by `hx --grammar fetch`).

```bash
mkdir -p ~/.config/helix/runtime/queries/ranuncula
```

```bash
cp ~/.config/helix/runtime/grammars/sources/ranuncula/queries/*.scm ~/.config/helix/runtime/queries/ranuncula/
```

Check it. It works when Highlight, Textobject and Indent for `ranuncula` show ✓ and `rana` appears under Language server.

```bash
hx --health ranuncula
```

From `;` to the end of the line is a comment (D60), so `comment-token = ";;"` comments out whole lines.

## Development

```bash
npm install
```

```bash
npx tree-sitter generate --abi 14
```

```bash
npm test
```

`npm test` runs the following three.

- `tree-sitter test`: syntax tree tests (`test/corpus/`) and highlighting tests (`test/highlight/`)
- `scripts/check_no_error.sh`: the syntax trees of the reference examples (`test/corpus/reference_all.txt`) contain no `ERROR` or `MISSING`
- `scripts/check_queries.sh`: the captures of the indentation, text object and locals queries equal `test/queries/*.expected`

`test/corpus/reference_all.txt` holds the code examples of the Ranuncula reference (`docs/reference.typ` in the Ranuncula repository) that Rana does not reject as syntax errors (65 of 112). The example sources are copied from the reference as they are. Regenerate it when the reference changes.

```bash
python3 scripts/gen_reference_examples.py ../Ranuncula/docs/reference.typ rana
```

```bash
npx tree-sitter test --update
```

The generated parser (`src/parser.c`) is also committed. It is generated with ABI 14, so older tree-sitter libraries can load it too.
