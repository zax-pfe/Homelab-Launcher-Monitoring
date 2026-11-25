import type { MetadataRoute } from "next";

// Web app manifest: makes the desktop installable as a PWA.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Homelab XP",
    short_name: "Homelab XP",
    description: "Windows XP desktop launcher for homelab services",
    start_url: "/",
    display: "standalone",
    background_color: "#3a6ea5",
    theme_color: "#245edc",
    icons: [{ src: "/icons/app-icon.png", sizes: "512x512", type: "image/png", purpose: "any" }],
  };
}
