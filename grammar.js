/**
 * @file Ranuncula の浅い文法 (字句と括弧の入れ子だけ)。強調表示のためのもの
 *
 * 対象は言語仕様 Draft 0.15.0 の字句規則。トークンの切り方は標準実装 Rana
 * (rei78-4e/tmep_lang の src/lexer.ml) に合わせている。
 *
 * - 束縛 (`名前 : 式 ,`)、`#case` のアーム、`#new` のフィールドなどの構造は持たない。
 *   括弧の中は、トークンと入れ子の並びである。
 * - 定義される名前 (`:` の直前の名前) などの区別は queries/highlights.scm で行う。
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

// トークンを区切る文字: 空白 (4つ)、記号 `\ : , ( ) #`、`"`、`;`
// (`;` は2つ続くとコメントの始まりで、1つだけなら名前の一部になる。下の WORD を参照)
const DELIM = String.raw`\s\\:,()#";`;

// 名前などの語: 区切りでない文字の並び。`;` は、後ろに `;` でない語の文字が続く場合だけ語に含める
// (`a;b` は1つの名前、`x;;c` は `x` とコメント)。`;` で終わる名前は identifier の規則で扱う。
const W = `[^${DELIM}]`;
const WORD_REST = `(${W}|;${W})*`;

// 数値リテラル (仕様「数値リテラル」)。数字と数字の間に `_` を1つ置ける
const dec = '[0-9]+(_[0-9]+)*';
const hex = '0x[0-9a-fA-F]+(_[0-9a-fA-F]+)*';
const bin = '0b[01]+(_[01]+)*';

module.exports = grammar({
  name: 'ranuncula',

  // 空白は4つだけ (スペース、タブ、改行、復帰)
  extras: $ => [/[ \t\r\n]/, $.comment, $.doc_comment],

  // トークンの選び方: 優先度は付けず、最も長く合うものを選ぶ (`1abc` は invalid_number、`_x` は identifier)。
  // 同じ長さなら、下で先に書いた規則を選ぶ (`0xff` は integer、`%1` は positional)

  rules: {
    source_file: $ => repeat($._item),

    _item: $ => choice(
      $.list,
      $.sugar,
      $.string,
      $.integer,
      $.float,
      $.invalid_number,
      $.positional,
      $.reserved,
      $.identifier,
      $.lambda,
      ':',
      ',',
    ),

    // ラムダの `\`。名前付きの節にして、クエリの「すぐ隣」(`.`) で読み飛ばされないようにする
    lambda: _ => '\\',

    // ( ... )
    list: $ => seq('(', repeat($._item), ')'),

    // #name( ... ) と #( ... )。`#` と名前と `(` の間に空白は置けない
    sugar: $ => seq(
      '#',
      optional(field('name', alias(token.immediate(new RegExp(`[^${DELIM}]+`)), $.sugar_name))),
      token.immediate('('),
      repeat($._item),
      ')',
    ),

    // 文字列。エスケープは別の節にする
    string: $ => seq(
      '"',
      repeat(choice($.string_content, $.escape_sequence)),
      token.immediate('"'),
    ),
    string_content: _ => token.immediate(prec(1, /[^"\\]+/)),
    escape_sequence: _ => token.immediate(seq('\\', choice(/[nt"\\]/, /u\{[0-9a-fA-F]{1,6}\}/))),

    // 整数: 10 進数、16 進数 (0x)、2 進数 (0b)。`~` の直後に続けると負の数
    integer: _ => token(new RegExp(`~?(${hex}|${bin}|${dec})`)),

    // 小数と指数表記 (常に Float)。`e` は小文字だけ、`+` は書けない
    float: _ => token(new RegExp(`~?${dec}((\\.${dec})(e-?${dec})?|e-?${dec})`)),

    // 数字 (または `~` と数字) で始まるが、数値の形でない語 (Rana では構文エラー)
    invalid_number: _ => token(new RegExp(`~?[0-9]${WORD_REST}`)),

    // %n: ラムダの n 番目の引数
    positional: _ => token(/%[1-9][0-9]*/),

    // _ (予約された記号)
    reserved: _ => '_',

    // 名前: 数字で始まらず、`~` の直後に数字が続かない語 (`~` だけの名前は持てる)。
    // 名前の終わりの `;` は、続けて書いた別のトークンとして読む。`;;` が続く場合は、
    // より長く合うコメントのほうが選ばれるので、`x;;c` は `x` とコメントになる (Rana と同じ)
    identifier: $ => choice(
      seq($._word, optional($._trailing_semicolon)),
      seq('_', $._trailing_semicolon), // `_;` は `_` ではなく名前
      $._lone_semicolon,
    ),
    _word: _ => token(new RegExp(
      `(~|~[^${DELIM}0-9]${WORD_REST}|~;${W}${WORD_REST}|[^${DELIM}~0-9]${WORD_REST}|;${W}${WORD_REST})`,
    )),
    _trailing_semicolon: _ => token.immediate(';'),
    // `;` だけの名前 (後ろが区切り)
    _lone_semicolon: _ => ';',

    // `;;;` から行末まで (文書のためのコメント)
    doc_comment: _ => token(/;;;[^\n]*/),

    // `;;` から同じ行の次の `;;` まで (範囲のコメント)、なければ行末まで
    comment: _ => token(/;;([^;\n]|;[^;\n])*;?(;;)?/),
  },
});
