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
  title: "Distill — AI Web Scraper & Summarizer",
  description:
    "Paste any webpage URL to extract its core content and generate a crisp TL;DR and key takeaways powered by Gemini 2.5 Flash.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-slate-900 selection:bg-[#4F46E5]/15 selection:text-[#4F46E5]">
        {children}
      </body>
    </html>
  );
}
