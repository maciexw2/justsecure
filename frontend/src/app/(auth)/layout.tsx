import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <>
    <header className="site-header">
      <div className="shell header-inner auth-header"><Brand /><ThemeToggle /></div>
    </header>
    <main className="auth-main shell">{children}</main>
  </>;
}
