/**
 * @file The Ranuncula grammar, for highlighting, indentation, text objects and locals
 *
 * It targets the lexical rules and grammar of the language specification Draft 0.28. Tokenization follows
 * the standard implementation Rana (src/lexer.ml in rei78-4e/tmep_lang).
 *
 * - Binding sequences (spec "Grammar"): the `,` of `binding , expr` is taken by "the innermost binding that has not
 *   yet taken a `,`". Preferring the LR shift (prec.right) gives exactly this rule.
 * - Sugars in binding position (#sum #derive #ns #as #deprecated #extern #project) take a `,` just like bindings.
 * - `(pattern , body)` (a #case arm) becomes an arm node.
 * - Inside a sugar: "a sequence of atoms, followed by a sequence starting with a binding" (`#ns(main f : 1 , g : 2)` etc.).
 * - It has no meaning such as type checking. It also accepts some inputs that Rana rejects as syntax errors.
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

// Characters that separate tokens: whitespace (4 kinds), the symbols `\ : , ( ) #`, `"`, `;` (D60: `;` cannot be part of a name)
const DELIM = String.raw`\s\\:,()#";`;

// Words such as names: a sequence of non-separator characters
const W = `[^${DELIM}]`;
const WORD_REST = `${W}*`;

// Number literals (spec "Number literals"). A single `_` may be placed between digits
const dec = '[0-9]+(_[0-9]+)*';
const hex = '0x[0-9a-fA-F]+(_[0-9a-fA-F]+)*';
const bin = '0b[01]+(_[01]+)*';
// Negative sign: `-` and `~` (same meaning; D45)
const neg = '[-~]?';

module.exports = grammar({
  name: 'ranuncula',

  // Only 4 whitespace characters (space, tab, line feed, carriage return)
  extras: $ => [/[ \t\r\n]/, $.comment, $.doc_comment],

  // Token choice: no precedences; the longest match wins (`1abc` is invalid_number, `_x` is identifier).
  // On equal length, the rule written earlier below wins (`0xff` is integer, `%1` is positional)

  // Atoms usable as binding names (identifiers, destructuring parentheses) are decided by the following `:`
  conflicts: $ => [],

  supertypes: $ => [],

  rules: {
    // A leading `#!` line is a comment (D50)
    source_file: $ => seq(optional($.shebang), optional($._block)),
    shebang: _ => token(/#![^\n]*/),

    // A binding sequence. It ends with an expression or a binding (a sequence of namespace items ends with a binding)
    _block: $ => choice(
      prec.right(1, seq($._binding_like, ',', optional($._block))),
      $._binding_like,
      $.expression,
    ),

    // A sequence starting with a binding (after the atoms inside a sugar)
    _chain: $ => choice(
      prec.right(1, seq($._binding_like, ',', optional($._block))),
      $._binding_like,
    ),

    _binding_like: $ => choice($.binding, $.parameters, $.declaration),

    // name : expr. A destructuring pattern (parentheses) may be written in the name position
    binding: $ => prec.right(seq(
      field('name', choice($.identifier, $.list, $.reserved)),
      ':',
      optional(field('value', $.body)),
    )),

    // The right-hand side of a binding and the body of an arm (binding sequences). These are the scopes of locals
    body: $ => $._block,

    // \ types... (lambda parameters)
    parameters: $ => seq($.lambda, repeat($._atom)),

    // Sugars in binding position: #sum #derive #ns #as #deprecated #extern #project
    declaration: $ => seq(
      '#',
      field('name', alias(token.immediate(choice('sum', 'derive', 'ns', 'as', 'deprecated', 'extern', 'project')), $.sugar_name)),
      token.immediate('('),
      repeat($._atom),
      optional($._chain),
      ')',
    ),

    // Function application (a sequence of atoms)
    expression: $ => repeat1($._atom),

    _atom: $ => choice(
      $.list,
      $.fmt,
      $.sugar,
      $.string,
      $.integer,
      $.rational,
      $.float,
      $.invalid_number,
      $.positional,
      $.reserved,
      $.identifier,
    ),

    // The `\` of a lambda
    lambda: _ => '\\',

    // ( ... ) and #case arms (pattern , body)
    list: $ => seq('(', optional(choice($._block, $.arm)), ')'),
    arm: $ => seq(field('pattern', $.expression), ',', optional(field('body', $.body))),

    // #name( ... ) and #( ... ). No whitespace is allowed between `#`, the name and `(`
    sugar: $ => seq(
      '#',
      optional(field('name', alias(token.immediate(new RegExp(`[^${DELIM}]+`)), $.sugar_name))),
      token.immediate('('),
      repeat($._atom),
      optional($._chain),
      ')',
    ),
    // #fmt("... {name} ..."). A {name} inside the string becomes an interpolation node (D41). The parentheses hold a single string literal
    fmt: $ => seq(
      '#',
      field('name', alias(token.immediate('fmt'), $.sugar_name)),
      token.immediate('('),
      optional($.fmt_string),
      ')',
    ),
    fmt_string: $ => seq(
      '"',
      repeat(choice($.fmt_content, $.escape_sequence, $.brace_escape, $.interpolation)),
      token.immediate('"'),
    ),
    fmt_content: _ => token.immediate(prec(1, /[^"\\{}]+/)),
    // {{ and }} are the characters { and }
    brace_escape: _ => token.immediate(choice('{{', '}}')),
    interpolation: $ => seq(
      token.immediate('{'),
      optional(alias(token.immediate(new RegExp(`[^${DELIM}{}]+`)), $.identifier)),
      token.immediate('}'),
    ),

    // Strings. Escapes are separate nodes
    string: $ => seq(
      '"',
      repeat(choice($.string_content, $.escape_sequence)),
      token.immediate('"'),
    ),
    string_content: _ => token.immediate(prec(1, /[^"\\]+/)),
    escape_sequence: _ => token.immediate(seq('\\', choice(/[ntr"\\]/, /u\{[0-9a-fA-F]{1,6}\}/))),

    // Integers: decimal, hexadecimal (0x), binary (0b). Directly after `-` or `~` they are negative
    integer: _ => token(new RegExp(`${neg}(${hex}|${bin}|${dec})`)),

    // Num decimals, exponent notation and fractions (D61: exact numbers without f). `e` is lower case only; `+` is not allowed.
    // A fraction joins decimal integers with `/` (no whitespace in between)
    rational: _ => token(new RegExp(`${neg}${dec}((\\.${dec})(e-?${dec})?|e-?${dec}|/${dec})`)),

    // Float: the suffix `f` after a decimal integer, decimal or exponent notation (D61). Not allowed on hexadecimal, binary or fractions
    float: _ => token(new RegExp(`${neg}${dec}((\\.${dec})(e-?${dec})?|e-?${dec})?f`)),

    // Words that start with a digit (or `-` or `~` and a digit) but are not a number (a syntax error in Rana)
    invalid_number: _ => token(new RegExp(`${neg}[0-9]${WORD_REST}`)),

    // %n: the n-th parameter of a lambda
    positional: _ => token(/%[1-9][0-9]*/),

    // _ (a reserved symbol)
    reserved: _ => '_',

    // Names: words that do not start with a digit and do not have a digit right after `-` or `~` (`-`, `->`, `~` are names)
    identifier: _ => token(new RegExp(
      `([-~]|[-~][^${DELIM}0-9]${WORD_REST}|[^${DELIM}\\-~0-9]${WORD_REST})`,
    )),

    // From `;;;` to the end of the line (a documentation comment; picked up by rana doc)
    doc_comment: _ => token(prec(1, /;;;[^\n]*/)),

    // From `;` outside strings to the end of the line (D60)
    comment: _ => token(/;[^\n]*/),
  },
});
