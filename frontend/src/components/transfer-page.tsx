import { ArrowDownToLine, ArrowUpFromLine, Plus } from "lucide-react";
import Link from "next/link";
import { listFiles } from "@/action/fileHandler";
import { pageSizes } from "@/utils/pagination";
import { DataTable } from "./data-table";
import { PageHeading } from "./page-heading";
import { Button } from "./ui/button";
import { Card } from "./ui/card";

export type TransferParams = Promise<{ page?: string | string[]; limit?: string | string[] }>;

export async function TransferPage({ sent, searchParams }: { sent: boolean; searchParams: TransferParams }) {
  const params = await searchParams;
  const page = typeof params.page === "string" && /^\d+$/.test(params.page) ? Math.min(1_000_000, Math.max(1, Number(params.page))) : 1;
  const limit = pageSizes.find((size) => String(size) === params.limit) ?? 10;
  const result = await listFiles(sent ? "send" : "receive", page, limit);
  const path = sent ? "/upload" : "/receive";

  return <>
    <PageHeading icon={sent ? ArrowUpFromLine : ArrowDownToLine}
      title={sent ? "Sent files" : "Received files"}
      description={sent ? "View the files you’ve shared and when access expires." : "Download files shared with you using the sender’s password."}>
      {sent && <Button asChild><Link href="/upload/new"><Plus size={17} aria-hidden="true" /> New upload</Link></Button>}
    </PageHeading>
    {result.ok ? <DataTable data={result.data} sent={sent} /> :
      <Card className="request-error"><p role="alert">{result.error}</p><Button asChild variant="outline"><Link href={path}>Try again</Link></Button></Card>}
  </>;
}
