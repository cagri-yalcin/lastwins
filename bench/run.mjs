// The real programs: how to call them, and how to read their answers.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), ".."), at = (f) => join(root, "bench", "programs", f), build = (f) => join(root, "build", f);
const env = (name, other) => (process.env[name] ?? other).split(" ");
const JARS = ["jackson-databind", "jackson-core", "jackson-annotations", "gson"].map((j) => `/usr/share/java/${j}.jar`);
export const RUN = {
  python: { command: ["python3", at("role.py")], ids: ["python"] },
  node: { command: ["node", at("role.cjs")], ids: ["js"] },
  php: { command: ["php", at("role.php")], ids: ["php"] },
  ruby: { command: [process.env.RUBY ?? "ruby", at("role.rb")], ids: ["ruby"] },
  go: { command: [build("role-go")], ids: ["go", "go-struct"] },
  java: { command: ["java", "-cp", [build("java"), ...JARS].join(":"), "Role"], ids: ["jackson", "gson"] },
  dotnet: { command: ["dotnet", build("cs/role.dll")], ids: ["cs", "cs-class", "cs-web"] },
  jq: { command: ["jq", "-r", "-f", at("role.jq")], ids: ["jq"], feed: (t) => JSON.stringify(t) },
  postgres: { command: [...env("PSQL", "psql"), "-qAt"], ids: ["postgres"], sql: true },
  mysql: { command: [...env("MYSQL", "mysql -uroot -h127.0.0.1 -P3306"), "-N", "-B"], ids: ["mysql"], sql: true },
  mariadb: { command: [...env("MARIA", "mysql -uroot -h127.0.0.1 -P3307"), "-N", "-B"], ids: ["mariadb"], sql: true },
  sqlite: { command: ["sqlite3", ":memory:"], ids: ["sqlite"], sql: true },
};
const hex = (s) => Buffer.from(s).toString("hex");
const SQL = {
  postgres: { text: (h) => `convert_from('\\x${h}','UTF8')`, before: "create temp table j (n int, t text);",
    ask: `select case when not pg_input_is_valid(t, 'jsonb') then '!' else (select case when jsonb_typeof(d) <> 'object' or not d ? 'role' then '-' else case jsonb_typeof(d->'role') when 'null' then 'n' when 'boolean' then left(d->>'role', 1) when 'number' then 'x' || (d->>'role') when 'string' then 's' || encode(convert_to(d->>'role', 'UTF8'), 'hex') else left(jsonb_typeof(d->'role'), 1) end end from (select t::jsonb d) q) end from j order by n;` },
  mysql: { text: (h) => `convert(x'${h}' using utf8mb4)`, before: "set names utf8mb4; create database if not exists lastwins; use lastwins; create temporary table j (n int primary key, t text character set utf8mb4);",
    ask: `select case when not json_valid(t) then '!' when json_type(t) <> 'OBJECT' or not json_contains_path(t, 'one', '$.role') then '-' else case json_type(json_extract(t, '$.role')) when 'NULL' then 'n' when 'BOOLEAN' then left(json_extract(t, '$.role'), 1) when 'INTEGER' then concat('i', json_extract(t, '$.role')) when 'UNSIGNED INTEGER' then concat('i', json_extract(t, '$.role')) when 'DOUBLE' then concat('y', json_extract(t, '$.role')) when 'STRING' then concat('s', lower(hex(json_unquote(json_extract(t, '$.role'))))) when 'OBJECT' then 'o' else 'a' end end from j order by n;` },
  mariadb: { text: (h) => `convert(x'${h}' using utf8mb4)`, before: "set names utf8mb4; create database if not exists lastwins; use lastwins; create temporary table j (n int primary key, t text character set utf8mb4);",
    ask: "select coalesce(concat('v', lower(hex(json_value(t, '$.role')))), '0') from j order by n;" },
  sqlite: { text: (h) => `cast(x'${h}' as text)`, before: "create table j (n int, t text);",
    ask: `select case when json_error_position(t) then '!' else case json_type(t, '$.role') when 'null' then 'n' when 'true' then 't' when 'false' then 'f' when 'integer' then case typeof(t ->> '$.role') when 'integer' then 'i' || (t ->> '$.role') else 'y' || format('%!.17g', t ->> '$.role') end when 'real' then coalesce('y' || format('%!.17g', t ->> '$.role'), 'n') when 'text' then 's' || lower(hex(cast(t ->> '$.role' as blob))) when 'object' then 'o' when 'array' then 'a' else '-' end end from j order by n;` },
};
/** One list of answers for each program, for a list of texts. */
export function real(name, texts) {
  const r = RUN[name];
  let input = `${texts.map(r.feed ?? ((t) => `x${hex(t)}`)).join("\n")}\n`;
  if (r.sql) {
    const q = SQL[name], rows = [];
    for (let i = 0; i < texts.length; i += 500) rows.push(`insert into j values ${texts.slice(i, i + 500).map((t, k) => `(${i + k},${q.text(hex(t))})`).join(",")};`);
    input = `${q.before}\n${rows.join("\n")}\n${q.ask}\n`;
  }
  const done = spawnSync(r.command[0], r.command.slice(1), { input, maxBuffer: 1 << 29, env: { ...process.env, PYTHONUTF8: "1" } });
  const out = (done.stdout ?? "").toString().replace(/\n$/, "").split("\n").map((l) => (r.ids.length > 1 ? l.trim().split(" ") : [l]));
  if (done.status || out.length !== texts.length) throw new Error(`${name}: ${out.length} answers for ${texts.length} texts. ${done.error ?? done.stderr.toString().slice(-1200)}`);
  return r.ids.map((_, i) => out.map((l) => l[i]));
}
