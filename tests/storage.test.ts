import { afterEach, describe, expect, it } from "vitest";
import type { DataFilePayload, StoreReadResult } from "../src/domain/types.ts";
import { parseDataFilePayload } from "../src/domain/validation.ts";

interface HttpResponseLike {
  writeHead(status: number, headers: Record<string, string>): void;
  end(body?: string): void;
}

interface HttpServer {
  listen(port: number, host: string, cb: () => void): void;
  address(): { port: number } | string | null;
  close(cb: (err?: Error) => void): void;
}

type StorageApi = {
  readStore(dataDir?: string): Promise<StoreReadResult>;
  writeStore(payload: unknown, dataDir?: string): Promise<StoreReadResult>;
  resetToDemo(dataDir?: string): Promise<StoreReadResult>;
  createDataApiMiddleware(
    dataDir?: string
  ): (
    req: unknown,
    res: HttpResponseLike,
    next?: (err?: unknown) => void
  ) => Promise<unknown>;
};

type ServerModuleApi = {
  createAppServer(options?: { distDir?: string; dataDir?: string }): HttpServer;
};

declare const process: {
  cwd(): string;
  getBuiltinModule(id: "node:fs/promises"): {
    mkdtemp(prefix: string): Promise<string>;
    readFile(filePath: string, encoding: "utf8"): Promise<string>;
    writeFile(filePath: string, data: string, encoding: "utf8"): Promise<void>;
    mkdir(dirPath: string, options: { recursive?: boolean }): Promise<void>;
    readdir(dirPath: string): Promise<string[]>;
    rm(
      targetPath: string,
      options: { recursive?: boolean; force?: boolean }
    ): Promise<void>;
  };
  getBuiltinModule(id: "node:http"): {
    createServer(
      handler: (req: unknown, res: HttpResponseLike) => void | Promise<void>
    ): HttpServer;
    request(
      options: { host: string; port: number; path: string; method?: string },
      cb: (res: {
        statusCode?: number;
        on(event: "data", handler: (chunk: unknown) => void): void;
        on(event: "end", handler: () => void): void;
      }) => void
    ): { end(): void };
  };
  getBuiltinModule(id: "node:os"): {
    tmpdir(): string;
  };
  getBuiltinModule(id: "node:path"): {
    join(...parts: string[]): string;
    resolve(...parts: string[]): string;
  };
};

const fs = process.getBuiltinModule("node:fs/promises");
const http = process.getBuiltinModule("node:http");
const os = process.getBuiltinModule("node:os");
const path = process.getBuiltinModule("node:path");

async function loadStorageApi(): Promise<StorageApi> {
  const url = new URL("../server/storage.mjs", import.meta.url).href;
  const mod = await import(/* @vite-ignore */ url);
  if (
    typeof mod?.readStore !== "function" ||
    typeof mod?.writeStore !== "function" ||
    typeof mod?.resetToDemo !== "function" ||
    typeof mod?.createDataApiMiddleware !== "function"
  ) {
    throw new Error("Unexpected exports from server/storage.mjs");
  }
  return mod;
}

async function loadServerApi(): Promise<ServerModuleApi> {
  const url = new URL("../server/index.mjs", import.meta.url).href;
  const mod = await import(/* @vite-ignore */ url);
  if (typeof mod?.createAppServer !== "function") {
    throw new Error("Unexpected exports from server/index.mjs");
  }
  return mod;
}

function parseStoreResponse(raw: unknown): {
  mode: string;
  payload: DataFilePayload;
} {
  if (typeof raw !== "object" || raw === null || !("mode" in raw) || !("payload" in raw)) {
    throw new Error("Expected StoreReadResult response shape");
  }
  const modeVal = raw.mode;
  if (typeof modeVal !== "string") {
    throw new Error("Expected string mode");
  }
  return {
    mode: modeVal,
    payload: parseDataFilePayload(raw.payload),
  };
}

const DEMO_SOURCE_PATH = path.resolve(process.cwd(), "data/demo.json");

const tempDirs: string[] = [];
const activeServers: HttpServer[] = [];

async function makeTempDir(prefix = "career-crm-test-"): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

