// How sixteen programs read one field of the same JSON text. No dependencies.
// A tolerant reader takes the text apart and notes everything that is not in the standard; the rules say who puts up with what.

class NotJson extends Error {}
/** Halves of a sign: \ud800 without its other half is "high", \udc00 without its first half is "low". */
const halves = (s) => { const h = [...s].filter((c) => c >= "\ud800" && c <= "\udfff" && c.length === 1); return { lone: h.length > 0, high: h.some((c) => c < "\udc00") }; };
/** The text as a tree. extras: [name, position] for everything outside the standard. */
export function read(text) {
  const extras = [];
  let i = 0;
  const no = (why) => { throw new NotJson(`${why} at character ${i + 1}`); };
  const note = (name, at = i) => extras.push([name, at]);
  function gap() {
    for (;;) {
      if (" \t\n\r".includes(text[i]) && i < text.length) i++;
      else if (text.startsWith("/*", i) && text.includes("*/", i + 2)) { note("comment"); i = text.indexOf("*/", i + 2) + 2; } else return;
    }
  }
  function string() {
    const q = text[i], from = i;
    if (q === "'") note("single");
    let out = "";
    for (i++; text[i] !== q; i++) {
      const c = text[i];
      if (c === undefined) no("the text ends in the middle of a string");
      if (c < " ") note("control", from);
      if (c !== "\\") { out += c; continue; }
      const e = text[++i], plain = { b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", "/": "/", "\\": "\\", '"': '"' }[e];
      if (plain !== undefined) out += plain;
      else if (e === "u" && /^[0-9a-f]{4}/i.test(text.slice(i + 1, i + 5))) { out += String.fromCharCode(parseInt(text.slice(i + 1, i + 5), 16)); i += 4; } else no("a \\ with a sign that JSON does not know");
    }
    i++;
    return out;
  }
  function value() {
    const at = i, c = text[i];
    const done = (v) => ({ ...v, at, end: i });
    if (c === '"' || c === "'") { const s = string(); return done({ kind: "string", value: s, ...halves(s) }); }
    if (c === "{" || c === "[") {
      const object = c === "{", close = object ? "}" : "]", members = [];
      i++;
      gap();
      while (text[i] !== close) {
        let key;
        if (object) {
          if (text[i] === '"' || text[i] === "'") key = string();
          else { const m = /^[A-Za-z_$][\w$]*/.exec(text.slice(i)); if (!m) no("here should be the name of a field"); note("bare"); [key] = m; i += key.length; }
          gap();
          if (text[i++] !== ":") { i--; no("here should be a colon"); }
          gap();
        }
        members.push({ key, value: value() });
        gap();
        if (text[i] === ",") { const comma = i++; gap(); if (text[i] === close) note(object ? "comma" : "comma in a list", comma); } else if (text[i] !== close) no(`here should be a comma or ${close}`);
      }
      i++;
      return done({ kind: object ? "object" : "array", members });
    }
    const m = /^(?:true|false|null|NaN|-?Infinity|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)(?![\w.$+-])/.exec(text.slice(i));
    if (!m) no("here should be a value");
    i += m[0].length;
    if (/^[tfn]/.test(m[0])) return done({ kind: m[0] });
    if (/[NI]/.test(m[0])) { note("nan", at); return done({ kind: "odd", raw: m[0] }); }
    return done({ kind: "number", raw: m[0] });
  }
  if (text[0] === "\ufeff") { note("mark"); i++; }
  gap();
  const root = value();
  const end = i;
  gap();
  if (i < text.length) note("after");
  return { root, extras, end, touches: root.end < text.length && !" \t\r\n".includes(text[root.end]) };
}

const INT64 = [-(2n ** 63n), 2n ** 63n - 1n], UINT64 = [INT64[0], 2n ** 64n - 1n], ANY = [null, null];
// ints: which whole numbers stay exact; null: none, everything is a double. raw: the digits are kept as text.
// high: only for the first half. loose: does not look at what stands behind the end. tight: no comment there.
// huge: 1e400. zeros: 0e400 counts as huge too. lone: half of a sign such as \ud800. Where a rule ends in "read", it holds only for the field that is asked for.
const P = (id, name, code, group, o) => ({ id, name, code, group, first: false, puts: [], ints: null, huge: "inf", lone: "keep", ...o });
export const PROGRAMS = [
  P("js", "JavaScript", "JSON.parse", "code", {}),
  P("python", "Python", "json.loads", "code", { ints: ANY, puts: ["nan", "mark"] }),
  P("php", "PHP", "json_decode", "code", { ints: INT64, lone: "refuse" }),
  P("ruby", "Ruby", "JSON.parse", "code", { ints: ANY, puts: ["comment"], high: "garble" }),
  P("go", "Go, into a map", "json.Unmarshal(text, &m)", "code", { huge: "refuse", lone: "replace", zero: true }),
  P("go-struct", "Go, into a struct", "json.Unmarshal(text, &account)", "code", { huge: "refuse read", lone: "replace", zero: true, fold: true, object: true }),
  P("jackson", "Java, Jackson", "mapper.readTree", "code", { ints: ANY, puts: ["after"], loose: true }),
  P("gson", "Java, Gson", "JsonParser.parseString", "code", { raw: true, puts: ["comment", "comma in a list", "single", "bare", "control", "nan", "mark"], tight: true, nan: "string" }),
  P("cs", "C#", "JsonDocument.Parse", "code", { raw: true, lone: "refuse read" }),
  P("cs-class", "C#, into a class", "JsonSerializer.Deserialize", "code", { raw: true, lone: "refuse read", object: true }),
  P("cs-web", "C#, in ASP.NET", "JsonSerializerDefaults.Web", "code", { raw: true, lone: "refuse read", object: true, fold: true }),
  P("jq", "jq", "fromjson", "code", { raw: true, puts: ["nan", "mark"], lone: "replace", high: "refuse" }),
  P("postgres", "PostgreSQL", "jsonb ->> …", "database", { raw: true, lone: "refuse", nul: "refuse" }),
  P("mysql", "MySQL 8", "json ->> …", "database", { ints: UINT64, huge: "refuse", zeros: true, lone: "refuse" }),
  P("mariadb", "MariaDB", "json_value(…)", "database", { raw: true, first: true, early: true, lone: "refuse" }),
  P("sqlite", "SQLite", "json ->> …", "database", { ints: INT64, first: true, puts: ["nan", "mark", "comma", "comma in a list", "comment", "single", "bare"] }),
];

/** A number the way a program holds it: { whole }, { double } or { raw }. */
function number(p, raw) {
  if (p.raw) return { raw };
  const whole = /^-?\d+$/.test(raw);
  if (whole && p.ints) { const n = BigInt(raw); if (p.ints[0] === null || (n >= p.ints[0] && n <= p.ints[1])) return { whole: String(n) }; }
  return { double: Number(raw) };
}
/** MySQL looks at the exponent alone: 0e400 is too much for it as well. */
const tooHigh = (raw) => { const m = /(?:\.(\d+))?[eE]\+?(\d+)$/.exec(raw); return Boolean(m) && Number(m[2]) > 308 + (m[1]?.length ?? 0); };
function visit(v, f) { f(v); for (const m of v.members ?? []) visit(m.value, f); }
/** What is in `field`? { state: "refused" | "absent" | "value", kind, value, why } */
export function ask(p, doc, field) {
  const { root, extras } = doc, no = (why) => ({ state: "refused", why });
  const hits = root.kind === "object" ? root.members.filter((m) => m.key === field || (p.fold && m.key.toLowerCase() === field.toLowerCase())) : [];
  // MariaDB goes past lists and objects, stops at the first field with a plain value, and does not look at the rest.
  const hit = p.early ? hits.find((h) => !h.value.members) ?? hits[0] : p.first ? hits[0] : hits.at(-1);
  const until = p.early && hit && !hit.value.members ? hit.value.end : Infinity;
  if (p.id === "gson" && root.kind === "null" && !extras.some(([, at]) => at < doc.end)) return { state: "absent" };
  if (p.id === "jackson" && doc.touches && root.kind === "number") return no("after");
  const odd = p.early && hit?.value.raw === "-Infinity";
  const extra = extras.find(([name, at]) => at < (odd ? hit.value.at : until) && (at >= doc.end ? !p.loose && (p.tight || !p.puts.includes(name)) : !p.puts.includes(name)));
  if (extra) return no(extra[0]);
  let why;
  visit(root, (v) => {
    if (v.at >= until || (v.kind !== "number" && v.kind !== "string")) return;
    if (p.huge === "refuse" && v.kind === "number" && (!Number.isFinite(Number(v.raw)) || (p.zeros && tooHigh(v.raw)))) why ??= "huge";
    if ((p.lone === "refuse" && v.lone) || (p.high === "refuse" && v.high)) why ??= "lone";
    if (p.nul === "refuse" && v.kind === "string" && v.value.includes("\0")) why ??= "nul";
  });
  if (p.huge === "refuse read" && hits.some((h) => { let bad = false; visit(h.value, (v) => { bad ||= v.kind === "number" && !Number.isFinite(Number(v.raw)); }); return bad; })) why ??= "huge";
  if (why) return no(why);
  // It takes the minus sign for a whole number.
  if (odd) return { state: "value", kind: "string", value: "-" };
  if (p.object && root.kind !== "object" && root.kind !== "null") return no("object");
  if (!hit) return { state: "absent" };
  const v = hit.value, is = (kind, value) => ({ state: "value", kind, value });
  if (v.kind === "string") {
    if (v.lone && p.lone === "refuse read") return no("lone");
    if (v.high && p.high === "garble") return is("broken");
    return is("string", v.lone && p.lone === "replace" ? v.value.toWellFormed() : v.value);
  }
  if (v.kind === "odd") return p.nan === "string" ? is("string", v.raw) : p.id === "sqlite" && v.raw === "NaN" ? is("null") : is("number", { double: Number(v.raw) });
  if (v.kind === "number") {
    return is("number", number(p, v.raw));
  }
  return is(v.kind);
}
const cut = (t) => (t.length > 60 ? `${t.slice(0, 57)}…` : t);
/** 1.50e3, 1500 and 15E2 are the same number. */
export const plain = (t) => { const m = /^(-?)(\d+)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(t); if (!m) return t; const f = m[3] ?? "", d = (m[2] + f).replace(/^0+/, ""), z = d.replace(/0+$/, ""); return z ? `${m[1]}${z}e${Number(m[4] ?? 0) - f.length + d.length - z.length}` : "0"; };
/** Programs that found the same, the largest group first: [{ text, kind, programs }] */
export function groups(doc, field) {
  const g = new Map();
  for (const p of PROGRAMS) {
    const r = ask(p, doc, field), text = say(r), k = r.kind === "number" ? `number ${plain(text)}` : `${r.state} ${r.kind} ${text}`;
    if (!g.has(k)) g.set(k, { text, state: r.state, programs: [] });
    g.get(k).programs.push({ id: p.id, name: p.name, code: p.code, group: p.group, why: r.why });
  }
  return [...g.values()].sort((a, b) => b.programs.length - a.programs.length);
}
/** The answer in words for people. */
export function say(r) {
  if (r.state === "refused") return "refuses the text";
  if (r.state === "absent") return "no such field";
  if (r.kind === "string") return cut(JSON.stringify(r.value));
  if (r.kind === "number") { const { raw, whole, double } = r.value; return cut(raw ?? whole ?? (Object.is(double, -0) ? "-0" : Math.abs(double) >= 1e15 && Math.abs(double) < 1e21 ? BigInt(double).toString() : String(double))); }
  return r.kind === "broken" ? "broken signs" : r.kind === "object" ? "an object" : r.kind === "array" ? "a list" : r.kind;
}

/** Everything in the text, at any depth, that programs do not agree about. */
export function hazards(doc) {
  const found = [], path = (p, k) => (typeof k === "number" ? `${p}[${k}]` : /^[A-Za-z_]\w*$/.test(k) ? `${p}.${k}` : `${p}[${JSON.stringify(k)}]`);
  for (const [name] of doc.extras) found.push({ what: name, where: "$" });
  (function walk(v, at) {
    if (v.kind === "number") {
      const n = Number(v.raw);
      if (!Number.isFinite(n)) found.push({ what: "huge", where: at, detail: v.raw });
      else if (/^-?\d+$/.test(v.raw) && !Number.isSafeInteger(n) && BigInt(n) !== BigInt(v.raw)) found.push({ what: "digits", where: at, detail: `${v.raw} becomes ${BigInt(n)}` });
    }
    if (v.lone) found.push({ what: "lone", where: at });
    if (v.kind === "string" && v.value.includes("\0")) found.push({ what: "nul", where: at });
    if (v.kind === "object") {
      const seen = new Map();
      for (const { key } of v.members) {
        const low = key.toLowerCase(), old = seen.get(low);
        if (old === undefined) seen.set(low, key);
        else if (old === key) found.push({ what: "twice", where: path(at, key) });
        else found.push({ what: "case", where: path(at, key), detail: `and ${JSON.stringify(old)}` });
      }
    }
    v.members?.forEach((m, i) => walk(m.value, path(at, m.key ?? i)));
  })(doc.root, "$");
  return found.filter((f, i) => found.findIndex((g) => g.what === f.what && g.where === f.where) === i);
}
export const WORDS = {
  twice: "the same field twice", case: "two fields that differ only in big and small letters", digits: "a number that loses digits in JavaScript", huge: "a number that is too large for a double",
  lone: "half of a sign (a lone \\ud800 to \\udfff)", nul: "a zero sign (\\u0000)", nan: "NaN or Infinity", comma: "a comma too many", comment: "a comment", single: "single quotes", bare: "a field name without quotes",
  control: "a line break or tab inside a string", mark: "a byte order mark at the front", after: "more text after the end", object: "the text is no object",
};
