import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "@/components/artwork/artwork.css";
import "@/components/artwork/workbench.css";
import "@/components/artwork/downloads.css";
import "@/components/ai/models.css";
import { StudioHeader } from "@/components/nav-links";
import { WritingProvider } from "@/components/ai/context";

export const metadata: Metadata = {
  title: "MerQato Editorial Studio",
  description: "Internal editorial publishing studio for MerQato Digital.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <WritingProvider>
          <div className="min-h-screen flex flex-col">
            <StudioHeader />
            <main className="flex-1">{children}</main>
          </div>
        </WritingProvider>
      </body>
    </html>
  );
}