async function seedDemoDir(): Promise<string> {
  const dir = await makeTempDir();
  const demoContent = await fs.readFile(DEMO_SOURCE_PATH, "utf8");
  await fs.writeFile(path.join(dir, "demo.json"), demoContent, "utf8");
  return dir;
}

async function startServer(server: HttpServer): Promise<string> {
  activeServers.push(server);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === "string") {
    throw new Error("Unexpected server address");
  }
  return `http://127.0.0.1:${addr.port}`;
}

afterEach(async () => {
  await Promise.all(
    activeServers.splice(0).map(
      (server) =>
        new Promise<void>((resolve, reject) => {
          server.close((err) => (err ? reject(err) : resolve()));
        })
    )
  );
  await Promise.all(
    tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true }))
  );
});

describe("server/storage", () => {
  it("falls back to demo.json when local.json is missing and reads local.json when present", async () => {
    const { readStore, writeStore } = await loadStorageApi();
    const dir = await seedDemoDir();
    const initial = await readStore(dir);

    expect(initial.mode).toBe("demo");
    expect(initial.payload.records).toHaveLength(14);

    const updatedPayload: DataFilePayload = {
      version: 1,
      config: { ...initial.payload.config, snapshotLabel: "本地工作区" },
      records: initial.payload.records.slice(0, 2),
    };
    const demoBefore = await fs.readFile(path.join(dir, "demo.json"), "utf8");

    const written = await writeStore(updatedPayload, dir);
    expect(written.mode).toBe("local");
    expect(written.payload.records).toHaveLength(2);

    const readBack = await readStore(dir);
    expect(readBack.mode).toBe("local");
    expect(readBack.payload.config.snapshotLabel).toBe("本地工作区");
    expect(readBack.payload.records).toHaveLength(2);

    const demoAfter = await fs.readFile(path.join(dir, "demo.json"), "utf8");
    expect(demoAfter).toBe(demoBefore);
  });

  it("creates missing nested dataDir on writeStore and leaves no temp files behind", async () => {
    const { writeStore } = await loadStorageApi();
    const parent = await makeTempDir();
    const nestedDir = path.join(parent, "nested", "store");

    await writeStore(
      {
        version: 1,
        config: {
          appTitle: "求职管理",
          profileTagline: "test",
          snapshotLabel: "test",
        },
        records: [],
      },
      nestedDir
    );

    const files = await fs.readdir(nestedDir);
    expect(files).toEqual(["local.json"]);
  });

  it("rejects invalid payloads in writeStore and fails loudly on corrupt local.json", async () => {
    const { readStore, writeStore } = await loadStorageApi();
    const dir = await seedDemoDir();

    await expect(writeStore({ config: {} }, dir)).rejects.toThrow();
    await expect(writeStore({ records: [], config: null }, dir)).rejects.toThrow();

    await fs.writeFile(path.join(dir, "local.json"), "{ broken json", "utf8");
    await expect(readStore(dir)).rejects.toThrow();
  });

  it("resets local.json idempotently back to demo mode", async () => {
    const { readStore, resetToDemo, writeStore } = await loadStorageApi();
    const dir = await seedDemoDir();

    const firstReset = await resetToDemo(dir);
    expect(firstReset.mode).toBe("demo");
    expect(firstReset.payload.records).toHaveLength(14);

    await writeStore(
      {
        version: 1,
        config: firstReset.payload.config,
        records: [],
      },
      dir
    );
    expect((await readStore(dir)).mode).toBe("local");

    const secondReset = await resetToDemo(dir);
    expect(secondReset.mode).toBe("demo");
    expect(secondReset.payload.records).toHaveLength(14);

    const thirdReset = await resetToDemo(dir);
    expect(thirdReset.mode).toBe("demo");
  });

  it("serves GET, PUT, POST /reset, 400 validation errors, 413 cap, and passes through other routes", async () => {
    const { createDataApiMiddleware } = await loadStorageApi();
    const dir = await seedDemoDir();
    const middleware = createDataApiMiddleware(dir);

    let passThroughCount = 0;
    const server = http.createServer(async (req, res) => {
      await middleware(req, res, () => {
        passThroughCount += 1;
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end("passed-through");
      });
    });

    const baseUrl = await startServer(server);

    const getRes = await fetch(`${baseUrl}/api/data`);
    expect(getRes.status).toBe(200);
    const getBody = parseStoreResponse(await getRes.json());
    expect(getBody.mode).toBe("demo");
    expect(getBody.payload.records).toHaveLength(14);

    const badJsonRes = await fetch(`${baseUrl}/api/data`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: "{bad",
    });
    expect(badJsonRes.status).toBe(400);

    const badSchemaRes = await fetch(`${baseUrl}/api/data`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ config: {} }),
    });
    expect(badSchemaRes.status).toBe(400);

    const hugeBody = "x".repeat(5 * 1024 * 1024 + 64);
    const tooLargeRes = await fetch(`${baseUrl}/api/data`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: hugeBody,
    });
    expect(tooLargeRes.status).toBe(413);

    const putRes = await fetch(`${baseUrl}/api/data`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        version: 1,
        config: getBody.payload.config,
        records: getBody.payload.records.slice(0, 1),
      }),
    });
    expect(putRes.status).toBe(200);
    const putBody = parseStoreResponse(await putRes.json());
    expect(putBody.mode).toBe("local");
    expect(putBody.payload.records).toHaveLength(1);

    const resetRes = await fetch(`${baseUrl}/api/data/reset`, {
      method: "POST",
    });
    expect(resetRes.status).toBe(200);
    const resetBody = parseStoreResponse(await resetRes.json());
    expect(resetBody.mode).toBe("demo");
    expect(resetBody.payload.records).toHaveLength(14);

    const otherRes = await fetch(`${baseUrl}/other-route`);
    expect(otherRes.status).toBe(200);
    expect(await otherRes.text()).toBe("passed-through");
    expect(passThroughCount).toBe(1);
  });
});

