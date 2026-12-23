import type { Metadata } from "next";
import "./globals.css";
import "./waterguard.css";
import "./site-backdrop.css";
import { SiteBackdrop } from "@/components/site-backdrop";
import "./exhibit.css";
import { RobotProvider } from "@/components/robot-provider";

export const metadata: Metadata = {
  title: "Water Guard Station - мониторинг состояния воды",
  description: "Интерактивная платформа экологического мониторинга рек, предупреждений и работы RiverCleaner.",
  icons: {
    icon: "/water-guard-icon.png",
    shortcut: "/water-guard-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head><link rel="preload" href="/fonts/inter-variable.woff" as="font" type="font/woff" crossOrigin="anonymous" /></head>
      <body className="antialiased">
        <SiteBackdrop><RobotProvider>{children}</RobotProvider></SiteBackdrop>
      </body>
    </html>
  );
}
