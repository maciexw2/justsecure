import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasActiveSession } from "@/routes";

export default async function Home() {
  redirect(hasActiveSession(await auth()) ? "/upload" : "/login");
}
