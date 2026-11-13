import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { cookies } from "next/headers";
import { RegisterServiceWorker } from "@/components/register-sw";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const body = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Report Tracker", template: "%s · Report Tracker" },
  description: "Keep your lab reports in one place and see how each result changes over time.",
  applicationName: "Report Tracker",
  appleWebApp: { capable: true, title: "Report Tracker", statusBarStyle: "default" },
  robots: { index: false, follow: false }, // private health app: never indexed
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0c3b4a" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const large = (await cookies()).get("text")?.value === "large";
  return (
    <html lang="en-IN" data-text={large ? "large" : undefined} className={`${display.variable} ${body.variable}`}>
      <body>
        {children}
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
