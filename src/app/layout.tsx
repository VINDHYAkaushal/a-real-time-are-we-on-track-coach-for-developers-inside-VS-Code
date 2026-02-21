import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";

import { AppNavbar } from "@/components/AppNavbar";
import { Providers } from "@/app/providers";

function toMetadataBase(input: string | undefined): URL {
  const raw = (input ?? "").trim();
  const fallback = "http://localhost:3000";
  if (!raw) return new URL(fallback);
  try {
    return new URL(raw);
  } catch {
    // Support scheme-less values like "sploink.ai" (common in env var UIs).
    try {
      return new URL(`https://${raw}`);
    } catch {
      return new URL(fallback);
    }
  }
}

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DevPulse / Sploink",
  description:
    "A verified builder card from GitHub behavioral telemetry. BuildScore, artifacts, and consistency — in one monochrome page.",
  metadataBase: toMetadataBase(process.env.NEXTAUTH_URL),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Providers>
          <Suspense fallback={null}>
            <AppNavbar />
          </Suspense>
          {children}
        </Providers>
      </body>
    </html>
  );
}
