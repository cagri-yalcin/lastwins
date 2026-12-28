import { WORDS, groups, hazards, read } from "./json.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const TRY = {
  start: ['{\n  "name": "ann",\n  "role": "admin",\n  "role": "user"\n}', "role"],
  case: ['{\n  "role": "user",\n  "Role": "admin"\n}', "role"],
  id: ['{\n  "customer": 9007199254740993\n}', "customer"],
  huge: ['{\n  "limit": 1e400\n}', "limit"],
  null: ['{\n  "role": ["user"],\n  "role": "admin",\n  "role": "user"\n}', "role"],
  comma: ['{\n  "role": "user",\n}', "role"],
  half: ['{\n  "name": "ann \\ud83d"\n}', "name"],
};
function go() {
  const text = $("json").value, field = $("field").value;
  let doc;
  try { doc = read(text); } catch (e) {
    $("answer").textContent = text.trim() ? "This is no JSON." : "Paste some JSON.";
    $("why").textContent = text.trim() ? `Look for the mistake: ${e.message}.` : "";
    $("found").replaceChildren();
    return;
  }
  const g = groups(doc, field), h = hazards(doc), all = g.reduce((n, x) => n + x.programs.length, 0);
  $("answer").textContent = g.length > 1 ? `${all} programs, ${g.length} answers.` : g[0].state === "absent" ? "Nobody finds this field." : "They all find the same.";
  $("why").textContent = h.length ? `In this text: ${[...new Set(h.map((x) => WORDS[x.what]))].join("; ")}.` : g.length > 1 ? "" : "And there is nothing in the text that programs disagree about.";
  $("found").replaceChildren(...g.map((x) => el("div", { className: `${x.state}` }, el("p", { className: "what", textContent: x.text }), el("ul", {}, ...x.programs.map((p) => el("li", {}, el("b", { textContent: p.name }), " ", el("code", { textContent: p.code })))))));
}
function use(name) { [$("json").value, $("field").value] = TRY[name]; go(); }
for (const b of document.querySelectorAll("[data-n]")) b.addEventListener("click", () => use(b.dataset.n));
$("ask").addEventListener("input", go);
$("ask").addEventListener("submit", (e) => e.preventDefault());
use("start");
