package main

import (
	"bufio"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"math"
	"os"
	"strings"
)

func show(v any) string {
	switch v := v.(type) {
	case nil:
		return "n"
	case bool:
		return map[bool]string{true: "t", false: "f"}[v]
	case float64:
		return fmt.Sprintf("d%016x", math.Float64bits(v))
	case string:
		return fmt.Sprintf("s%x", v)
	case map[string]any:
		return "o"
	}
	return "a"
}

func main() {
	in := bufio.NewScanner(os.Stdin)
	in.Buffer(nil, 1<<20)
	for in.Scan() {
		text, _ := hex.DecodeString(strings.TrimSpace(in.Text())[1:])
		var free any
		a := "!"
		if json.Unmarshal(text, &free) == nil {
			a = "-"
			if m, ok := free.(map[string]any); ok {
				if v, ok := m["role"]; ok {
					a = show(v)
				}
			}
		}
		// The way it is mostly done: a struct with a name for the field.
		none := any("\x00none")
		s := struct {
			Role any `json:"role"`
		}{none}
		b := "!"
		if json.Unmarshal(text, &s) == nil {
			b = "-"
			if v, ok := s.Role.(string); !ok || v != none {
				b = show(s.Role)
			}
		}
		fmt.Println(a, b)
	}
}
