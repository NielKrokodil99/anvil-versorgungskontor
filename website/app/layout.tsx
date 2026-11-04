import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Anvil · Versorgungskontor",
  description: "Dein privates Auftragsbuch und Discord-Testbot für Anvil Empires.",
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
      <body>{children}</body>
    </html>
  );
}
