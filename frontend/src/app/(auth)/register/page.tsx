import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";

export const metadata: Metadata = { title: "Create an account" };

export default function Register() {
  return <AuthCard registration />;
}
