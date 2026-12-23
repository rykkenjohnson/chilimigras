/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static HTML export: the site is served from GitHub Pages, no server.
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
