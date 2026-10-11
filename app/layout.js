import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://auditflow.mnbresearch.com";

export const metadata = {
  metadataBase: new URL(APP_URL),
  title: "GEO & AI Search Readiness Checker | AuditFlow",
  description:
    "Audit how ready your web content is to be extracted, synthesized, and cited by AI-powered search engines (ChatGPT, Perplexity, Google AI Overviews, Gemini).",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "GEO & AI Search Readiness Checker",
    description:
      "Audit how ready your content is to be extracted and cited by AI search engines.",
    url: APP_URL,
    siteName: "AuditFlow",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "GEO & AI Search Readiness Checker",
    description:
      "Score your content for answerability, entity clarity, and structural extraction.",
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
