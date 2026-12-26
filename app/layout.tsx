import type { Metadata } from "next";
import { Host_Grotesk, Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { ClickMark } from "@/components/ClickMark";
import { Haptics } from "@/components/Haptics";
import { PageChange } from "@/components/PageChange";
import { Nav } from "@/components/landing/Nav";
import { paletteVars } from "@/lib/palette";
import "./globals.css";

const display = Space_Grotesk({ variable: "--font-display", subsets: ["latin"], weight: ["500", "600", "700"] });
const sans = Inter({ variable: "--font-sans", subsets: ["latin"] });
const brand = Host_Grotesk({ variable: "--font-brand", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "TwoPeek · sealed batches across two leaders",
  description:
    "A sealed batch auction on Solana. Each batch's commit window spans two leader turns, so no single leader sees the whole batch.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" style={paletteVars} className={`${display.variable} ${sans.variable} ${brand.variable} ${mono.variable} antialiased`}>
      <body>
        {children}
        <PageChange />
        <ClickMark />
        <Haptics />
        <div data-look="light" className="font-sans">
          <Nav />
        </div>
      </body>
    </html>
  );
}
