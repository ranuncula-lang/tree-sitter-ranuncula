/**
 * @file Ranuncula の文法。強調表示、字下げ、テキストオブジェクト、局所的な名前のためのもの
 *
 * 対象は言語仕様 Draft 0.27 の字句規則と文法。トークンの切り方は標準実装 Rana
 * (rei78-4e/tmep_lang の src/lexer.ml) に合わせている。
 *
 * - 束縛の並び (仕様「文法」): `束縛 , 式` の `,` は「まだ `,` を受け取っていない束縛のうち一番内側のもの」が
 *   受け取る。LR の shift を優先する (prec.right) と、この規則のとおりになる。
 * - 束縛の位置の構文糖 (#sum #derive #ns #as #deprecated #extern #project) は束縛と同じく `,` を受け取る。
 * - `(パターン , 本体)` (#case のアーム) は arm の節にする。
 * - 構文糖の中は「atom の並びの後ろに、束縛で始まる並び」(`#ns(main f : 1 , g : 2)` など)。
 * - 型の検査などの意味は持たない。Rana が構文エラーにする入力の一部も読む。
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

// トークンを区切る文字: 空白 (4つ)、記号 `\ : , ( ) #`、`"`、`;` (D60: `;` は名前に含められない)
const DELIM = String.raw`\s\\:,()#";`;

// 名前などの語: 区切りでない文字の並び
const W = `[^${DELIM}]`;
const WORD_REST = `${W}*`;

// 数値リテラル (仕様「数値リテラル」)。数字と数字の間に `_` を1つ置ける
const dec = '[0-9]+(_[0-9]+)*';
const hex = '0x[0-9a-fA-F]+(_[0-9a-fA-F]+)*';
const bin = '0b[01]+(_[01]+)*';
// 負の数の印: `-` と `~` (同じ意味。D45)
const neg = '[-~]?';

module.exports = grammar({
  name: 'ranuncula',

  // 空白は4つだけ (スペース、タブ、改行、復帰)
  extras: $ => [/[ \t\r\n]/, $.comment, $.doc_comment],

  // トークンの選び方: 優先度は付けず、最も長く合うものを選ぶ (`1abc` は invalid_number、`_x` は identifier)。
  // 同じ長さなら、下で先に書いた規則を選ぶ (`0xff` は integer、`%1` は positional)

  // 束縛の名前に使える atom (識別子、分解のパターンの括弧) は、後ろの `:` を見て決める
  conflicts: $ => [],

  supertypes: $ => [],

  rules: {
    // 先頭の `#!` の行はコメント (D50)
    source_file: $ => seq(optional($.shebang), optional($._block)),
    shebang: _ => token(/#![^\n]*/),

    // 束縛の並び。最後は式か束縛 (名前空間の項目の並びは束縛で終わる)
    _block: $ => choice(
      prec.right(1, seq($._binding_like, ',', optional($._block))),
      $._binding_like,
      $.expression,
    ),

    // 束縛で始まる並び (構文糖の中の atom の後ろ)
    _chain: $ => choice(
      prec.right(1, seq($._binding_like, ',', optional($._block))),
      $._binding_like,
    ),

    _binding_like: $ => choice($.binding, $.parameters, $.declaration),

    // 名前 : 式。名前の位置には分解のパターン (括弧) も書ける
    binding: $ => prec.right(seq(
      field('name', choice($.identifier, $.list, $.reserved)),
      ':',
      optional(field('value', $.body)),
    )),

    // 束縛の右辺と、アームの本体 (束縛の並び)。局所的な名前の範囲になる
    body: $ => $._block,

    // \ 型... (ラムダの引数)
    parameters: $ => seq($.lambda, repeat($._atom)),

    // 束縛の位置の構文糖: #sum #derive #ns #as #deprecated #extern #project
    declaration: $ => seq(
      '#',
      field('name', alias(token.immediate(choice('sum', 'derive', 'ns', 'as', 'deprecated', 'extern', 'project')), $.sugar_name)),
      token.immediate('('),
      repeat($._atom),
      optional($._chain),
      ')',
    ),

    // 関数適用 (atom の並び)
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

    // ラムダの `\`
    lambda: _ => '\\',

    // ( ... ) と、#case のアーム (パターン , 本体)
    list: $ => seq('(', optional(choice($._block, $.arm)), ')'),
    arm: $ => seq(field('pattern', $.expression), ',', optional(field('body', $.body))),

    // #name( ... ) と #( ... )。`#` と名前と `(` の間に空白は置けない
    sugar: $ => seq(
      '#',
      optional(field('name', alias(token.immediate(new RegExp(`[^${DELIM}]+`)), $.sugar_name))),
      token.immediate('('),
      repeat($._atom),
      optional($._chain),
      ')',
    ),
    // #fmt("... {名前} ...")。文字列の中の {名前} を埋め込みの節にする (D41)。括弧の中は文字列リテラル1つ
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
    // {{ と }} は文字の { と }
    brace_escape: _ => token.immediate(choice('{{', '}}')),
    interpolation: $ => seq(
      token.immediate('{'),
      optional(alias(token.immediate(new RegExp(`[^${DELIM}{}]+`)), $.identifier)),
      token.immediate('}'),
    ),

    // 文字列。エスケープは別の節にする
    string: $ => seq(
      '"',
      repeat(choice($.string_content, $.escape_sequence)),
      token.immediate('"'),
    ),
    string_content: _ => token.immediate(prec(1, /[^"\\]+/)),
    escape_sequence: _ => token.immediate(seq('\\', choice(/[ntr"\\]/, /u\{[0-9a-fA-F]{1,6}\}/))),

    // 整数: 10 進数、16 進数 (0x)、2 進数 (0b)。`-` か `~` の直後に続けると負の数
    integer: _ => token(new RegExp(`${neg}(${hex}|${bin}|${dec})`)),

    // Num の小数の形、指数表記、分数の形 (D61: f がなければ正確な数)。`e` は小文字だけ、`+` は書けない。
    // 分数は 10 進数の整数の形を `/` でつなぐ (空白を挟まない)
    rational: _ => token(new RegExp(`${neg}${dec}((\\.${dec})(e-?${dec})?|e-?${dec}|/${dec})`)),

    // Float: 10 進数の整数の形、小数の形、指数表記の末尾に接尾辞 `f` (D61)。16 進数、2 進数、分数には付けられない
    float: _ => token(new RegExp(`${neg}${dec}((\\.${dec})(e-?${dec})?|e-?${dec})?f`)),

    // 数字 (または `-` や `~` と数字) で始まるが、数値の形でない語 (Rana では構文エラー)
    invalid_number: _ => token(new RegExp(`${neg}[0-9]${WORD_REST}`)),

    // %n: ラムダの n 番目の引数
    positional: _ => token(/%[1-9][0-9]*/),

    // _ (予約された記号)
    reserved: _ => '_',

    // 名前: 数字で始まらず、`-` や `~` の直後に数字が続かない語 (`-`、`->`、`~` は名前)
    identifier: _ => token(new RegExp(
      `([-~]|[-~][^${DELIM}0-9]${WORD_REST}|[^${DELIM}\\-~0-9]${WORD_REST})`,
    )),

    // `;;;` から行末まで (文書のためのコメント。rana doc が拾う)
    doc_comment: _ => token(prec(1, /;;;[^\n]*/)),

    // 文字列の外の `;` から行末まで (D60)
    comment: _ => token(/;[^\n]*/),
  },
});
