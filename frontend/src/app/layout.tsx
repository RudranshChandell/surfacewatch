import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SurfaceWatch — External Attack Surface & Supply Chain Intelligence",
  description:
    "Authorised External Attack Surface Management (EASM) and third-party supply chain intelligence platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-obsidian text-slate-100 antialiased selection:bg-cyan-500/30 selection:text-cyan-100">
        {children}
      </body>
    </html>
  );
}
