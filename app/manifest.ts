import type { MetadataRoute } from "next";

// share_target lets Android "Share -> Report Tracker" send a PDF straight in once the app is
// installed (§8.1). iOS Safari does not support it.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Report Tracker",
    short_name: "Reports",
    description: "Keep your lab reports in one place and see how each result changes over time.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0c3b4a",
    theme_color: "#0c3b4a",
    lang: "en-IN",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    share_target: {
      action: "/share-target",
      method: "POST",
      enctype: "multipart/form-data",
      params: { files: [{ name: "file", accept: ["application/pdf", ".pdf"] }] },
    },
  };
}
