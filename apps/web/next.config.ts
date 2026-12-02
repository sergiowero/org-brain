import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@org-brain/core"],
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node", "sharp"],
  devIndicators: false,
};

export default config;
