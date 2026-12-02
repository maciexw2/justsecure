import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";

export const metadata: Metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ created?: string; expired?: string }> }) {
  const { created, expired } = await searchParams;
  const notice = expired ? "Your session has expired. Sign in again." : created ? "Your account is ready. Sign in to continue." : undefined;
  return <AuthCard notice={notice} />;
}
