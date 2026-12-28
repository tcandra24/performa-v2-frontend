import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { PerformaProvider } from "@/context/PerformaContext";
import Providers from "@/context/providers";
import { ThemeProvider } from "@/context/ThemeContext";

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

const THEME_INIT_SCRIPT = `(function(){try{var k='performa_theme_v1';var m=localStorage.getItem(k);var d=m==='dark'||(m==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}else{document.documentElement.style.colorScheme='light';}}catch(e){}})();`;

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
    <html lang="id" suppressHydrationWarning className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body suppressHydrationWarning className="bg-background text-on-surface antialiased">
        <Providers>
          <ThemeProvider>
            <PerformaProvider>{children}</PerformaProvider>
          </ThemeProvider>
        </Providers>
      </body>
    </html>
  );
}
