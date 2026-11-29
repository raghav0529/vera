import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// CSP "without nonces" (see node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md):
// inline scripts are needed for Next's bootstrap data, so script-src keeps 'unsafe-inline'.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Local low-memory builds: type-check separately with `npm run typecheck`, then build with
  // VERA_SKIP_TYPECHECK=1 (per Next's memory-usage guide). CI/Vercel builds still type-check.
  typescript: { ignoreBuildErrors: process.env.VERA_SKIP_TYPECHECK === "1" },
  // No floating dev-tools button: it reads as a strange app menu when testing on a phone. Build and runtime
  // errors still open the full-screen error overlay.
  devIndicators: false,
  // Dev only: let a phone on the same Wi-Fi load the dev server's scripts and hot reload over the LAN IP
  // (Next blocks dev assets for any hostname other than localhost by default). No effect in production.
  allowedDevOrigins: ["192.168.*.*"],
  partialPrefetching: true,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
