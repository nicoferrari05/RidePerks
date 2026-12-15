import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { filterWord, likeLiteral, likePattern } from "../lib/platform/query-safety.ts";

// SQL injection: what a person types must stay data, never become query code.
// See lib/platform/query-safety.ts for why these two helpers exist.

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files(path, out);
    else if (/\.(ts|tsx|mjs|js)$/.test(name)) out.push(path);
  }
  return out;
}

const source = ["app", "lib", "components", "mobile/src"].flatMap((d) => files(join(root, d)));
source.push(join(root, "proxy.ts"));
const read = (path) => readFileSync(path, "utf8");
const rel = (path) => path.slice(root.length).replace(/\\/g, "/");

test("a search can't add its own condition to an or() filter", () => {
  for (const attack of [
    "x,role.eq.admin",
    "%,status.neq.blocked",
    "a)or(id.not.is.null",
    'ana",full_name.ilike."*',
    "x:y.z{1}[2]'\n\t\r",
  ]) {
    const safe = filterWord(attack);
    assert.doesNotMatch(safe, /[,()%_\\*:."'{}[\]\n\r\t]/, attack);
  }
  assert.equal(filterWord("  Ana   Pérez "), "Ana Pérez");
  assert.equal(filterWord("6612-3456"), "6612-3456");
});

test("ilike values match the text literally, wildcards included", () => {
  assert.equal(likeLiteral("ana_p%@x.com"), "ana\\_p\\%@x.com");
  assert.equal(likeLiteral("a\\b"), "a\\\\b");
  assert.equal(likePattern("50%"), "%50\\%%");
});

test("no file writes SQL by hand or loads a raw database driver", () => {
  const raw = /from ["'](pg|postgres|mysql2?|better-sqlite3|sqlite3?)["']|\bsql`|\.unsafe\(|\.query\(\s*[`"']\s*(select|insert|update|delete|with)\b/i;
  const found = source.filter((f) => raw.test(read(f))).map(rel);
  assert.deepEqual(found, [], "use the Supabase query builder or a database function with parameters");
});

test("text in an or() filter is either escaped or made by the server", () => {
  // Interpolated or concatenated parts of a `.or(...)` argument.
  const allowed = /^(filterWord\(|today$|new Date\()/;
  const problems = [];
  for (const f of source) {
    const text = read(f);
    for (const m of text.matchAll(/\.or\(/g)) {
      let depth = 1;
      let i = m.index + 4;
      while (i < text.length && depth > 0) {
        if (text[i] === "(") depth++;
        else if (text[i] === ")") depth--;
        i++;
      }
      const arg = text.slice(m.index + 4, i - 1);
      const parts = [
        ...[...arg.matchAll(/\$\{([^}]*)\}/g)].map((x) => x[1].trim()),
        ...[...arg.matchAll(/["'`]\s*\+\s*([^+]+)/g)].map((x) => x[1].trim()),
      ];
      for (const part of parts) if (!allowed.test(part)) problems.push(rel(f) + ": " + part);
    }
  }
  assert.deepEqual(problems, [], "wrap typed text in filterWord() before putting it in .or()");
});

test("database functions don't build SQL from text", () => {
  const dir = join(root, "supabase/migrations");
  const problems = [];
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".sql"))) {
    const sql = read(join(dir, name));
    for (const m of sql.matchAll(/\bexecute\b(?!\s+(function|procedure|on)\b)([^;]*);/gi)) {
      const statement = m[2];
      // Allowed: format() with %I (a quoted identifier) over the migration's own table names.
      if (/\|\||%s/.test(statement) || !/^\s*format\(/i.test(statement)) problems.push(name + ": execute" + statement.slice(0, 80));
    }
  }
  assert.deepEqual(problems, []);
});
