import type { Metadata } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import { PrototypeDisclaimer } from "@/components/clinical/PrototypeDisclaimer";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
  adjustFontFallback: true
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap"
});

export const metadata: Metadata = {
  title: "MedX | Guided Medication Safety Network",
  description:
    "A judge-ready prototype journey showing medication safety review, pharmacist intervention, private learning, and Sentinel protection."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className={`${geistSans.variable} ${jetbrainsMono.variable} font-sans antialiased`}>
        <PrototypeDisclaimer />
        {children}
      </body>
    </html>
  );
}
