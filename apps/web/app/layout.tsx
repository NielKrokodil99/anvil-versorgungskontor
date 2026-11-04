import type { Metadata } from "next";
import "./globals.css";
import release from "../lib/release.json";

export const metadata: Metadata = {
  title: "Pagans · Kontor der Heiden",
  description: "Das private Versorgungskontor der Pagans: Aufträge, Handwerk und Discord-Logistik für euren Clan und eure Verbündeten in Anvil Empires.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de">
      <head>
        <link rel="stylesheet" href={`/style.css?v=${release.buildId}`} />
        <link rel="modulepreload" href={`/app.js?v=${release.buildId}`} />
        <link rel="modulepreload" href={`/i18n.js?v=${release.buildId}`} />
        <link rel="modulepreload" href={`/update-notice.js?v=${release.buildId}`} />
      </head>
      <body>{children}</body>
    </html>
  );
}
