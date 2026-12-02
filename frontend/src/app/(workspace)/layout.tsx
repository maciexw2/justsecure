import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Header } from "@/components/header";
import { hasActiveSession } from "@/routes";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  if (!hasActiveSession(await auth())) redirect("/login");
  return <>
    <a className="skip-link" href="#workspace">Skip to content</a>
    <Header />
    <main id="workspace" className="shell workspace">{children}</main>
  </>;
}
