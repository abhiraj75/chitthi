// Demo mode (DEMO=1, the hosted demo): every visitor gets a private workspace, its own SQLite file,
// keyed by a random id in an httpOnly cookie (proxy.ts). No login: the cookie is the key, and a
// workspace is deleted 24 h after its last change. Without DEMO, there is one local database as before.
import { AsyncLocalStorage } from "node:async_hooks";
import { readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { cache } from "react";

export const DEMO = process.env.DEMO === "1";
export const DIR = process.env.DEMO_DIR ?? "/tmp/chitthi";
export const TTL_MS = 24 * 3600_000;

// Only ids we minted can name a file: a strict UUID v4, so no path tricks.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const isWorkspaceId = (s: unknown): s is string => typeof s === "string" && UUID.test(s);
export const fileOf = (id: string) => {
  if (!isWorkspaceId(id)) throw new Error("Invalid workspace id");
  return path.join(DIR, `${id}.db`);
};

/** The demo's test address for a workspace: a .test domain, which can never deliver anywhere real. */
export const demoInbox = (id: string) => `demo+${id.slice(0, 8)}@chitthi.test`;

// One store per process, even if the bundler loads this module more than once.
const g = globalThis as unknown as { chitthiWs?: AsyncLocalStorage<string> };
const als = (g.chitthiWs ??= new AsyncLocalStorage<string>());

// React renders nested server components outside the page's AsyncLocalStorage scope, but inside one
// request's cache() scope, so a page also records its workspace there. Outside a render, cache()
// doesn't memoise: each call gets a fresh, empty holder, and nothing can carry over between requests.
const perRender = cache(() => ({ id: undefined as string | undefined }));

/** The workspace bound to the current request or background job, if any. */
export const currentWorkspace = () => als.getStore() ?? perRender().id;
export function inWorkspace<T>(id: string, fn: () => T): T {
  if (!isWorkspaceId(id)) throw new Error("Invalid workspace id");
  perRender().id = id;
  return als.run(id, fn);
}

const ids = () => {
  try { return readdirSync(/* turbopackIgnore: true */ DIR).map((f) => f.replace(/\.db$/, "")).filter(isWorkspaceId); } catch { return []; }
};

/** Runs fn once per workspace (demo) or once (local), for the background sender and job resume. */
export async function eachWorkspace(fn: () => Promise<void>) {
  if (!DEMO) return fn();
  for (const id of ids()) await inWorkspace(id, fn);
}

/** Deletes workspaces untouched for 24 h. `close` releases a cached connection first. */
export function sweep(close: (id: string) => void, now = Date.now()) {
  for (const id of ids()) {
    const f = fileOf(id);
    if (now - statSync(f).mtimeMs < TTL_MS) continue;
    close(id);
    rmSync(f, { force: true });
  }
}
