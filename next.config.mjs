/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: true,
  // The healthcare page was removed (Dec 2026); send old links and search results to corporate art.
  async redirects() {
    return [{ source: "/healthcare-art", destination: "/for-designers/corporate-art/", permanent: true }];
  },
  images: {
    // Vercel's Image Optimization is not used: the free plan's 5,000 monthly
    // transformations ran out (Dec 2026) and further images then fail to load.
    // scripts/build-image-variants.mjs makes the resized WebP copies before
    // every dev/build run, and this loader points next/image at them.
    // The widths here must match WIDTHS in the script and the loader.
    loader: "custom",
    loaderFile: "./lib/image-loader.js",
    deviceSizes: [640, 1080, 1920],
    imageSizes: [128, 384],
  },
};
export default nextConfig;
