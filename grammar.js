/**
 * @file The Ranuncula grammar, for highlighting, indentation, text objects and locals
 *
 * It targets Ranuncula 0.5 (docs/ranuncula-0.5-spec.typ in ranuncula-lang/Ranuncula). Tokenization follows
 * Rana (src/lexer.ml).
 *
 * - Items (A48): directly in a file and in `Name: { }`, `{ }`, `do { }`, `project { }` and `effect { }` every item ends
 *   with `,`, also the last one. Line breaks and indentation have no meaning, so there is no external scanner. A missing
 *   `,` and a `,` inside brackets or an effect row are errors.
 * - A namespace is `Name: { }` and an alias of a namespace `Name: Full.Name` (A50). Every constructor follows `|` (A49).
 * - The `{ }` right after `Eff` is an effect row, whose effects are separated by spaces (A51).
 * - Strings: `\(expr)` is an interpolation (A52).
 * - The right side of a binding is not classified (type annotation or value): both are parsed as an expression, where `->` of
 *   a type is an operator. Names whose last part starts with an uppercase letter are type_name nodes.
 * - It has no meaning such as type checking. It also accepts some inputs that Rana rejects as syntax errors.
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

// Characters that end a word: whitespace, brackets, `"`, `;`, `,`, `:`, `\`, `@`. A `.` also ends a lowercase name
// (`\x.body`, `\x y. body`), as in Rana
const D = String.raw`\s()\[\]{}";,:\\@`;

// Number literals. A single `_` may be placed between digits
const dec = '[0-9]+(_[0-9]+)*';
const hex = '0x[0-9a-fA-F]+(_[0-9a-fA-F]+)*';
const bin = '0b[01]+(_[01]+)*';
const neg = '-?';
// Symbol characters that operator names are made of (a word starting with them and then a letter, such as ?a or -x, is an identifier)
const SYM = String.raw`!$%&*+\-/<=>?^|~`;

module.exports = grammar({
  name: 'ranuncula',

  // Whitespace (space, tab and line break; a CR is accepted before a line feed) and comments
  extras: $ => [/[ \t\r\n]/, $.comment, $.doc_comment],

  word: $ => $.identifier,

  conflicts: $ => [
    [$.implementation_name, $._atom],
  ],

  rules: {
    // A leading `#!` line is a comment (D50)
    source_file: $ => seq(optional($.shebang), repeat($._item_comma)),
    shebang: _ => token(/#![^\n]*/),

    // Every item of a block ends with `,` (A48)
    _item_comma: $ => seq($._item, ','),

    _item: $ => choice(
      $.binding,
      $.type_definition,
      $.alias_definition,
      $.effect_definition,
      $.namespace,
      $.namespace_alias,
      $.project,
      $.bind_step,
      $.expression,
    ),

    // name: value. The name may be an operator, `name @Type` (an implementation), `_` or a destructuring pattern in parentheses
    binding: $ => prec.right(seq(
      field('name', choice($.identifier, $.operator, $.wildcard, $.parenthesized, $.implementation_name)),
      ':',
      optional(field('value', $.expression)),
      repeat(choice($.where_clause, $.deprecated_clause)),
    )),
    implementation_name: $ => seq(field('name', choice($.identifier, $.operator)), repeat1($.type_argument)),

    // where a has inspect = (after a type annotation, before its `,`)
    where_clause: $ => prec.right(seq('where', repeat1(choice($.identifier, $.type_name, $.operator, 'has')))),
    deprecated_clause: $ => seq('deprecated', $.string),

    // type Name params: | Ctor fields | Ctor fields ...  (with optional `derive` and `deprecated`; A49)
    type_definition: $ => prec.right(seq(
      'type',
      field('name', $.type_name),
      repeat($.identifier),
      ':',
      repeat1(seq('|', $.constructor)),
      repeat(choice($.derive_clause, $.deprecated_clause)),
    )),
    constructor: $ => prec.right(seq(field('name', alias($.type_name, $.constructor_name)), repeat(choice($.type_name, $.identifier, $.parenthesized, $.strict_field)))),
    // !Num, !a, !(List Num): a strict field (A62). `!` before a character that is not a symbol is always this mark
    strict_field: $ => seq('!', choice($.type_name, $.identifier, $.parenthesized)),
    derive_clause: $ => prec.right(seq('derive', repeat1(choice($.identifier, $.operator)))),

    alias_definition: $ => prec.right(seq(
      'alias',
      field('name', $.type_name),
      repeat($.identifier),
      ':',
      $.expression,
      repeat($.deprecated_clause),
    )),

    // effect Name params { op: Type ... } (A43-1)
    effect_definition: $ => seq('effect', field('name', $.type_name), repeat($.identifier), $.block_body),

    // Name: { items } and Name: Full.Name (A50)
    namespace: $ => seq(field('name', alias($.type_name, $.namespace_name)), ':', $.block_body),
    namespace_alias: $ => seq(field('name', alias($.type_name, $.namespace_name)), ':', field('target', alias($.type_name, $.namespace_name))),
    // project { entry: Main.main, spec: 0.5, }: settings, one per item
    project: $ => seq('project', '{', repeat(seq($.project_item, ',')), '}'),
    project_item: $ => seq(field('name', alias($.identifier, $.property)), ':', optional(field('value', $.expression))),

    // { items }: the body of a namespace, effect, a block and do
    block_body: $ => seq('{', repeat($._item_comma), '}'),

    // x <- e (a step of do { })
    bind_step: $ => seq(field('name', choice($.identifier, $.wildcard)), '<-', $.expression),

    // Function application (a sequence of atoms), optionally ending with a lambda, case, do or extern
    expression: $ => prec.right(choice(
      seq(repeat1($._atom), optional($._tail)),
      $._tail,
    )),
    _tail: $ => choice($.lambda, $.case, $.do, $.extern, $.handle, $.resume),

    // \x y. body (A42)
    lambda: $ => prec.right(seq('\\', repeat1($._parameter), '.', optional(field('body', $.expression)))),
    _parameter: $ => choice($.identifier, $.wildcard, $.parenthesized),

    // case e | pattern -> body | ... . An arm may have a guard `if e`
    case: $ => prec.right(seq('case', optional(field('subject', $.expression)), repeat1($.arm))),
    arm: $ => prec.right(seq(
      '|',
      field('pattern', $.pattern),
      optional(seq('if', field('guard', $.expression))),
      '->',
      optional(field('body', $.expression)),
    )),
    pattern: $ => repeat1($._atom),

    do: $ => seq('do', $.block_body),

    // handle c | Effect.op patterns -> body | pure x -> body (A43-4)
    handle: $ => prec.right(seq('handle', optional(field('subject', $.expression)), repeat1($.handler_arm))),
    handler_arm: $ => prec.right(seq(
      '|',
      field('operation', $.identifier),
      optional(field('pattern', $.pattern)),
      '->',
      optional(field('body', $.expression)),
    )),
    // resume v (in an arm of handle)
    resume: $ => prec.right(seq('resume', optional($._atom))),
    extern: $ => prec.right(seq('extern', repeat($.string))),

    _atom: $ => choice(
      $.has_type,
      $.strict_field,
      $.parenthesized,
      $.list,
      $.map,
      $.block,
      $.effect_type,
      $.record,
      $.string,
      $.integer,
      $.rational,
      $.float,
      $.version,
      $.invalid_number,
      $.type_argument,
      $.spread,
      $.wildcard,
      $.type_name,
      $.operator,
      $.identifier,
    ),

    parenthesized: $ => seq('(', optional($.expression), ')'),
    // (has inspect display): the type of a value of any type with implementations of the names (A61)
    has_type: $ => seq('(', 'has', repeat1(choice($.identifier, $.operator)), ')'),
    list: $ => seq('[', repeat(choice($._atom, $.range_operator)), ']'),
    // [a .. b] and [a ..= b] (A34)
    range_operator: _ => choice('..', '..='),
    map: $ => seq('%{', repeat($._atom), '}'),
    block: $ => $.block_body,
    // Eff {Io (Fail e) ..r}: the `{ }` right after `Eff` is an effect row; the effects are separated by spaces (A51).
    // `Eff` without a row (`@(Eff r)` in the prelude) is a type name
    effect_type: $ => prec.right(seq(field('name', alias($._eff, $.type_name)), optional($.effect_row))),
    _eff: _ => token(prec(1, /([A-Z][^\s()\[\]{}";,:\\@.]*\.)*Eff/)),
    effect_row: $ => seq('{', repeat($._atom), '}'),
    // #record( #copy( #re(
    record: $ => seq(field('name', alias(choice('#record(', '#copy(', '#re('), $.sugar_name)), repeat($._atom), ')'),
    // @Type after a name with per-type implementations
    type_argument: $ => seq('@', choice($.type_name, $.identifier, $.parenthesized)),
    // ..rest in a list pattern (no space after `..`; with a space, `..` is a range)
    spread: $ => seq('..', choice(
      alias(token.immediate(new RegExp(`[^${D}A-Z0-9.#${SYM}][^${D}.]*`)), $.identifier),
      alias(token.immediate('_'), $.wildcard),
    )),
    wildcard: _ => '_',

    // Strings. Escapes and `\( )` interpolations are separate nodes; `{` and `}` are ordinary characters (A52)
    string: $ => seq(
      '"',
      repeat(choice($.string_content, $.escape_sequence, $.interpolation)),
      token.immediate('"'),
    ),
    string_content: _ => token.immediate(prec(1, /[^"\\]+/)),
    escape_sequence: _ => token.immediate(seq('\\', choice(/[ntr"\\]/, /u\{[0-9a-fA-F]{1,6}\}/))),
    // \(expr): one expression (A52)
    interpolation: $ => seq(token.immediate('\\('), optional($.expression), ')'),

    // Integers: decimal, hexadecimal (0x), binary (0b). Directly after `-` they are negative
    integer: _ => token(new RegExp(`${neg}(${hex}|${bin}|${dec})`)),
    // Num decimals, exponent notation and fractions
    rational: _ => token(new RegExp(`${neg}${dec}((\\.${dec})(e-?${dec})?|e-?${dec}|/${dec})`)),
    // Float: the suffix `f`
    float: _ => token(new RegExp(`${neg}${dec}((\\.${dec})(e-?${dec})?|e-?${dec})?f`)),
    // The version form 0.5.1 (only the value of `spec` in project { })
    version: _ => token(/[0-9]+\.[0-9]+\.[0-9]+/),
    // Words that start with a digit (or `-` and a digit) but are not a number (a syntax error in Rana)
    // (`1..5` is 1, `..` and 5, so a `.` ends it)
    invalid_number: _ => token(new RegExp(`${neg}[0-9][^${D}.]*`)),

    // Names. A name whose last `.`-separated part starts with an uppercase letter (a type, constructor or namespace,
    // such as Maybe, People.User or the private _Positive) is a type_name; other names (x, List.map, even?) are identifiers
    type_name: _ => token(new RegExp(`([A-Z][^${D}.]*\\.)*_?[A-Z][^${D}.]*`)),
    // (a lowercase letter, `_`, a symbol or a non-ASCII character first; not a digit, and not a digit right after `-`).
    // A `.` ends the lowercase part (`x.` is `x` and the `.` of a lambda)
    identifier: _ => token(new RegExp(`([A-Z][^${D}.]*\\.)*([^${D}A-Z0-9.#${SYM}_][^${D}.]*|_([^${D}A-Z.][^${D}.]*)?|([${SYM.replace('!', '')}]|![${SYM}])[${SYM}]*[^${D}0-9.${SYM}][^${D}.]*)`)),
    // Operator names: words of symbol characters only, such as + -> |> = <= ~ (a word such as ?a or -x is an identifier)
    operator: _ => token(new RegExp(`[${SYM}][${SYM}]*`)),

    // From `;;;` to the end of the line (a documentation comment; picked up by rana doc)
    doc_comment: _ => token(prec(1, /;;;[^\n]*/)),
    // From `;` outside strings to the end of the line
    comment: _ => token(/;[^\n]*/),
  },
});
