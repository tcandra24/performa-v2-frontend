import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { PerformaProvider } from "@/context/PerformaContext";
import Providers from "@/context/providers";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "Performa — Fuboru Indonesia",
  description: "Sistem management Fuboru Indonesia.",
  openGraph: {
    title: "Performa — Sistem Management Fuboru Indonesia",
    description: "Sistem management Fuboru Indonesia.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Performa — Sistem Management Fuboru Indonesia",
    description: "Sistem management Fuboru Indonesia.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body suppressHydrationWarning className="bg-background text-on-surface antialiased">
        <Providers>
          <PerformaProvider>{children}</PerformaProvider>
        </Providers>
      </body>
    </html>
  );
}
