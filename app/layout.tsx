import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import "./terminal.css";

export const metadata: Metadata = {
  title: "Daybook",
  description: "Track daily trading profit and loss",
  // Makes iPhones open the home-screen icon full-screen, like an app.
  appleWebApp: { capable: true, title: "Daybook", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#03060d",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
