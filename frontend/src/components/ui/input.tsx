"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { cn } from "@/utils/cn";

export function Input({ enablePasswordToggle, className, type, disabled, ...props }:
  ComponentProps<"input"> & { enablePasswordToggle?: boolean }) {
  const [visible, setVisible] = useState(false);
  const input = <input {...props} disabled={disabled} type={enablePasswordToggle ? (visible ? "text" : "password") : type}
    className={cn("input", enablePasswordToggle && "input-password", className)} />;
  if (!enablePasswordToggle) return input;
  return <span className="input-shell">
    {input}
    <button className="password-toggle" type="button" disabled={disabled}
      onClick={() => setVisible((value) => !value)} aria-label={visible ? "Hide password" : "Show password"}>
      {visible ? <EyeOff size={17} /> : <Eye size={17} />}
    </button>
  </span>;
}
