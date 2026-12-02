"use client";

import { AtSign, LoaderCircle } from "lucide-react";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { searchRecipients } from "@/action/fileHandler";
import { Field } from "./field";
import { Input } from "./ui/input";

export function RecipientInput({ value, onChange, disabled }: {
  value: string; onChange: (value: string) => void; disabled: boolean;
}) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const [selected, setSelected] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [active, setActive] = useState(-1);
  const query = value.trim();
  const expanded = focused && !disabled && query.length >= 2 && value !== selected;

  useEffect(() => {
    if (!expanded) return;
    let stale = false;
    const timeout = window.setTimeout(async () => {
      setMessage("Searching…");
      try {
        const response = await searchRecipients(query);
        if (stale) return;
        setSuggestions(response.ok ? response.data : []);
        setMessage(response.ok ? (response.data.length === 0 ? "No matching accounts." : "") : response.error);
      } catch {
        if (!stale) setMessage("Could not search for recipients.");
      }
    }, 240);
    return () => { stale = true; window.clearTimeout(timeout); };
  }, [expanded, query]);

  function select(email: string) {
    onChange(email);
    setSelected(email);
    setSuggestions([]);
    setMessage("");
    setActive(-1);
  }

  function keyboard(event: KeyboardEvent<HTMLInputElement>) {
    if (!expanded) return;
    if (event.key === "Escape") setFocused(false);
    if (!suggestions.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => index < 0 && direction < 0 ? suggestions.length - 1 :
        (index + direction + suggestions.length) % suggestions.length);
    }
    if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      select(suggestions[active]);
    }
  }

  return <Field id={id} label="Recipient email" hint="Search for someone with a JustSecure account.">
    <div className="recipient-field">
      <AtSign size={16} aria-hidden="true" className="recipient-icon" />
      <Input id={id} type="email" inputMode="email" autoComplete="off" required maxLength={254}
        aria-describedby={`${id}-detail`} placeholder="name@example.com" value={value}
        disabled={disabled} role="combobox" aria-autocomplete="list" aria-expanded={expanded}
        aria-controls={expanded ? `${id}-options` : undefined}
        aria-activedescendant={expanded && active >= 0 ? `${id}-option-${active}` : undefined}
        onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); setActive(-1); }}
        onKeyDown={keyboard} onChange={(event) => {
          onChange(event.target.value);
          setFocused(true);
          setSuggestions([]);
          setMessage("");
          setActive(-1);
        }} />
      {expanded && <div className="glass recipient-results">
        <ul id={`${id}-options`} role="listbox" aria-label="Matching accounts">
          {suggestions.map((email, index) => <li key={email} role="option" aria-selected={index === active}
            id={`${id}-option-${index}`} onMouseDown={(event) => event.preventDefault()} onClick={() => select(email)}>
            {email}
          </li>)}
        </ul>
        {message && <p role="status">{message === "Searching…" && <LoaderCircle size={14} className="animate-spin" />}{message}</p>}
      </div>}
    </div>
  </Field>;
}
