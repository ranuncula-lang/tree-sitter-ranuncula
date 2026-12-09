# tree-sitter-ranuncula

A tree-sitter grammar for the language Ranuncula 0.2, with queries for Helix (highlighting, indentation, text objects, locals). The syntax is specified in `docs/ranuncula-0.2-syntax.typ` (the differences from 0.1) and `docs/reference.typ` in [ranuncula-lang/Ranuncula](https://github.com/ranuncula-lang/Ranuncula). Ranuncula 0.1 sources (`#ns(`, `#case(`, `,` sequences) are not read.

It reads the lexical elements, lines and their continuations, definitions, namespaces, `project { }`, expressions, `case` arms and patterns. It has no meaning such as type checking.

## Grammar notes

- Lines: directly in a file, in `ns Name { }`, in `{ }` and in `do { }`, a line break separates bindings. An external scanner (`src/scanner.c`) produces the line break token only where the grammar expects one. It produces none before a line that continues the previous one (a line starting with `where`, `derive`, `deprecated`, `|>`, `>>` or `|`, unless followed by `:`) and none before a closing bracket. Blank lines and comment lines are skipped.
- Inside `( )`, `[ ]` and `%{ }`, line breaks are spaces.
- `,` outside strings is a space.
- The right side of a binding is not classified as a type annotation or a value: both are parsed as an `expression`, in which `->` is an `operator`. The classification needs to know which names are types, which only Rana knows.
- The inside of a string interpolation `{ }` is a block (bindings, line breaks and the last expression).
- Names: a `type_name` is a name whose last `.`-separated part starts with an ASCII upper-case letter (`Maybe`, `Geo.Shape`). An `operator` is a name made of symbol characters (`+`, `<=`, `|>`). Every other name is an `identifier` (`fold-left`, `even?`, `List.map`, `_a`).

## Node types

- `source_file`: the whole source. A leading `shebang`, then lines.
- `binding`: `name: value`. `name` is an `identifier`, an `operator`, a `wildcard`, a destructuring `parenthesized` pattern or an `implementation_name` (`show@Point`). Continuation clauses `where_clause` and `deprecated_clause` follow.
- `type_definition` with `constructor` (`constructor_name`) and `derive_clause`; `alias_definition`.
- `namespace` (`ns Name { }`, the name is a `namespace_name`) and `namespace_alias` (`ns G: Geo.Shapes`).
- `project` with `project_item` (`property: value`).
- `block_body`: `{ lines }`, used by `block`, `do` and `namespace`. `bind_step` is `name <- expression` in `do { }`.
- `expression`: a sequence of atoms, optionally ending with a `lambda`, `case`, `do` or `extern`.
- `lambda`: `\params -> body`. `case` with `arm` (`| pattern if guard -> body`), `pattern`.
- Atoms: `parenthesized`, `list`, `map` (`%{ }`), `block`, `record` (`#record(`, `#copy(`, `#re(`; the name is a `sugar_name`), `string` (`string_content`, `escape_sequence`, `interpolation`), `integer`, `rational`, `float`, `version` (`0.2.1`), `invalid_number`, `type_argument` (`@Type`), `spread` (`..rest`), `wildcard` (`_`), `type_name`, `operator`, `identifier`.
- `comment` (`;` to the end of the line), `doc_comment` (`;;;`, picked up by `rana doc`), `shebang`.

## Queries

### Highlighting (queries/highlights.scm)

- Comments, documentation comments, `#!`: `comment`, `comment.line.documentation`, `keyword.directive`.
- Strings, escapes, interpolation braces: `string`, `constant.character.escape`, `punctuation.special`.
- Numbers: `constant.numeric.integer` (integers), `constant.numeric` (decimals, fractions, versions), `constant.numeric.float` (`f`).
- The 12 reserved words: `keyword`.
- Namespace names, constructor names in type definitions, other type-world names: `namespace`, `constructor`, `type`.
- Names of bindings and of implementations (`show` in `show@Point`): `function`. Items of `project { }`: `variable.other.member`. `x` in `x <- ...`: `variable`. Lambda parameters: `variable.parameter`.
- Names starting with `_` (private names and holes): `variable.other.member.private`. `_` alone: `variable.builtin`.
- `#record(`, `#copy(`, `#re(`: `function.macro`.
- Symbol names, `->`, `<-`: `operator`. `\`, `@`, `..`: `punctuation.special`. Brackets: `punctuation.bracket`. `:` and `|`: `punctuation.delimiter`.

Each node is matched by at most one pattern, so the result does not depend on how an editor orders patterns.

### Indentation (queries/indents.scm)

Follows the rules of `rana fmt`.

- A line that continues a binding or definition (`where`, `derive`, `deprecated`, `|>`, `>>`, `|`) is indented 2 more than the line it continues.
- A line inside brackets is indented 2 more than the line with the opening bracket. A closing bracket at the start of a line aligns with that line.
- Inside `[ ]` and `%{ }`, when the first element is on the line of the opening bracket, the following elements align with it.

### Text objects (queries/textobjects.scm)

- `mf` `]f` (`function`): a binding (inside: the right side) and a lambda (inside: its body).
- `ma` `]a` (`parameter`): a lambda parameter.
- `me` `]e` (`entry`): a `case` arm (inside: the body).
- `mt` `]t` (`class`): a type definition (inside: a constructor).
- `mc` `]c` (`comment`): comments (around: consecutive comment lines).

### Locals (queries/locals.scm)

- Scopes: a lambda, a `case` arm, a block `{ }` and `do { }`.
- Definitions: bindings in a block or `do { }` (visible in the whole block, in any order), `x` in `x <-`, variables of destructuring bindings, lambda parameters (also `x` in `\(x Num)` and in `\(Pair a b)`), variables in `case` patterns (also inside constructor patterns, lists and `..rest`).
- Names directly in a file or a namespace are visible everywhere (across files) and are not handled. Use `rana lsp` for go to definition.

### Limitations

- Constructors without arguments in patterns cannot be told apart from pattern variables by name when they are lower-case; in 0.2 constructors are upper-case, so they are `type_name` nodes.
- Some inputs that Rana rejects (an annotation that is not a type, a misplaced `project { }`, a `spec` value outside `project`) are not errors in this grammar.
- This grammar produces no diagnostics with messages (unparsable parts become `ERROR` nodes). Use `rana lsp` or `rana check`. The list of diagnostic codes is `docs/errors.md` in the Ranuncula repository.

## Using with Helix

Add the following to `~/.config/helix/languages.toml`. Put `rana` (Rana 0.2.0 or later) on your `PATH`.

```toml
[language-server.rana]
command = "rana"
args = ["lsp"]

[[language]]
name = "ranuncula"
scope = "source.ranuncula"
file-types = ["rncl"]
comment-token = ";"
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

From `;` to the end of the line is a comment (D60), so `comment-token = ";"` comments out whole lines.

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
- `scripts/check_no_error.sh`: the syntax trees of the specification examples (`test/corpus/spec_examples.txt`) contain no `ERROR` or `MISSING`
- `scripts/check_queries.sh`: the captures of the indentation, text object and locals queries on `test/queries/sample.rncl` equal `test/queries/*.expected` (`--update` rewrites them)

`test/corpus/spec_examples.txt` holds the code examples of the 0.2 syntax specification (`docs/ranuncula-0.2-syntax.typ` in the Ranuncula repository) that `rana fmt` accepts (22 of 28; the others are fragments such as the list of reserved words). Regenerate it when the specification changes.

```bash
python3 scripts/gen_spec_examples.py ../Ranuncula/docs/ranuncula-0.2-syntax.typ rana
```

```bash
npx tree-sitter test --update
```

The generated parser (`src/parser.c`) is also committed. It is generated with ABI 14, so older tree-sitter libraries can load it too.
