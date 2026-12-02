import type { Metadata } from "next";
import { TransferPage, type TransferParams } from "@/components/transfer-page";

export const metadata: Metadata = { title: "Sent files" };

export default function Upload({ searchParams }: { searchParams: TransferParams }) {
  return <TransferPage sent searchParams={searchParams} />;
}
