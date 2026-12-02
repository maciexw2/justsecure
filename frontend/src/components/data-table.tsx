"use client";

import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, FileText, Inbox, Send } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useTransition } from "react";
import type { FilePage, Transfer } from "@/types/api";
import { formatDate, formatSize } from "@/utils/format";
import { pageSizes } from "@/utils/pagination";
import { DownloadDialog } from "./download-dialog";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Table } from "./ui/table";

function transferColumns(sent: boolean): ColumnDef<Transfer>[] {
  const columns: ColumnDef<Transfer>[] = [
    {
      accessorKey: "file_name", header: "File",
      cell: ({ row }) => <div className="file-cell">
        <span className="file-icon"><FileText size={17} aria-hidden="true" /></span>
        <div><strong title={row.original.file_name}>{row.original.file_name}</strong><small>{formatSize(row.original.file_size)}</small></div>
      </div>,
    },
    { accessorKey: "peer_email", header: sent ? "Recipient" : "Sender" },
    { accessorKey: "created_at", header: sent ? "Sent on" : "Received on", cell: ({ row }) => formatDate(row.original.created_at) },
    { accessorKey: "expiration_date", header: "Expires on", cell: ({ row }) => formatDate(row.original.expiration_date) },
  ];
  if (!sent) columns.push({ id: "action", header: "Action", cell: ({ row }) => <DownloadDialog file={row.original} /> });
  return columns;
}

export function DataTable({ data, sent }: { data: FilePage; sent: boolean }) {
  const path = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const columns = useMemo(() => transferColumns(sent), [sent]);
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  const table = useReactTable({
    data: data.items,
    columns,
    getRowId: (row) => row.shared_id,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    pageCount: pages,
  });
  const count = data.total === 1 ? "1 file" : `${data.total} files`;
  const Icon = sent ? Send : Inbox;

  function navigate(page: number, limit: number) {
    startTransition(() => router.push(`${path}?page=${page}&limit=${limit}`, { scroll: false }));
  }

  return <Card className="transfer-card" aria-labelledby="transfer-title" aria-busy={pending}>
    <div className="card-heading">
      <div className="section-title"><span className="icon-tile"><Icon size={16} aria-hidden="true" /></span>
        <h2 id="transfer-title">{sent ? "Outgoing transfers" : "Incoming transfers"}</h2></div>
      <span className="pill">{count}</span>
    </div>
    <Table role="table" aria-label={sent ? "Sent files" : "Received files"}>
      <thead role="rowgroup">{table.getHeaderGroups().map((group) => <tr key={group.id} role="row">
        {group.headers.map((header) => <th key={header.id} scope="col" role="columnheader">
          {flexRender(header.column.columnDef.header, header.getContext())}
        </th>)}
      </tr>)}</thead>
      <tbody role="rowgroup">{table.getRowModel().rows.map((row) => <tr key={row.id} role="row">
        {row.getVisibleCells().map((cell) => <td key={cell.id} role="cell">
          {cell.column.id !== "file_name" && cell.column.id !== "action" &&
            <span className="mobile-cell-label" aria-hidden="true">{String(cell.column.columnDef.header)}</span>}
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </td>)}
      </tr>)}</tbody>
    </Table>
    {data.items.length === 0 && <div className="empty-table">
      <span className="empty-icon"><Icon size={23} aria-hidden="true" /></span>
      <h3>{sent ? "No active uploads" : "No files received"}</h3>
      <p>{sent ? "Choose a file and set a password for your recipient." : "Files shared with your account will appear here until they expire."}</p>
      {sent && <Button asChild size="sm" variant="outline"><Link href="/upload/new">Upload a file</Link></Button>}
    </div>}
    <div className="table-footer">
      <label className="page-size">Rows per page
        <select value={data.limit} onChange={(event) => navigate(1, Number(event.target.value))} disabled={pending}>
          {pageSizes.map((limit) => <option key={limit}>{limit}</option>)}
        </select>
      </label>
      <div className="pagination">
        <span aria-live="polite">Page {data.page} of {pages}</span>
        <Button size="icon" variant="outline" disabled={pending || data.page === 1}
          aria-label="Previous page" onClick={() => navigate(data.page - 1, data.limit)}><ChevronLeft size={17} /></Button>
        <Button size="icon" variant="outline" disabled={pending || data.page === pages}
          aria-label="Next page" onClick={() => navigate(data.page + 1, data.limit)}><ChevronRight size={17} /></Button>
      </div>
    </div>
  </Card>;
}
