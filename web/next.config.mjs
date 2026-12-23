// BASE_PATH serves the site from a subfolder, e.g. BASE_PATH=/dev for chilimigras.com/dev/.
const basePath = process.env.BASE_PATH || "";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static HTML export: the site is served from GitHub Pages, no server.
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
