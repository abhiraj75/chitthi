// Demo mode only: gives each browser a private workspace id in an httpOnly cookie, and passes it to
// the app as the x-ws request header (app/scoped.ts). The header is always overwritten here, so a
// client can't pick another visitor's workspace by sending one.
import { NextResponse, type NextRequest } from "next/server";
import { DEMO, isWorkspaceId, TTL_MS } from "@/lib/workspace";

export function proxy(req: NextRequest) {
  if (!DEMO) return NextResponse.next();
  const cookie = req.cookies.get("ws")?.value;
  const id = isWorkspaceId(cookie) ? cookie : crypto.randomUUID();
  const headers = new Headers(req.headers);
  headers.set("x-ws", id);
  const res = NextResponse.next({ request: { headers } });
  res.cookies.set("ws", id, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: TTL_MS / 1000,
    secure: req.headers.get("x-forwarded-proto") === "https",
  });
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon|.*\\.(?:png|jpg|svg|ico|webp|woff2?)$).*)"],
};
