import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: ["nodemailer"],
  experimental: { serverActions: { bodySizeLimit: "8mb" } }, // CV uploads
  skipTrailingSlashRedirect: true, // Mailpit lives at /mailpit/ and redirects there; Next would strip the slash and loop
  // Mailpit (test inbox) runs beside the app in the Docker image; this serves its web UI on the same port.
  async rewrites() {
    const mp = process.env.MAILPIT_URL ?? "http://127.0.0.1:8025";
    return [{ source: "/mailpit", destination: `${mp}/mailpit/` }, { source: "/mailpit/:path+", destination: `${mp}/mailpit/:path+` }];
  },
};
export default config;
