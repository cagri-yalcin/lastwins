def show: if type == "null" then "n" elif type == "boolean" then (if . then "t" else "f" end) elif type == "number" then "x" + tojson elif type == "string" then "j" + tojson elif type == "object" then "o" else "a" end;
try (fromjson | if type == "object" and has("role") then .role | show else "-" end) catch "!"
