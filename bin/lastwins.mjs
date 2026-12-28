#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { WORDS, groups, hazards, read } from "../site/json.js";

const HELP = `lastwins FILE                 does every program read this JSON the same way? - reads the input
lastwins FILE --field role    what do sixteen programs find in this field?

  curl -s https://api.example.com/me | lastwins -
  lastwins body.json --field role

Without --field it looks through the whole text and names every place that programs do not agree about:
the same field twice, numbers that lose digits, signs that are not in the standard.

  --field NAME  a field of the outermost object
  --json        print the result as JSON
  --help        show this

Nothing is sent anywhere. Exit code: 0 all agree, 1 they do not, 2 could not run`;

const stop = (why) => { console.error(`lastwins: ${why}`); process.exit(2); };
const clean = (t) => t.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, "?");
let args;
try { args = parseArgs({ allowPositionals: true, options: { field: { type: "string" }, json: { type: "boolean" }, help: { type: "boolean" } } }); } catch (e) { stop(e.message); }
const { values: o, positionals: a } = args;
if (o.help) { console.log(HELP); process.exit(0); }
if (a.length !== 1) stop("give one file, or - for the input; --help shows how");
let text, doc;
try { text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(readFileSync(a[0] === "-" ? 0 : a[0])); } catch (e) { stop(`cannot read ${a[0]}: ${e.code === "ERR_ENCODING_INVALID_ENCODED_DATA" ? "it is not UTF-8" : e.code ?? e.message}`); }
try { doc = read(text); } catch (e) { stop(`this is no JSON: ${e.message}`); }
if (o.field !== undefined) {
  const g = groups(doc, o.field);
  if (o.json) console.log(JSON.stringify({ field: o.field, found: g }, null, 2));
  else for (const x of g) console.log(`${clean(x.text)}\n${x.programs.map((p) => `    ${p.name.padEnd(20)}${p.code}${p.why ? `   (${WORDS[p.why]})` : ""}`).join("\n")}\n`);
  process.exitCode = g.length === 1 ? 0 : 1;
} else {
  const h = hazards(doc);
  if (o.json) console.log(JSON.stringify(h, null, 2));
  else if (!h.length) console.log("Every program reads this the same way.");
  else for (const x of h) console.log(`${clean(x.where)}  ${WORDS[x.what]}${x.detail ? `: ${clean(x.detail)}` : ""}`);
  process.exitCode = h.length ? 1 : 0;
}
