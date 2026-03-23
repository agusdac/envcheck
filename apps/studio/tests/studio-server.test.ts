import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { createEvent } from "h3";
import { loadConfig } from "@agusdac/envcheck-core";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import path from "node:path";
import configHandler from "../server/api/config.get";
import metaHandler from "../server/api/meta.get";
import {
  assertWritablePath,
  relativeToProject,
  requireStudioAuth,
  resolveUnderProjectRoot,
} from "../server/utils/studioServer";

const fixtureRoot = path.resolve(import.meta.dir, "../../../fixtures/sample-app");

function makeEvent(opts: {
  method?: string;
  url?: string;
  authorization?: string;
}) {
  const socket = new Socket({ readable: true, writable: true });
  const req = new IncomingMessage(socket);
  req.method = opts.method ?? "GET";
  req.url = opts.url ?? "/api/config";
  req.headers = opts.authorization
    ? { authorization: opts.authorization }
    : {};
  const res = new ServerResponse(req);
  return createEvent(req, res);
}

describe("studioServer path helpers", () => {
  const pr = path.resolve("/tmp/envcheck-studio-test-root");

  it("resolveUnderProjectRoot rejects escape", () => {
    expect(() => resolveUnderProjectRoot(pr, "../outside")).toThrow();
  });

  it("relativeToProject round-trips under root", () => {
    const sub = path.join(pr, "apps", "a", ".env");
    const rel = relativeToProject(pr, sub);
    expect(resolveUnderProjectRoot(pr, rel)).toBe(path.normalize(sub));
  });
});

describe("assertWritablePath", () => {
  it("rejects paths outside allowed env files", async () => {
    const config = await loadConfig(fixtureRoot);
    expect(() =>
      assertWritablePath(fixtureRoot, config, "README.md"),
    ).toThrow();
  });
});

describe("requireStudioAuth", () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const k of ["ENV_CHECK_STUDIO_TOKEN"] as const) {
      saved[k] = process.env[k];
    }
  });

  afterEach(() => {
    for (const k of ["ENV_CHECK_STUDIO_TOKEN"] as const) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  it("503 when token env not set", () => {
    delete process.env.ENV_CHECK_STUDIO_TOKEN;
    const event = makeEvent({ authorization: "Bearer x" });
    expect(() => requireStudioAuth(event)).toThrow(
      expect.objectContaining({ statusCode: 503 }),
    );
  });

  it("401 when bearer does not match", () => {
    process.env.ENV_CHECK_STUDIO_TOKEN = "secret";
    const event = makeEvent({ authorization: "Bearer wrong" });
    expect(() => requireStudioAuth(event)).toThrow(
      expect.objectContaining({ statusCode: 401 }),
    );
  });

  it("accepts matching bearer", () => {
    process.env.ENV_CHECK_STUDIO_TOKEN = "ok-token";
    const event = makeEvent({ authorization: "Bearer ok-token" });
    expect(() => requireStudioAuth(event)).not.toThrow();
  });
});

describe("api/meta", () => {
  it("returns issue order and fix hints", async () => {
    const event = makeEvent({ url: "/api/meta" });
    const body = await metaHandler(event);
    expect(Array.isArray(body.issueOrder)).toBe(true);
    expect(typeof body.fixHints).toBe("object");
  });
});

describe("api/config", () => {
  const savedRoot = process.env.ENV_CHECK_STUDIO_ROOT;
  const savedToken = process.env.ENV_CHECK_STUDIO_TOKEN;

  beforeEach(() => {
    process.env.ENV_CHECK_STUDIO_ROOT = fixtureRoot;
    process.env.ENV_CHECK_STUDIO_TOKEN = "fixture-test-token";
  });

  afterEach(() => {
    if (savedRoot === undefined) delete process.env.ENV_CHECK_STUDIO_ROOT;
    else process.env.ENV_CHECK_STUDIO_ROOT = savedRoot;
    if (savedToken === undefined) delete process.env.ENV_CHECK_STUDIO_TOKEN;
    else process.env.ENV_CHECK_STUDIO_TOKEN = savedToken;
  });

  it("returns project layout including examples array", async () => {
    const event = makeEvent({
      authorization: "Bearer fixture-test-token",
    });
    const body = await configHandler(event);
    expect(body.projectRoot).toBe(fixtureRoot);
    expect(Array.isArray(body.examples)).toBe(true);
    expect(body.examples!.length).toBeGreaterThanOrEqual(1);
    expect(body.examples![0]).toHaveProperty("relativePath");
    expect(body.examples![0]).toHaveProperty("exists");
    expect(body.examples![0]).toHaveProperty("rootSub");
  });

  it("401 without auth", async () => {
    const event = makeEvent({});
    await expect(configHandler(event)).rejects.toMatchObject({
      statusCode: 401,
    });
  });
});
