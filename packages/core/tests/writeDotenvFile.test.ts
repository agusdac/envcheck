import { describe, expect, test } from "bun:test";
import {
  formatDotenvValue,
  writeDotenvFileFromEntries,
} from "../src/writeDotenvFile.js";

describe("formatDotenvValue", () => {
  test("plain token unchanged", () => {
    expect(formatDotenvValue("abc")).toBe("abc");
  });
  test("empty string", () => {
    expect(formatDotenvValue("")).toBe("");
  });
  test("quotes when needed", () => {
    expect(formatDotenvValue("a b")).toBe('"a b"');
    expect(formatDotenvValue('x"y')).toBe(String.raw`"x\"y"`);
    expect(formatDotenvValue("a=b")).toBe('"a=b"');
  });
  test("newline escape", () => {
    expect(formatDotenvValue("a\nb")).toBe(String.raw`"a\nb"`);
  });
});

describe("writeDotenvFileFromEntries", () => {
  test("creates new file from entries", () => {
    const { body, result } = writeDotenvFileFromEntries(
      undefined,
      new Map([
        ["A", "1"],
        ["B", "two words"],
      ]),
    );
    expect(result.warnings).toEqual([]);
    expect(body).toContain("A=1");
    expect(body).toContain('B="two words"');
  });

  test("preserves comments and blank lines", () => {
    const src = "# header\n\nFOO=old\n";
    const { body } = writeDotenvFileFromEntries(
      src,
      new Map([["FOO", "new"], ["BAR", "x"]]),
    );
    expect(body).toContain("# header");
    expect(body).toContain("FOO=new");
    expect(body).toContain("BAR=x");
  });

  test("removes keys not in entries", () => {
    const src = "KEEP=1\nDROP=2\n";
    const { body } = writeDotenvFileFromEntries(
      src,
      new Map([["KEEP", "1"]]),
    );
    expect(body).toContain("KEEP=1");
    expect(body).not.toContain("DROP");
  });

  test("updates first duplicate only and warns", () => {
    const src = "DUP=a\nDUP=b\n";
    const { body, result } = writeDotenvFileFromEntries(
      src,
      new Map([["DUP", "c"]]),
    );
    const dupLines = body.split("\n").filter((l) => l.startsWith("DUP="));
    expect(dupLines).toEqual(["DUP=c"]);
    expect(result.warnings.some((w) => w.includes("duplicate"))).toBe(true);
  });

  test("preserves CRLF when input uses it", () => {
    const src = "# x\r\nFOO=1\r\n";
    const { body } = writeDotenvFileFromEntries(
      src,
      new Map([["FOO", "2"]]),
    );
    expect(body).toContain("\r\n");
  });

  test("updates assignments with spaces around equals", () => {
    const src = "FOO = old\nBAR=1\n";
    const { body } = writeDotenvFileFromEntries(
      src,
      new Map([
        ["FOO", "new"],
        ["BAR", "2"],
      ]),
    );
    expect(body).toContain("FOO=new");
    expect(body).toContain("BAR=2");
    expect(body).not.toContain("FOO = old");
  });
});
