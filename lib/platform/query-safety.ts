// What people type never becomes part of a database query's code.
//
// Every query goes through Supabase's query builder (PostgREST), which sends
// values as data, never as SQL, and the database functions take typed
// parameters. Two spots still read part of a value as syntax, so text typed
// by a person passes through one of these first:
//
//  * `.or("col.ilike.%…%,other.ilike.%…%")`: inside the filter string, commas,
//    parentheses, dots, colons and quotes separate conditions, so someone could
//    add one of their own ("x,role.eq.admin"). `filterWord` turns all of those
//    into spaces: a search is plain words.
//  * `.ilike(col, pattern)`: the value is data, but % and _ are wildcards.
//    `likePattern` escapes them, so "%" finds a percent sign, not every row.
//
// tests/query-safety.test.mjs checks both, and that no file builds raw SQL or
// puts unescaped text into `.or()`.

/** Text for a PostgREST `.or()` filter: only words, no filter syntax. */
export function filterWord(q: string) {
  return q.replace(/[%_\\,()*:."'{}\[\]\n\r\t]/g, " ").replace(/\s+/g, " ").trim();
}

/** A literal value for `.ilike()`, with its wildcards escaped. */
export function likeLiteral(q: string) {
  return q.replace(/[\\%_]/g, "\\$&");
}

/** "Contains" for `.ilike()`: the typed text, anywhere in the column. */
export function likePattern(q: string) {
  return "%" + likeLiteral(q) + "%";
}
