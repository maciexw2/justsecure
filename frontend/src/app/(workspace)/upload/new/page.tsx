import { ArrowLeft, ArrowUpFromLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { UploadForm } from "@/components/upload-form";

export const metadata: Metadata = { title: "New upload" };

export default function NewUpload() {
  return <>
    <Link href="/upload" className="back-link"><ArrowLeft size={15} /> Sent files</Link>
    <PageHeading icon={ArrowUpFromLine} title="Share a file" description="Choose a recipient, then set the password and expiration date." />
    <UploadForm />
  </>;
}
