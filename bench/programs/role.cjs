const show = (v) => {
  if (v === null) return "n";
  if (typeof v === "boolean") return v ? "t" : "f";
  if (typeof v === "number") { const b = Buffer.alloc(8); b.writeDoubleBE(v); return `d${b.toString("hex")}`; }
  if (typeof v === "string") return `s${[...v].map((c) => { const n = c.codePointAt(0); return n >= 0xd800 && n < 0xe000 ? Buffer.of(0xe0 | (n >> 12), 0x80 | ((n >> 6) & 63), 0x80 | (n & 63)).toString("hex") : Buffer.from(c).toString("hex"); }).join("")}`;
  return Array.isArray(v) ? "a" : "o";
};
for (const line of require("fs").readFileSync(0, "utf8").trim().split("\n")) {
  let out;
  try { const v = JSON.parse(Buffer.from(line.slice(1), "hex").toString()); out = v && typeof v === "object" && Object.hasOwn(v, "role") ? show(v.role) : "-"; } catch { out = "!"; }
  console.log(out);
}
