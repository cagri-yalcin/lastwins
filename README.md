# LastWins

[![tests](https://github.com/cagri-yalcin/lastwins/actions/workflows/tests.yml/badge.svg)](https://github.com/cagri-yalcin/lastwins/actions/workflows/tests.yml)

**The last one wins. Unless the first one does.**

The same field stands twice in a JSON text. Your code reads `user`, the database reads `admin`, and neither of them complains. LastWins shows what sixteen ways of reading find in the same text: seven languages, `jq` and four databases.

**[Try it in your browser](https://cagri-yalcin.github.io/lastwins/)**. Nothing you type is sent anywhere.

![Fourteen programs read user, MariaDB and SQLite read admin](docs/demo.png)

## Where they disagree

| In the text | What happens |
|---|---|
| `{"role": "admin", "role": "user"}` | 14 take the last one. **MariaDB (`json_value`) and SQLite take the first.** MySQL and MariaDB do not agree. |
| `{"role": "user", "Role": "admin"}` | Go reads `admin` into a struct, and so does C# with the settings of ASP.NET. The others keep them apart. |
| `9007199254740993` | JavaScript and Go (without a type) make `9007199254740992` of it. |
| `1e400` | Go and MySQL refuse the text, some say infinity, some keep the digits. Go refuses only if it needs the number. |
| `{"role": 1,}` | SQLite takes it. MariaDB finds the `1` and never looks at the rest. |
| `{"role": 1} and more` | Jackson reads the front and says nothing about the rest. |
| `NaN` | Python and `jq` take it for a number, Gson for the text `"NaN"`, SQLite for `null`. |
| `"\ud83d"`, half an emoji | Refused, kept, or replaced by `�`. |

## When it matters

Two programs have to read **the same text**. One checks it and hands it on as it came, and the next one reads something else. If the first one writes the JSON anew from what it has read, there is nothing left to disagree about.

The long number needs no bad will: two customers whose numbers differ in the last digit become one, as soon as the number goes through JavaScript.

What to do: read once, and pass on what you have read. Refuse a field that stands there twice (`object_pairs_hook` in Python, `STRICT_DUPLICATE_DETECTION` in Jackson, a check of your own elsewhere). Send long numbers as text.

## Your own files

You need Node.js 20 or newer. There is nothing else to install, and nothing is sent anywhere.

```console
$ npx github:cagri-yalcin/lastwins body.json
$  a comma too many
$.role  the same field twice
$.id  a number that loses digits in JavaScript: 9007199254740993 becomes 9007199254740992
$.tags[0].A  two fields that differ only in big and small letters: and "a"
```

It looks at every depth. `--field role` says what each program finds in one field, `-` reads the input. The exit code is 1 if there is something to disagree about, so it can stand in a test.

## How it is checked

`bench/engine.mjs` makes random JSON texts, half of them with things that are not in the standard: comments, commas too many, single quotes, `NaN`, more text after the end. The real programs look for the field `role`, and the tool has to find the same, down to the last bit of a number.

In the last large run that was 100,000 texts for each way, 1,599,465 answers, with no difference. The runs before it found a lot that the tool did not know: MariaDB goes past lists and objects to the first plain value, and version 10.11 makes `NULL` of an empty string (11.8 does not). MySQL refuses `0e400`, although that is zero.

Every push does it again with new texts.

## Limits

- Only fields of the outermost object, and only what this reader understands. Gson and SQLite take even more than that; for such a text the tool says that it is no JSON.
- Very deep nesting and numbers with thousands of digits are not measured. Neither are fields with `s` or `k` in Go structs, where two old signs (`ſ` and the Kelvin sign) count as the same letter.
- MariaDB never says that it refuses a text. It answers `NULL`, the same as for a field that is not there.
- MySQL can be wrong in the last digit of a number with a decimal point. That is allowed for in the comparison.
- Ruby's reader (json 2.6) makes broken signs of a first half of an emoji. The tool only says that something is broken there.
- Versions differ. Measured were, among others, MySQL 8.0 and 8.4, MariaDB 10.11 and 11.8, PostgreSQL 16, SQLite 3.45, Go 1.24 and 1.26, .NET 8, Jackson 2.14, Gson 2.10, `jq` 1.7 and Ruby's json 2.6 and 2.21. Older MySQL (before 8.0.3) [kept the first field](https://bugs.mysql.com/bug.php?id=86866). Each reader has settings; here they are as they come.

## Before this

[RFC 8259](https://www.rfc-editor.org/rfc/rfc8259#section-4) says that names should be unique, and that what happens otherwise cannot be predicted. Nicolas Seriot tested many readers in “Parsing JSON is a Minefield”, and Bishop Fox wrote about [what this means between two services](https://bishopfox.com/blog/json-interoperability-vulnerabilities). This one is for one text and one field: yours.

The fonts are Archivo and Noto Sans Mono (OFL).

## Türkçe özet

Bir JSON metninde aynı alan iki kez geçiyorsa hangisi sayılır? Programların çoğu sonuncuyu okur, MariaDB ve SQLite ilkini. Kodunuz `user` görürken veritabanı `admin` görebilir ve ikisi de uyarı vermez. LastWins aynı metinde yedi dilin, `jq`'nun ve dört veritabanının ne bulduğunu gösterir. Uzun numaralarda da sorun var: JavaScript 9007199254740993 sayısını 9007199254740992 yapar. Gerçek programların 1.599.465 cevabıyla karşılaştırıldı, fark çıkmadı. Sorun, iki program aynı ham metni okuduğunda ortaya çıkar. Korunmak için metin bir kez okunmalı ve ham metin değil okunan değer aktarılmalı, iki kez geçen alan reddedilmeli, uzun numaralar metin olarak gönderilmelidir.

## Licence

MIT. Developed with Claude (AI) by İbrahim Çağrı Yalçın.
