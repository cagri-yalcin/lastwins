import com.fasterxml.jackson.databind.*;
import com.google.gson.*;
import java.io.*;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

public class Role {
  static String hex(String s) {
    StringBuilder b = new StringBuilder("s");
    s.codePoints().forEach(c -> {
      byte[] x = c >= 0xd800 && c < 0xe000 ? new byte[] {(byte) (0xe0 | c >> 12), (byte) (0x80 | c >> 6 & 63), (byte) (0x80 | c & 63)} : Character.toString(c).getBytes(StandardCharsets.UTF_8);
      b.append(HexFormat.of().formatHex(x));
    });
    return b.toString();
  }
  static String jackson(ObjectMapper m, String t) {
    try {
      JsonNode n = m.readTree(t);
      if (n == null || !n.has("role")) return "-";
      n = n.get("role");
      if (n.isNull()) return "n";
      if (n.isBoolean()) return n.asBoolean() ? "t" : "f";
      if (n.isIntegralNumber()) return "i" + n.bigIntegerValue();
      if (n.isNumber()) return String.format("d%016x", Double.doubleToRawLongBits(n.doubleValue()));
      if (n.isTextual()) return hex(n.textValue());
      return n.isObject() ? "o" : "a";
    } catch (IOException e) { return "!"; }
  }
  static String gson(String t) {
    try {
      JsonElement e = JsonParser.parseString(t);
      if (!e.isJsonObject() || !e.getAsJsonObject().has("role")) return "-";
      e = e.getAsJsonObject().get("role");
      if (e.isJsonNull()) return "n";
      if (e.isJsonObject()) return "o";
      if (e.isJsonArray()) return "a";
      JsonPrimitive p = e.getAsJsonPrimitive();
      return p.isBoolean() ? (p.getAsBoolean() ? "t" : "f") : p.isNumber() ? "x" + p.getAsString() : hex(p.getAsString());
    } catch (JsonParseException e) { return "!"; }
  }
  public static void main(String[] args) throws Exception {
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
    PrintStream out = new PrintStream(new BufferedOutputStream(System.out), false);
    ObjectMapper m = new ObjectMapper();
    for (String l; (l = in.readLine()) != null; ) {
      String t = new String(HexFormat.of().parseHex(l.strip().substring(1)), StandardCharsets.UTF_8);
      out.println(jackson(m, t) + " " + gson(t));
    }
    out.flush();
  }
}
