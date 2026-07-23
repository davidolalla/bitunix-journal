import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Bitunix Journal",
  description: "Trading journal + seguimiento de comisiones de partner de Bitunix",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Bitunix Journal",
  },
};

export const viewport = {
  themeColor: "#0b0e14",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover" as const,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <div className="flex min-h-screen">
          <Nav />
          <main
            className="flex-1 px-4 md:px-8 py-6 pt-[calc(3.5rem+env(safe-area-inset-top))] pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pt-6 md:pb-6 max-w-6xl min-w-0"
          >
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
