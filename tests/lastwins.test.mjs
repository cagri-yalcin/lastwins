import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PROGRAMS, ask, groups, hazards, read, say } from "../site/json.js";

const find = (id, text, field = "role") => say(ask(PROGRAMS.find((p) => p.id === id), read(text), field));
const what = (text) => hazards(read(text)).map((h) => `${h.where} ${h.what}`).join(", ");

test("the same field twice", () => {
  const g = groups(read('{"role":"admin","role":"user"}'), "role");
  assert.deepEqual(g.map((x) => [x.text, x.programs.length]), [['"user"', 14], ['"admin"', 2]]);
  assert.deepEqual(g[1].programs.map((p) => p.id), ["mariadb", "sqlite"]);
  assert.equal(find("mariadb", '{"role":["user"],"role":"admin","role":"user"}'), '"admin"');
  assert.equal(find("sqlite", '{"role":["user"],"role":"admin"}'), "a list");
  assert.equal(find("js", '{"role":1,"\\u0072ole":2}'), "2");
});

test("big and small letters", () => {
  const text = '{"role":"user","Role":"admin"}';
  assert.deepEqual(groups(read(text), "role")[1].programs.map((p) => p.id), ["go-struct", "cs-web"]);
  assert.equal(what(text), "$.Role case");
});

test("numbers", () => {
  assert.equal(find("js", '{"role":9007199254740993}'), "9007199254740992");
  assert.equal(find("python", '{"role":9007199254740993}'), "9007199254740993");
  assert.equal(find("php", '{"role":9223372036854775808}'), "9223372036854775808");
  assert.equal(groups(read('{"role":1.50}'), "role").length, 1);
  assert.equal(find("go", '{"x":1e400,"role":1}'), "refuses the text");
  assert.equal(find("go-struct", '{"x":1e400,"role":1}'), "1");
  assert.equal(find("mysql", '{"role":0e400}'), "refuses the text");
  assert.equal(what('[1, 9007199254740993, {"a b": 1e999}]'), '$[1] digits, $[2]["a b"] huge');
  assert.equal(what("[9007199254740992, 1e21, 0.1]"), "");
});

test("not in the standard", () => {
  assert.equal(find("sqlite", "{role:'user',}"), '"user"');
  assert.equal(find("gson", '{"role":[1,]}'), "a list");
  assert.equal(find("gson", '{"role":1,}'), "refuses the text");
  assert.equal(find("mariadb", '{"role":1,}'), "1");
  assert.equal(find("jackson", '{"role":1} x'), "1");
  assert.equal(find("python", '{"role":NaN}'), "NaN");
  assert.equal(find("go", '{"role":"\\ud800"}'), '"\ufffd"');
  assert.equal(what("\ufeff{'a':1,/* */}"), "$ mark, $ single, $ comment, $ comma");
  for (const bad of ["", "{", '{"a"}', "[1 2]", "01", "1.", "+1", '"\\x"', "tru", '{"a":1,,}', "[,]", '"abc']) assert.throws(() => read(bad), /at character/, bad);
});

test("the command line", () => {
  const cli = (input, ...a) => spawnSync(process.execPath, [fileURLToPath(new URL("../bin/lastwins.mjs", import.meta.url)), ...a], { encoding: "utf8", input });
  assert.equal(cli('{"a":1}', "-").status, 0);
  const r = cli('{"a":1,"a":2}', "-");
  assert.equal(r.status, 1);
  assert.match(r.stdout, /\$\.a {2}the same field twice/);
  assert.equal(JSON.parse(cli('{"a":1,"a":2}', "-", "--field", "a", "--json").stdout).found.length, 2);
  assert.equal(cli('{"a":1}', "-", "--field", "a").status, 0);
  assert.equal(cli("{", "-").status, 2);
  assert.equal(cli(Buffer.from([0x22, 0xff, 0x22]), "-").status, 2);
  assert.equal(cli("", "nothing-here").status, 2);
});
