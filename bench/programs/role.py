"""One JSON text in a line, in hex. Prints what is in its field "role"."""

import json
import struct
import sys


def show(v: object) -> str:
    if v is None:
        return "n"
    if isinstance(v, bool):
        return "t" if v else "f"
    if isinstance(v, int):
        return f"i{v}"
    if isinstance(v, float):
        return "d" + struct.pack(">d", v).hex()
    if isinstance(v, str):
        return (
            "s"
            + v.encode("utf-16", "surrogatepass")
            .decode("utf-16", "surrogatepass")
            .encode("utf-8", "surrogatepass")
            .hex()
        )
    return "o" if isinstance(v, dict) else "a"


for line in sys.stdin:
    try:
        whole = json.loads(bytes.fromhex(line[1:].strip()))
    except ValueError:
        print("!")
        continue
    print(show(whole["role"]) if isinstance(whole, dict) and "role" in whole else "-")
