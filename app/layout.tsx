import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SimpMusic Web",
  description:
    "Gospel and worship music player with dynamic artwork theming and synced lyrics",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "SimpMusic",
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className={`dark ${jakarta.variable} ${jetbrainsMono.variable}`}>
      <body suppressHydrationWarning className="bg-black text-white font-sans antialiased selection:bg-[#1DB954]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
