import { headers } from "next/headers";
import { DEMO, inWorkspace, isWorkspaceId } from "@/lib/workspace";

/**
 * Binds the visitor's workspace (set by proxy.ts) around a page, layout, route or server action, so
 * every database call inside reaches only that visitor's data. Does nothing outside demo mode.
 */
export function scoped<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  if (!DEMO) return fn;
  return async (...args: A): Promise<R> => {
    const id = (await headers()).get("x-ws");
    if (!isWorkspaceId(id)) throw new Error("No workspace for this request");
    return inWorkspace(id, () => fn(...args));
  };
}
