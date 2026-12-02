"use client";

import { CalendarDays, CloudUpload, FileText, LockKeyhole, Shield, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import toast from "react-hot-toast";
import { newPassword } from "@/types/authType";
import { formatSize } from "@/utils/format";
import { Field } from "./field";
import { RecipientInput } from "./recipient-input";
import { Button } from "./ui/button";
import { Calendar } from "./ui/calendar";
import { Card } from "./ui/card";
import { Input } from "./ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

const MAX_SIZE = 25 * 1024 * 1024;

function expirationAt(day: Date) {
  // use local midnight because daylight saving can shift the lenght of a day
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
}

export function UploadForm() {
  const router = useRouter();
  const id = useId();
  const [file, setFile] = useState<File>();
  const [recipient, setRecipient] = useState("");
  const [day, setDay] = useState<Date>();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [pending, startTransition] = useTransition();
  const dateLabel = day?.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

  function selectFile(next?: File) {
    if (!next) return;
    if (next.size > MAX_SIZE) {
      setError("Choose a file up to 25 MiB.");
      return;
    }
    setError("");
    setFile(next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!file) return setError("Choose a file to upload.");
    if (!day || expirationAt(day) <= new Date()) return setError("Choose a future expiration date.");
    const body = new FormData(event.currentTarget);
    const parsed = newPassword.safeParse(body.get("password"));
    if (!parsed.success) return setError("Use 8 to 64 characters for the file password.");
    body.set("file", file);
    body.set("recipient_email", recipient.trim());
    body.set("expiration_date", expirationAt(day).toISOString());

    startTransition(async () => {
      try {
        const response = await fetch("/api/upload", {
          method: "POST", body, signal: AbortSignal.timeout(90_000),
        });
        if (response.status === 401) {
          router.replace("/login?expired=1");
          return;
        }
        if (!response.ok) {
          const detail = await response.json().catch(() => null);
          setError(detail?.message ?? "The upload could not be completed.");
          return;
        }
        toast.success("File encrypted and shared.");
        router.replace("/upload");
        // refresh the sent list since the upload route can leave it cached
        router.refresh();
      } catch {
        setError("The upload could not be completed. Try again.");
      }
    });
  }

  return <form className="upload-form" onSubmit={submit}>
    <div className="form-grid">
      <Card className="form-panel">
        <div className="section-title"><span className="icon-tile"><FileText size={17} /></span><h2>File and recipient</h2></div>
        <div className="form-stack">
          <div className="field">
            <label htmlFor={`${id}-file`}>File</label>
            <div className="dropzone" data-dragging={dragging}
              onDragOver={(event) => { event.preventDefault(); if (!pending) setDragging(true); }}
              onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                if (pending) return;
                if (event.dataTransfer.files.length > 1) return setError("Choose one file per upload.");
                selectFile(event.dataTransfer.files.item(0) ?? undefined);
              }}>
              <label className="drop-target" htmlFor={`${id}-file`}>
                <input id={`${id}-file`} type="file" className="sr-only" aria-label="Choose a file" disabled={pending}
                  onChange={(event) => {
                    selectFile(event.currentTarget.files?.[0]);
                    event.currentTarget.value = "";
                  }} />
                <span className="empty-icon">{file ? <FileText size={23} /> : <CloudUpload size={23} />}</span>
                <strong>{file ? file.name : "Drop a file here or browse"}</strong>
                <span>{file ? formatSize(file.size) : "One file, up to 25 MiB"}</span>
              </label>
              {file && <Button variant="outline" size="icon" className="remove-file" aria-label="Remove file"
                disabled={pending} onClick={() => { setFile(undefined); setError(""); }}><X size={16} /></Button>}
            </div>
          </div>
          <RecipientInput value={recipient} onChange={setRecipient} disabled={pending} />
        </div>
      </Card>

      <Card className="form-panel">
        <div className="section-title"><span className="icon-tile violet"><LockKeyhole size={17} /></span><h2>Access settings</h2></div>
        <div className="form-stack">
          <Field id={`${id}-password`} label="File password" hint="Use 8 to 64 characters. Give the password to the recipient separately.">
            <Input id={`${id}-password`} name="password" required enablePasswordToggle autoComplete="new-password"
              aria-describedby={`${id}-password-detail`} placeholder="Set a file password" disabled={pending} />
          </Field>
          <Field id={`${id}-expiration`} label="Expiration date" hint="Access ends at midnight after the selected day, in your local time.">
            <Popover open={calendarOpen && !pending} onOpenChange={setCalendarOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" className="date-trigger" id={`${id}-expiration`} disabled={pending}
                  aria-describedby={`${id}-expiration-detail`}><CalendarDays size={17} /> {dateLabel ?? "Choose a date"}</Button>
              </PopoverTrigger>
              <PopoverContent>
                <Calendar mode="single" selected={day} defaultMonth={day} autoFocus
                  disabled={{ before: new Date(new Date().setHours(0, 0, 0, 0)) }}
                  onSelect={(value) => { setDay(value); if (value) setCalendarOpen(false); }} />
              </PopoverContent>
            </Popover>
          </Field>
        </div>
        <p className="settings-note"><Shield size={16} aria-hidden="true" /> Only the chosen recipient can request the download.</p>
      </Card>
    </div>
    {error && <p className="error-box" role="alert">{error}</p>}
    <div className="form-actions">
      <Button asChild variant="outline"><Link href="/upload">Cancel</Link></Button>
      <Button type="submit" isLoading={pending}>{!pending && <LockKeyhole size={16} />} Encrypt and share</Button>
    </div>
  </form>;
}
