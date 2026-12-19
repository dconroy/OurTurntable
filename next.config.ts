import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // cacheComponents (Partial Prerendering) is incompatible with nonce-based CSP.
  // Security wins; see docs/DECISIONS.md.
  cacheComponents: false,
  poweredByHeader: false,
  images: {
    loader: "custom",
    loaderFile: "./src/client/caa-image-loader.ts",
    remotePatterns: [
      { protocol: "https", hostname: "coverartarchive.org" },
      { protocol: "https", hostname: "**.archive.org" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=()",
          },
        ],
      },
      {
        source: "/join",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
};

export default nextConfig;
