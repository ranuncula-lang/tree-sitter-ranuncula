# tree-sitter-ranuncula

A tree-sitter grammar for the language Ranuncula 0.11, with queries for Helix (highlighting, indentation, text objects, locals). The language is described in `docs/reference.typ` in [ranuncula-lang/Ranuncula](https://github.com/ranuncula-lang/Ranuncula). Ranuncula 0.4 sources (items separated by layout, `ns`, interpolation with `{ }`) are not read.

It reads the lexical elements, items ended by `,`, definitions, namespaces, effects, `project { }`, expressions, `case` and `handle` arms and patterns. It has no meaning such as type checking.

## Grammar notes

- Items (A48): directly in a file and in `Name: { }`, `{ }`, `do { }`, `effect Name { }` and `project { }`, every item ends with `,`, also the last one. Line breaks and indentation have no meaning, so the grammar has no external scanner. A missing `,` (E0119 in Rana) becomes an `ERROR` or `MISSING` node.
- `,` inside `( )`, `[ ]`, `%{ }` or an effect row is a syntax error in Rana (here an `ERROR` node).
- The `{ }` right after `Eff` is an `effect_row`: effects separated by spaces, such as `Eff {Io (Fail Error)} a` (A51). `Eff` without a row (`@(Eff r)`) is a `type_name` inside an `effect_type`.
- The right side of a binding is not classified as a type annotation or a value: both are parsed as an `expression`, in which `->` is an `operator`. The classification needs to know which names are types, which only Rana knows.
- A string interpolation is `\(expression)` (A52). `{` and `}` in a string are ordinary characters.
- Names: a `type_name` is a name whose last `.`-separated part starts with an ASCII upper-case letter (`Maybe`, `Geo.Shape`). An `operator` is a name made of symbol characters (`+`, `<=`, `|>`). Every other name is an `identifier` (`fold-left`, `even?`, `List.map`, `_a`). A name whose last part is `_` and an upper-case letter (`_Positive`, private since 0.4) is a `type_name`.

## Node types

- `source_file`: the whole source. A leading `shebang`, then items, each ended by `,`.
- `binding`: `name: value`. `name` is an `identifier`, an `operator`, a `wildcard`, a destructuring `parenthesized` pattern or an `implementation_name` (`inspect@Point`, `convert @Num @Text` for a declaration with two or more kinds of holes, `Geo.area @Hex` with a full name, A71; the full name is one `identifier`). The clauses `where_clause` and `deprecated_clause` follow, before the `,`.
- `type_definition` with `constructor` (`constructor_name`; every constructor follows `|`, A49) and `derive_clause`; `alias_definition`.
- `strict_field`: `!` and the type after it (`!Num`, `!a`, `!(List Num)`), a strict field of a constructor (A62). Inside `(items !(List Num))` it is an atom of the `expression`. `!` before a character that is not a symbol is always this mark, so `!x` is not a name; `!=` and `!!x` are.
- `namespace` (`Name: { }`, the name is a `namespace_name`) and `namespace_alias` (`G: Geo.Shapes`) (A50).
- `project` with `project_item` (`property: value`).
- `effect_definition`: `effect Name params { op: Type, ... }`. `effect_type`: `Eff` with an optional `effect_row`.
- `block_body`: `{ items }`, used by `block`, `do`, `namespace` and `effect_definition`. `bind_step` is `name <- expression` in `do { }`.
- `expression`: a sequence of atoms, optionally ending with a `lambda`, `case`, `do`, `extern`, `handle` or `resume`.
- `lambda`: `\params. body`. `handle` with `handler_arm` (`| Effect.op pattern -> body`, `| pure x -> body`; the fields `operation`, `pattern`, `body`). `resume`: `resume v`. `case` with `arm` (`| pattern if guard -> body`), `pattern`.
- Atoms: `parenthesized`, `list`, `map` (`%{ }`), `block`, `effect_type`, `record` (`#record(`, `#copy(`, `#re(`; the name is a `sugar_name`), `string` (`string_content`, `escape_sequence`, `interpolation`), `integer`, `rational`, `float`, `version` (`0.5.0`), `invalid_number`, `type_argument` (`@Type`), `spread` (`..rest`), `range_operator` (`..` and `..=` in `[1 .. 5]`), `wildcard` (`_`), `type_name`, `operator`, `identifier`.
- `comment` (`;` to the end of the line), `doc_comment` (`;;;`, picked up by `rana doc`), `shebang`.

## Queries

### Highlighting (queries/highlights.scm)

- Comments, documentation comments, `#!`: `comment`, `comment.line.documentation`, `keyword.directive`.
- Strings, escapes, the `\(` and `)` of an interpolation: `string`, `constant.character.escape`, `punctuation.special`.
- Numbers: `constant.numeric.integer` (integers), `constant.numeric` (decimals, fractions, versions), `constant.numeric.float` (`f`).
- The 14 reserved words: `keyword`. `pure` in an arm of `handle` is also a `keyword`.
- Namespace names, constructor names in type definitions, other type-world names: `namespace`, `constructor`, `type`.
- Names of bindings and of implementations (`inspect` in `inspect@Point`): `function`. Items of `project { }`: `variable.other.member`. `x` in `x <- ...`: `variable`. Lambda parameters: `variable.parameter`. The operation in an arm of `handle`: `function`.
- Names starting with `_` (private names and holes): `variable.other.member.private`. `_` alone: `variable.builtin`.
- `#record(`, `#copy(`, `#re(`: `function.macro`.
- The `!` of a strict field (`| Acc !Num (items !(List Num))`): `keyword.storage.modifier`. The type after it is highlighted as usual.
- Symbol names, `->`, `<-`: `operator`. `\`, `.`, `@`, `..`, `..=`: `punctuation.special`. Brackets (also the `{ }` of an effect row): `punctuation.bracket`. `:`, `|` and `,`: `punctuation.delimiter`.

Each node is matched by at most one pattern, so the result does not depend on how an editor orders patterns.

### Indentation (queries/indents.scm)

Indentation is only for the eye (A48). It follows the rules of `rana fmt`.

- A line that continues a binding or definition (`where`, `derive`, `deprecated`, `|>`, `|`) is indented 2 more than the line that starts it.
- A line inside brackets (also an effect row) is indented 2 more than the line with the opening bracket. A closing bracket at the start of a line aligns with that line.
- Inside `[ ]` and `%{ }`, when the first element is on the line of the opening bracket, the following elements align with it.

### Text objects (queries/textobjects.scm)

- `mf` `]f` (`function`): a binding (inside: the right side) and a lambda (inside: its body).
- `ma` `]a` (`parameter`): a lambda parameter.
- `me` `]e` (`entry`): an arm of `case` or `handle` (inside: the body).
- `mt` `]t` (`class`): a type definition (inside: a constructor).
- `mc` `]c` (`comment`): comments (around: consecutive comment lines).

### Locals (queries/locals.scm)

- Scopes: a lambda, a `case` arm, an arm of `handle`, a block `{ }` and `do { }`.
- Definitions: bindings in a block or `do { }` (visible in the whole block, in any order), `x` in `x <-`, variables of destructuring bindings, lambda parameters (also `x` in `\(x Num)` and in `\(Pair a b)`), variables in `case` patterns (also inside constructor patterns, lists and `..rest`) and in the patterns of `handle` arms.
- Names directly in a file or a namespace are visible everywhere (across files) and are not handled. Use `rana lsp` for go to definition.

### Limitations

- Constructors without arguments in patterns cannot be told apart from pattern variables by name when they are lower-case; constructors are upper-case (or `_` and upper-case), so they are `type_name` nodes.
- Some inputs that Rana rejects (an annotation that is not a type, a misplaced `project { }`, a `spec` value outside `project`) are not errors in this grammar.
- This grammar produces no diagnostics with messages (unparsable parts become `ERROR` nodes). Use `rana lsp` or `rana check`. The list of diagnostic codes is `docs/errors.md` in the Ranuncula repository.

## Using with Helix

Add the following to `~/.config/helix/languages.toml`. Put `rana` (Rana 0.11.0 or later) on your `PATH`.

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
- `language-servers`: `rana lsp` is an LSP server over standard input and output (diagnostics, hover, go to definition, completion, formatting, and a quickfix that inserts a missing `,`).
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

`test/corpus/spec_examples.txt` holds the code examples of the 0.11 reference (`docs/reference.typ` in the Ranuncula repository) that `rana fmt` accepts (24 of 41; the others are fragments such as the list of reserved words). Regenerate it when the specification changes.

```bash
python3 scripts/gen_spec_examples.py ../Ranuncula/docs/reference.typ rana
```

```bash
npx tree-sitter test --update
```

The generated parser (`src/parser.c`) is also committed. It is generated with ABI 14, so older tree-sitter libraries can load it too.

## License

Mozilla Public License 2.0 (MPL-2.0). See [LICENSE](LICENSE).
