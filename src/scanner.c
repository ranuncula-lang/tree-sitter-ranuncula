// External scanner of tree-sitter-ranuncula: the line break that separates lines (bindings).
// A line break separates lines only where the grammar expects one (directly in a file, ns { }, { } and do { }).
// It is not produced before a line that continues the previous one (starting with where, derive, deprecated,
// |>, >> or |, unless followed by `:`) or before a closing bracket. Blank lines and comment lines are skipped
// when looking for the next line; the token ends at the last line break before them.
#include "tree_sitter/parser.h"
#include <string.h>

enum TokenType { NEWLINE, ERROR_SENTINEL };

void *tree_sitter_ranuncula_external_scanner_create(void) { return NULL; }
void tree_sitter_ranuncula_external_scanner_destroy(void *p) { (void)p; }
unsigned tree_sitter_ranuncula_external_scanner_serialize(void *p, char *b) { (void)p; (void)b; return 0; }
void tree_sitter_ranuncula_external_scanner_deserialize(void *p, const char *b, unsigned n) { (void)p; (void)b; (void)n; }

static bool is_space(int32_t c) { return c == ' ' || c == '\t' || c == '\r'; }

static bool is_delim(int32_t c) {
  return c == 0 || c == ' ' || c == '\t' || c == '\r' || c == '\n' || c == '(' || c == ')' || c == '[' || c == ']' || c == '{' ||
         c == '}' || c == '"' || c == ';' || c == ',' || c == ':' || c == '\\' || c == '@';
}

bool tree_sitter_ranuncula_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid) {
  (void)payload;
  if (valid[ERROR_SENTINEL] || !valid[NEWLINE]) return false;
  while (is_space(lexer->lookahead)) lexer->advance(lexer, true);
  if (lexer->lookahead != '\n') return false;
  lexer->advance(lexer, false);
  lexer->mark_end(lexer);
  lexer->result_symbol = NEWLINE;
  for (;;) {
    while (is_space(lexer->lookahead)) lexer->advance(lexer, false);
    if (lexer->eof(lexer)) return true;
    int32_t c = lexer->lookahead;
    if (c == '\n') {
      lexer->advance(lexer, false);
      continue;
    }
    if (c == ';') {
      // a comment line: look at the line after it (the comment itself is lexed as an extra)
      while (!lexer->eof(lexer) && lexer->lookahead != '\n') lexer->advance(lexer, false);
      continue;
    }
    if (c == ')' || c == ']' || c == '}') return false;
    // the first word of the line
    char w[16];
    int n = 0;
    while (!is_delim(lexer->lookahead) && !lexer->eof(lexer)) {
      if (n < 15) w[n] = (char)lexer->lookahead;
      n++;
      lexer->advance(lexer, false);
    }
    if (n == 0 || n > 15) return true;
    w[n] = 0;
    bool cont = strcmp(w, "where") == 0 || strcmp(w, "derive") == 0 || strcmp(w, "deprecated") == 0 || strcmp(w, "|>") == 0 ||
                strcmp(w, ">>") == 0 || strcmp(w, "|") == 0;
    if (cont && lexer->lookahead != ':') return false;
    return true;
  }
}