describe("server/index", () => {
  it("serves static assets, SPA routes, API endpoints, and blocks path traversal", async () => {
    const { createAppServer } = await loadServerApi();
    const dataDir = await seedDemoDir();
    const rootDir = await makeTempDir("career-crm-dist-");
    const distDir = path.join(rootDir, "dist");
    await fs.mkdir(path.join(distDir, "assets"), { recursive: true });
    await fs.writeFile(path.join(rootDir, "secret.txt"), "do-not-leak", "utf8");
    await fs.writeFile(
      path.join(distDir, "index.html"),
      "<!doctype html><html><body>CRM</body></html>",
      "utf8"
    );
    await fs.writeFile(
      path.join(distDir, "assets", "app.js"),
      "console.log('ok');",
      "utf8"
    );

    const baseUrl = await startServer(createAppServer({ distDir, dataDir }));

    const homeRes = await fetch(`${baseUrl}/`);
    expect(homeRes.status).toBe(200);
    expect(homeRes.headers.get("content-type")).toContain("text/html");
    expect(await homeRes.text()).toContain("CRM");

    const assetRes = await fetch(`${baseUrl}/assets/app.js`);
    expect(assetRes.status).toBe(200);
    expect(assetRes.headers.get("content-type")).toContain("javascript");

    const spaRes = await fetch(`${baseUrl}/kanban`);
    expect(spaRes.status).toBe(200);
    expect(await spaRes.text()).toContain("CRM");

    const missingAssetRes = await fetch(`${baseUrl}/assets/missing.js`);
    expect(missingAssetRes.status).toBe(404);

    const serverPort = Number(new URL(baseUrl).port);
    const traversalResult = await new Promise<{ status: number; body: string }>(
      (resolve) => {
        const req = http.request(
          {
            host: "127.0.0.1",
            port: serverPort,
            path: "/%2e%2e/secret.txt",
            method: "GET",
          },
          (res) => {
            let body = "";
            res.on("data", (chunk) => {
              body += String(chunk);
            });
            res.on("end", () => {
              resolve({ status: res.statusCode ?? 0, body });
            });
          }
        );
        req.end();
      }
    );
    expect(traversalResult.status).toBe(403);
    expect(traversalResult.body).not.toContain("do-not-leak");

    const apiRes = await fetch(`${baseUrl}/api/data`);
    expect(apiRes.status).toBe(200);
  });
});
