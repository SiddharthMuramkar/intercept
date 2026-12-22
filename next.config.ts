import createMDX from "@next/mdx";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  reactStrictMode: true,
  serverExternalPackages: ["pg-boss", "pg"],
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

const withMDX = createMDX({});

export default withMDX(nextConfig);
