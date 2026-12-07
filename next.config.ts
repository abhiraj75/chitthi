import type { NextConfig } from "next";

// Basic hardening for every response. Mailpit (the test inbox) stays on 127.0.0.1 and is read through
// the app's own /inbox page, so it's never exposed.
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config: NextConfig = {
  serverExternalPackages: ["nodemailer"],
  experimental: { serverActions: { bodySizeLimit: "8mb" } }, // CV uploads
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
};
export default config;
