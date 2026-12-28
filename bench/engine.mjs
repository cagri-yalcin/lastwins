// Random JSON texts: sixteen real ways of reading and this tool have to find the same in the field "role".
//   node bench/engine.mjs 5000 1 [program ...]
import { PROGRAMS, ask, plain, read } from "../site/json.js";
import { RUN, real } from "./run.mjs";

const total = Number(process.argv[2] ?? 2000), only = process.argv.slice(4);
let s = Number(process.argv[3] ?? 1) * 2654435761 >>> 0;
const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const pick = (l) => l[Math.floor(rnd() * l.length)], maybe = (p) => rnd() < p, digits = (n) => Array.from({ length: n }, () => Math.floor(rnd() * 10)).join("");

function number() {
  const whole = pick([() => "0", () => "1", () => pick(["9007199254740991", "9007199254740992", "9007199254740993", "9223372036854775807", "9223372036854775808", "18446744073709551615", "18446744073709551616"]), () => `${1 + Math.floor(rnd() * 9)}${digits(Math.floor(rnd() * 28))}`])();
  const tail = pick([() => "", () => "", () => "", () => `.${digits(1 + Math.floor(rnd() * 4))}`, () => `${pick("eE")}${pick(["", "+", "-"])}${Math.floor(rnd() * 30)}`, () => (maybe(0.2) ? `e${pick(["400", "999"])}` : "")])();
  return (maybe(0.25) ? "-" : "") + whole + tail;
}
/** odd: how often something outside the standard turns up. */
function text(odd) {
  const x = (p) => odd && maybe(p), gap = () => (x(0.02) ? pick(["/* x */", "/**/"]) : maybe(0.15) ? pick([" ", "\n", "\t", "  "]) : "");
  const quote = (t) => (x(0.03) && !/['\\]/.test(t) ? `'${t.replaceAll('"', "")}'` : `"${t}"`);
  const string = () => quote(Array.from({ length: Math.floor(rnd() * 5) }, () => pick(["a", "b", "user", "admin", "ş", "é", "🔑", "\\n", "\\\"", "\\\\", "\\/", "\\u0061", "\\u015f", "\\ud83d\\udd11", ...(maybe(0.05) ? ["\\u0000"] : []), ...(maybe(0.05) ? ["\\ud800", "\\udc00"] : []), ...(x(0.05) ? ["\t"] : [])])).join(""));
  const value = (deep) => {
    if (x(0.02)) return pick(["NaN", "Infinity", "-Infinity"]);
    return pick([string, string, number, number, number, () => pick(["true", "false", "null"]), ...(deep < 2 ? [() => object(deep + 1), () => list(deep + 1)] : [])])();
  };
  const name = (deep) => { const n = pick(["role", "role", "role", "Role", "ROLE", "\\u0072ole", "rol\\u0065", "id", "name", "", "ş", ...(deep ? ["x"] : [])]); return x(0.03) && /^\w+$/.test(n) ? n : quote(n); };
  const inside = (a, b, one) => { const l = Array.from({ length: Math.floor(rnd() * 5) }, one); return `${a}${gap()}${l.join(`${gap()},${gap()}`)}${l.length && x(0.04) ? "," : ""}${gap()}${b}`; };
  const object = (deep) => inside("{", "}", () => `${name(deep)}${gap()}:${gap()}${value(deep)}`), list = (deep) => inside("[", "]", () => value(deep));
  return `${x(0.02) ? "\ufeff" : ""}${gap()}${maybe(0.96) ? object(0) : value(1)}${gap()}${x(0.03) ? pick([" x", "{}", " 1"]) : ""}`;
}
const wtf8 = (t) => [...t].map((c) => { const n = c.codePointAt(0); return n >= 0xd800 && n < 0xe000 ? Buffer.of(0xe0 | (n >> 12), 0x80 | ((n >> 6) & 63), 0x80 | (n & 63)).toString("hex") : Buffer.from(c).toString("hex"); }).join("");
const bits = (n) => { const b = Buffer.alloc(8); b.writeDoubleBE(n); return b.toString("hex"); };
const near = (a, b) => a === b || (Number.isNaN(a) && Number.isNaN(b)) || Math.abs(a - b) <= Math.abs(a) * 1e-15;
function agree(id, said, r) {
  if (id === "mariadb") {
    // It answers NULL for null, for nothing, for lists and objects and for a broken text. MariaDB 10.11 also for an empty string, 11.8 no longer.
    const v = r.state !== "value" || ["null", "object", "array"].includes(r.kind) ? null : r.kind === "string" ? r.value : r.kind === "number" ? r.value.raw : r.kind === "true" ? "1" : "0";
    if (v === "" && said === "0") return true;
    return said === (v === null ? "0" : `v${wtf8(v)}`);
  }
  if (r.state === "refused") return said === "!";
  if (r.state === "absent") return said === "-";
  if (r.kind === "string") return said[0] === "j" ? JSON.parse(said.slice(1)) === r.value : said === `s${wtf8(r.value)}`;
  if (r.kind !== "number") return said === r.kind[0];
  const { raw, whole, double } = r.value, rest = said.slice(1);
  if (raw !== undefined) return said[0] === "x" && plain(rest) === plain(raw);
  if (whole !== undefined) return said === `i${whole}`;
  if (said[0] === "x") return Number.isNaN(double) ? rest === "null" : Math.abs(double) === Infinity && Number(rest) === Math.sign(double) * Number.MAX_VALUE;
  if (said[0] === "y") return near(double, Number(rest.replace(/^(-?)Inf$/, "$1Infinity")));
  return said === `d${bits(double)}`;
}
// Half of a sign is a matter of luck in this version of Ruby's reader, so those texts are left out there.
const high = (v) => v.high || (v.members ?? []).some((m) => high(m.value));
let asked = 0, bad = 0, apart = 0;
for (const name in RUN) {
  if (only.length && !only.includes(name)) continue;
  const texts = [];
  while (texts.length < total) { const t = text(maybe(0.5)); texts.push(t); }
  const docs = texts.map((t) => read(t)), answers = real(name, texts);
  RUN[name].ids.forEach((id, j) => {
    const p = PROGRAMS.find((x) => x.id === id), wrong = [];
    let count = 0;
    texts.forEach((t, i) => { const r = ask(p, docs[i], "role"); if (id === "ruby" && high(docs[i].root)) return; count++; if (!agree(id, answers[j][i], r)) wrong.push([t, answers[j][i], JSON.stringify(r)]); });
    asked += count; bad += wrong.length;
    console.log(`${`${p.name} (${p.code})`.padEnd(50)}${count - wrong.length} of ${count} the same`);
    for (const w of wrong.sort((x, y) => x[0].length - y[0].length).slice(0, Number(process.env.SHOW ?? 5))) console.log(`    ${JSON.stringify(w[0])}   it says ${w[1]}, the tool ${w[2]}`);
  });
}
console.log(`all: ${asked - bad} of ${asked} the same`);
process.exit(bad ? 1 : 0);
