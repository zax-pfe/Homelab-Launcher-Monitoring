import type { Metadata, Viewport } from "next";
import "./globals.scss";

export const metadata: Metadata = {
  title: "Homelab XP",
  description: "Windows XP desktop launcher for homelab services",
  applicationName: "Homelab XP",
  appleWebApp: { capable: true, title: "Homelab XP" },
};

export const viewport: Viewport = {
  themeColor: "#245edc",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
