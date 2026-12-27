import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["sql.js"],
  outputFileTracingIncludes: {
    "/api/analyze": [
      "./node_modules/sql.js/dist/sql-wasm.wasm",
      "./data/ep_patents_sample.json",
    ],
    "/api/stats": ["./data/ep_patents_sample.json"],
  },
};

export default nextConfig;
