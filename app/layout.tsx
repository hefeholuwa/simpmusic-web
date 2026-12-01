import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SimpMusic Web",
  description:
    "Open-source YouTube Music web client with dynamic artwork theming and synced lyrics",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-zinc-950 text-zinc-50 antialiased selection:bg-sky-500/30">
        {children}
      </body>
    </html>
  );
}
