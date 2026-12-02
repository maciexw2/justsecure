import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "react-day-picker/style.css";
import "./globals.css";
import { Providers } from "@/components/theme";

export const metadata: Metadata = {
  title: { default: "JustSecure", template: "%s | JustSecure" },
  description: "Send encrypted files to a registered recipient with a password and an expiration date.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body className="app-shell">
    <Providers>
      {children}
      <footer className="shell site-footer">
        <span className="site-credit">JustServices™</span>
        <Button asChild size="sm" variant="outline">
          <a href="https://discord.gg/MMbjtFnTEr" target="_blank" rel="noopener noreferrer"
            aria-label="Support on Discord (opens in a new tab)">
            <MessageCircle size={15} aria-hidden="true" /> Support
          </a>
        </Button>
      </footer>
    </Providers>
  </body></html>;
}
