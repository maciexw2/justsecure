import type { Metadata } from "next";
import { TransferPage, type TransferParams } from "@/components/transfer-page";

export const metadata: Metadata = { title: "Received files" };

export default function Receive({ searchParams }: { searchParams: TransferParams }) {
  return <TransferPage sent={false} searchParams={searchParams} />;
}
