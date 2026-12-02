"use client";

import { Download, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import toast from "react-hot-toast";
import type { Transfer } from "@/types/api";
import { Field } from "./field";
import { Button } from "./ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Input } from "./ui/input";

export function DownloadDialog({ file }: { file: Transfer }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const id = `password-${file.shared_id}`;

  function updateOpen(value: boolean) {
    if (pending) return;
    setOpen(value);
    if (!value) {
      setPassword("");
      setError("");
    }
  }

  function download(event: FormEvent) {
    event.preventDefault();
    setError("");
    startTransition(async () => {
      try {
        const response = await fetch("/api/download", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ shared_id: file.shared_id, password }),
          signal: AbortSignal.timeout(90_000),
        });
        if (response.status === 401) {
          router.replace("/login?expired=1");
          return;
        }
        if (!response.ok) {
          const detail = await response.json().catch(() => null);
          setError(detail?.message ?? "The download could not be completed.");
          return;
        }
        const url = URL.createObjectURL(await response.blob());
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = file.file_name;
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setOpen(false);
        setPassword("");
        toast.success("Download started.");
      } catch {
        setError("The download could not be completed. Try again.");
      }
    });
  }

  return <Dialog open={open} onOpenChange={updateOpen}>
    <DialogTrigger asChild>
      <Button variant="outline" size="sm" aria-label={`Download ${file.file_name}`}><Download size={15} /> Download</Button>
    </DialogTrigger>
    <DialogContent>
      <span className="icon-tile"><LockKeyhole size={17} /></span>
      <DialogTitle>Download file</DialogTitle>
      <DialogDescription>Enter the password from the sender to download <strong>{file.file_name}</strong>.</DialogDescription>
      <form className="form-stack" onSubmit={download}>
        <Field id={id} label="File password">
          <Input id={id} required enablePasswordToggle autoComplete="off" disabled={pending}
            value={password} onChange={(event) => setPassword(event.target.value)} />
        </Field>
        {error && <p className="error-box" role="alert">{error}</p>}
        <div className="dialog-actions">
          <DialogClose asChild><Button variant="outline" disabled={pending}>Cancel</Button></DialogClose>
          <Button type="submit" isLoading={pending}>{!pending && <Download size={16} />} Download file</Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}
