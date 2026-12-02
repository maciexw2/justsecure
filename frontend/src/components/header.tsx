"use client";

import { ArrowDownToLine, ArrowUpFromLine, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFormStatus } from "react-dom";
import { logoutAccount } from "@/action/authHandler";
import { Brand } from "./brand";
import { ThemeToggle } from "./theme";
import { Button } from "./ui/button";

const links = [
  { href: "/upload", label: "Upload", icon: ArrowUpFromLine },
  { href: "/receive", label: "Receive", icon: ArrowDownToLine },
  { href: "/profile", label: "Profile", icon: UserRound },
];

function LogoutButton() {
  const { pending } = useFormStatus();
  return <Button variant="outline" size="sm" type="submit" isLoading={pending} aria-label="Sign out">
    {!pending && <LogOut size={15} />}<span className="logout-label">Sign out</span>
  </Button>;
}

export function Header() {
  const pathname = usePathname();
  return <header className="site-header">
    <div className="shell header-inner">
      <Brand href="/upload" />
      <nav className="main-nav" aria-label="Main navigation">
        {links.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return <Link key={href} href={href} aria-current={active ? "page" : undefined}>
            <Icon size={15} aria-hidden="true" />{label}
          </Link>;
        })}
      </nav>
      <div className="header-actions">
        <ThemeToggle />
        <form action={logoutAccount}><LogoutButton /></form>
      </div>
    </div>
  </header>;
}
