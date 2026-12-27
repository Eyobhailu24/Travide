export function GET() {
  return Response.json({ id: "/ride", name: "Travide", short_name: "Travide", start_url: "/ride", scope: "/ride",
    display: "standalone", background_color: "#f6f7f3", theme_color: "#20543d",
    icons: [{ src: "/ride/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/ride/icon-512.png", sizes: "512x512", type: "image/png" }] },
  { headers: { "Content-Type": "application/manifest+json" } });
}
