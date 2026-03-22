import { describe, expect, test } from "bun:test";
import {
  findEntropyCandidates,
  SECRET_PATTERNS,
  shannonEntropy,
} from "../src/secrets/patterns.js";

describe("shannonEntropy", () => {
  test("is zero for empty string", () => {
    expect(shannonEntropy("")).toBe(0);
  });

  test("is higher for mixed alphabet than repeated char", () => {
    expect(shannonEntropy("aaaaaaaa")).toBeLessThan(
      shannonEntropy("abcdefgh"),
    );
  });
});

describe("findEntropyCandidates", () => {
  test("finds long high-entropy base64-like chunk", () => {
    const long =
      "x=" +
      "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789+/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789+/==";
    const hits = findEntropyCandidates(long, 32, 4.0);
    expect(hits.length).toBeGreaterThanOrEqual(1);
  });

  test("returns empty for short tokens", () => {
    expect(findEntropyCandidates("short", 32, 4.2)).toHaveLength(0);
  });
});

describe("SECRET_PATTERNS", () => {
  test("each pattern has unique id", () => {
    const ids = SECRET_PATTERNS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("jwt pattern matches three-part token", () => {
    const jwt = SECRET_PATTERNS.find((p) => p.id === "jwt");
    expect(jwt).toBeDefined();
    const sample =
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhIjoiYiJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
    const re = new RegExp(jwt!.regex.source, jwt!.regex.flags);
    expect(re.test(sample)).toBe(true);
  });
});
