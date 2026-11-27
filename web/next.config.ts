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
  devIndicators: { position: "top-right" },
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
