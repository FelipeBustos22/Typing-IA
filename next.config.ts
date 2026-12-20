import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // next/image solo optimiza imágenes de dominios permitidos explícitamente.
    // Los avatares de GitHub (Navbar y, más adelante, el ranking) vienen de aquí.
    remotePatterns: [
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
    ],
  },
};

export default nextConfig;
