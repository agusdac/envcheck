import { describe, expect, test } from "bun:test";
import { parseDotenv, parseDotenvDetailed } from "../src/parseDotenv.js";

describe("parseDotenv", () => {
  test("parses basic assignments", () => {
    const m = parseDotenv("FOO=bar\n#c\nexport BAZ=1");
    expect(m.get("FOO")).toBe("bar");
    expect(m.get("BAZ")).toBe("1");
  });

  test("detects duplicate keys", () => {
    const { duplicateKeys, map, keyLines } = parseDotenvDetailed("A=1\nA=2");
    expect(duplicateKeys).toContain("A");
    expect(map.get("A")).toBe("2");
    expect(keyLines.get("A")).toBe(2);
  });

  test("records 1-based line per key", () => {
    const { keyLines } = parseDotenvDetailed("# c\n\nX=a\nY=b");
    expect(keyLines.get("X")).toBe(3);
    expect(keyLines.get("Y")).toBe(4);
  });

  test("parses double-quoted values", () => {
    const m = parseDotenv('HELLO="world"');
    expect(m.get("HELLO")).toBe("world");
  });

  test("parses single-quoted values", () => {
    const m = parseDotenv("X='a b'");
    expect(m.get("X")).toBe("a b");
  });

  test("does not treat # inside quotes as comment start (line level)", () => {
    const m = parseDotenv('HASH="a#b"');
    expect(m.get("HASH")).toBe("a#b");
  });

  test("treats empty string as empty value", () => {
    const m = parseDotenv("EMPTY=\nNEXT=1");
    expect(m.get("EMPTY")).toBe("");
    expect(m.get("NEXT")).toBe("1");
  });

  test("ignores lines without =", () => {
    const m = parseDotenv("not_a_var_line\nKEY=ok");
    expect(m.get("KEY")).toBe("ok");
    expect(m.has("not_a_var_line")).toBe(false);
  });

  test("ignores invalid key identifiers", () => {
    const m = parseDotenv("123BAD=x\nGOOD=1");
    expect(m.get("GOOD")).toBe("1");
    expect(m.has("123BAD")).toBe(false);
  });

  test("returns empty map for empty or comment-only content", () => {
    expect([...parseDotenv("").keys()].length).toBe(0);
    expect([...parseDotenv("# only\n\n# c").keys()].length).toBe(0);
  });
});
