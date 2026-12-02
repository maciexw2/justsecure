"use client";

import { Moon, Sun } from "lucide-react";
import { ThemeProvider, useTheme } from "next-themes";
import { Toaster } from "react-hot-toast";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "./ui/button";

export function Providers({ children }: { children: ReactNode }) {
  return <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
    {children}
    <Toaster toastOptions={{ className: "glass toast" }} />
  </ThemeProvider>;
}

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const light = mounted && resolvedTheme === "light";
  const label = light ? "Switch to dark mode" : "Switch to light mode";
  return <Button variant="outline" size="icon" disabled={!mounted} title={label} aria-label={label}
    onClick={() => setTheme(light ? "dark" : "light")}>
    {light ? <Moon size={16} /> : <Sun size={16} />}
  </Button>;
}
