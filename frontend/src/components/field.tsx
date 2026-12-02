import type { ReactNode } from "react";

export function Field({ id, label, hint, error, children }: {
  id: string; label: string; hint?: string; error?: string; children: ReactNode;
}) {
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    {children}
    {error ? <p id={`${id}-detail`} className="field-error" role="alert">{error}</p> :
      hint && <p id={`${id}-detail`} className="muted">{hint}</p>}
  </div>;
}
