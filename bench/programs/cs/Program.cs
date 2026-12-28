using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

var web = new JsonSerializerOptions(JsonSerializerDefaults.Web);
var all = new StringBuilder();
for (string? l; (l = Console.ReadLine()) != null;)
{
    var text = Encoding.UTF8.GetString(Convert.FromHexString(l.Trim()[1..]));
    all.Append($"{Free(text)} {Class(text, null)} {Class(text, web)}\n");
}
Console.Out.Write(all);

string Show(JsonElement e) => e.ValueKind switch
{
    JsonValueKind.Undefined => "-",
    JsonValueKind.Null => "n",
    JsonValueKind.True => "t",
    JsonValueKind.False => "f",
    JsonValueKind.Number => "x" + e.GetRawText(),
    JsonValueKind.String => "s" + Convert.ToHexString(Encoding.UTF8.GetBytes(e.GetString()!)).ToLowerInvariant(),
    JsonValueKind.Object => "o",
    _ => "a",
};
string Free(string t)
{
    try
    {
        using var d = JsonDocument.Parse(t);
        return d.RootElement.ValueKind == JsonValueKind.Object && d.RootElement.TryGetProperty("role", out var v) ? Show(v) : "-";
    }
    catch (Exception e) when (e is JsonException or InvalidOperationException) { return "!"; }
}
string Class(string t, JsonSerializerOptions? how)
{
    try { return Show((JsonSerializer.Deserialize<Account>(t, how) ?? new Account()).Role); }
    catch (Exception e) when (e is JsonException or InvalidOperationException) { return "!"; }
}

class Account { [JsonPropertyName("role")] public JsonElement Role { get; set; } }
