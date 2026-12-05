import type { MetadataRoute } from "next";

// Tells phones how to install Daybook as an app on the home screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Daybook",
    short_name: "Daybook",
    description: "Track daily trading profit and loss",
    start_url: "/",
    display: "standalone", // opens full-screen, without the browser address bar
    background_color: "#03060d",
    theme_color: "#03060d",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
