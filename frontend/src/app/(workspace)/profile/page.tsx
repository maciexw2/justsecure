import { UserRound } from "lucide-react";
import type { Metadata } from "next";
import { PageHeading } from "@/components/page-heading";
import { ProfileForms } from "@/components/profile-forms";
import { Card } from "@/components/ui/card";
import { useCurrentUserServer } from "@/hooks/useCurrentUserServer";
import { withActionHandler } from "@/utils/actionUtils";

export const metadata: Metadata = { title: "Profile" };

export default async function Profile() {
  const result = await withActionHandler(useCurrentUserServer);
  return <>
    <PageHeading icon={UserRound} title="Profile" description="Manage your display name and account password." />
    {result.ok ? <ProfileForms user={result.data} /> :
      <Card className="request-error"><p role="alert">{result.error}</p></Card>}
  </>;
}
