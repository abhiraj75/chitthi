import type { Metadata } from "next";
import { Mukta, Yatra_One } from "next/font/google";
import "./globals.css";

const yatra = Yatra_One({ subsets: ["latin", "devanagari"], weight: "400", variable: "--font-yatra" });
const mukta = Mukta({ subsets: ["latin", "devanagari"], weight: ["400", "500", "600", "700", "800"], variable: "--font-mukta" });

export const metadata: Metadata = {
  title: { default: "Chitthi: warm cold emails to Indian startup founders", template: "%s | Chitthi" },
  description: "Find founders of Indian startups you have real common ground with, and send them true, personal emails.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${yatra.variable} ${mukta.variable}`}>
      <body>{children}</body>
    </html>
  );
}
