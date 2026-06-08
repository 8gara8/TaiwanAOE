import type { Metadata } from "next";
import { Baloo_2, Noto_Sans_TC, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const baloo = Baloo_2({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-baloo",
  display: "swap",
});

const noto = Noto_Sans_TC({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-noto",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "夜市帝國 Age of Night Markets",
  description:
    "A lightweight browser RTS — run a Taiwanese night market, build your stalls and an army of aunties and scooter gangsters, and crush the rival market's wholesale truck.",
  openGraph: {
    title: "夜市帝國 Age of Night Markets",
    description: "Build stalls, train aunties, win the night market war.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-Hant">
      <body className={`${baloo.variable} ${noto.variable} ${mono.variable}`}>
        {children}
      </body>
    </html>
  );
}
