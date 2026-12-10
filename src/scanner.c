// External scanner of tree-sitter-ranuncula: the layout rule of Ranuncula 0.4 (A44).
//
// A block (a file, `{ }`, `ns { }`, `do { }`, `project { }`, `effect { }`, a string interpolation) has a column: the column
// of its first item. The scanner keeps a stack of these columns.
// - _layout_start (zero width, right after the `{` of a block, and at the start of the file) pushes the column of the next
//   item (blank lines and comment lines are skipped).
// - _layout_end (zero width, right before the `}` of a block) pops it.
// - _newline separates items. It is produced at a line break when the next line (after blank lines and comment lines)
//   starts at the column of the block or to its left; a line that starts deeper continues the item. `,` in a block is
//   also a _newline (`,` is the same as a line break at the column of the block). Before a closing bracket nothing is
//   produced. Columns are counted in code points, as Rana does.
#include "tree_sitter/parser.h"
#include <stdlib.h>
#include <stdint.h>
#include <string.h>

enum TokenType { NEWLINE, LAYOUT_START, LAYOUT_END, ERROR_SENTINEL };

#define MAX_DEPTH 256

typedef struct {
  uint16_t cols[MAX_DEPTH];
  unsigned depth;
} Scanner;

void *tree_sitter_ranuncula_external_scanner_create(void) {
  Scanner *s = (Scanner *)calloc(1, sizeof(Scanner));
  return s;
}

void tree_sitter_ranuncula_external_scanner_destroy(void *p) { free(p); }

unsigned tree_sitter_ranuncula_external_scanner_serialize(void *p, char *b) {
  Scanner *s = (Scanner *)p;
  unsigned n = s->depth * sizeof(uint16_t);
  if (n > TREE_SITTER_SERIALIZATION_BUFFER_SIZE) n = TREE_SITTER_SERIALIZATION_BUFFER_SIZE - TREE_SITTER_SERIALIZATION_BUFFER_SIZE % sizeof(uint16_t);
  memcpy(b, s->cols, n);
  return n;
}

void tree_sitter_ranuncula_external_scanner_deserialize(void *p, const char *b, unsigned n) {
  Scanner *s = (Scanner *)p;
  s->depth = n / sizeof(uint16_t);
  if (s->depth > MAX_DEPTH) s->depth = MAX_DEPTH;
  memcpy(s->cols, b, s->depth * sizeof(uint16_t));
}

static bool is_space(int32_t c) { return c == ' ' || c == '\t' || c == '\r'; }

// skip blank lines, spaces and comment lines (without making them part of a token: mark_end was called before)
static void skip_blank(TSLexer *lexer) {
  for (;;) {
    while (is_space(lexer->lookahead) || lexer->lookahead == '\n') lexer->advance(lexer, false);
    if (lexer->lookahead == ';') {
      while (!lexer->eof(lexer) && lexer->lookahead != '\n') lexer->advance(lexer, false);
      continue;
    }
    return;
  }
}

bool tree_sitter_ranuncula_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid) {
  Scanner *s = (Scanner *)payload;
  if (valid[ERROR_SENTINEL]) return false;

  if (valid[LAYOUT_START]) {
    lexer->mark_end(lexer);
    skip_blank(lexer);
    uint32_t col = lexer->get_column(lexer);
    if (s->depth < MAX_DEPTH) s->cols[s->depth] = (uint16_t)(col > 0xFFFF ? 0xFFFF : col);
    s->depth++;
    lexer->result_symbol = LAYOUT_START;
    return true;
  }

  while (is_space(lexer->lookahead)) lexer->advance(lexer, true);

  if (valid[LAYOUT_END] && (lexer->lookahead == '}' || lexer->eof(lexer))) {
    lexer->mark_end(lexer);
    if (s->depth > 0) s->depth--;
    lexer->result_symbol = LAYOUT_END;
    return true;
  }

  if (valid[NEWLINE] && lexer->lookahead == ',') {
    lexer->advance(lexer, false);
    lexer->mark_end(lexer);
    lexer->result_symbol = NEWLINE;
    return true;
  }

  if (!valid[NEWLINE] && !valid[LAYOUT_END]) return false;
  if (lexer->lookahead != '\n') return false;
  lexer->advance(lexer, false);
  lexer->mark_end(lexer);
  skip_blank(lexer);
  // a block that ends after a line break: close it here (the `}` or the end of the file follows)
  if (valid[LAYOUT_END] && (lexer->lookahead == '}' || lexer->eof(lexer))) {
    if (s->depth > 0) s->depth--;
    lexer->result_symbol = LAYOUT_END;
    return true;
  }
  if (!valid[NEWLINE]) return false;
  lexer->result_symbol = NEWLINE;
  if (lexer->eof(lexer)) return true;
  int32_t c = lexer->lookahead;
  if (c == ')' || c == ']' || c == '}') return false;
  uint32_t col = lexer->get_column(lexer);
  uint32_t block = s->depth == 0 ? 0 : (s->depth <= MAX_DEPTH ? s->cols[s->depth - 1] : 0);
  // deeper: the line continues the item
  if (col > block) return false;
  return true;
}
