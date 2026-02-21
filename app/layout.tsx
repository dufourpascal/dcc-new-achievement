import type { Metadata } from "next";
import Link from "next/link";
import { Orbitron, Rajdhani, Space_Mono } from "next/font/google";

import "./globals.css";

const orbitron = Orbitron({
  variable: "--font-display",
  subsets: ["latin"],
});

const rajdhani = Rajdhani({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const spaceMono = Space_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "New Achievement Generator",
  description: "Local achievement-card creator with codex-backed generation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${orbitron.variable} ${rajdhani.variable} ${spaceMono.variable}`}>
        <header className="topbar">
          <div className="container row between wrap">
            <Link href="/achievements" className="brand">
              New Achievement Generator
            </Link>
            <nav className="row">
              <Link href="/achievements" className="navlink">
                Achievements
              </Link>
              <Link href="/achievements/new" className="navlink">
                Create
              </Link>
            </nav>
          </div>
        </header>
        <main className="container main-content">{children}</main>
      </body>
    </html>
  );
}
