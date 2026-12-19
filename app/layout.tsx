import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "HackFinder — AI Best-Fit Hackathon Matcher",
  description:
    "Find the top hackathons tailored to your skills, goals, and schedule, with AI-generated 24-hour build plans.",
  verification: {
    google: "K_Se7mc-QK2mBZsFq0BFvsyg_g2I2WC-0TjOC3FE65M",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}