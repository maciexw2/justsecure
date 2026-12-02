"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, UserRound } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import type { z } from "zod";
import { changeName, changePassword } from "@/action/profileHandler";
import type { PublicUser } from "@/types/api";
import { nameSchema, passwordSchema } from "@/types/authType";
import { Field } from "./field";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Input } from "./ui/input";

function NameForm({ user }: { user: PublicUser }) {
  const id = useId();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const form = useForm({ resolver: zodResolver(nameSchema), defaultValues: { name: user.name } });
  const problem = form.formState.errors.name?.message;

  function submit(values: z.input<typeof nameSchema>) {
    setError("");
    startTransition(async () => {
      const result = await changeName(values);
      if (!result.ok) setError(result.error);
      else {
        form.reset(values);
        toast.success("Display name updated.");
      }
    });
  }

  return <Card className="form-panel">
    <div className="section-title"><span className="icon-tile"><UserRound size={17} /></span><h2>Account details</h2></div>
    <form className="form-stack" onSubmit={form.handleSubmit(submit)} noValidate>
      <Field id={`${id}-email`} label="Email address">
        <Input id={`${id}-email`} type="email" value={user.email} readOnly />
      </Field>
      <Field id={`${id}-name`} label="Display name" error={problem}>
        <Input {...form.register("name")} id={`${id}-name`} disabled={pending} autoComplete="name"
          aria-invalid={Boolean(problem)} aria-describedby={problem ? `${id}-name-detail` : undefined} />
      </Field>
      {error && <p className="error-box" role="alert">{error}</p>}
      <Button type="submit" isLoading={pending} disabled={!form.formState.isDirty}>Save display name</Button>
    </form>
  </Card>;
}

function PasswordForm() {
  const id = useId();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const form = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { old_password: "", new_password: "", confirm: "" },
  });
  const fields = [
    { name: "old_password", label: "Current password", autocomplete: "current-password" },
    { name: "new_password", label: "New password", autocomplete: "new-password", hint: "Use 8 to 64 characters." },
    { name: "confirm", label: "Confirm new password", autocomplete: "new-password" },
  ] as const;

  function submit(values: z.input<typeof passwordSchema>) {
    setError("");
    startTransition(async () => {
      const result = await changePassword(values);
      if (!result.ok) setError(result.error);
      else {
        form.reset();
        toast.success("Password updated.");
      }
    });
  }

  return <Card className="form-panel">
    <div className="section-title"><span className="icon-tile violet"><KeyRound size={17} /></span><h2>Change password</h2></div>
    <form className="form-stack" onSubmit={form.handleSubmit(submit)} noValidate>
      {fields.map((field) => {
        const input = `${id}-${field.name}`;
        const problem = form.formState.errors[field.name]?.message;
        const hint = "hint" in field ? field.hint : undefined;
        return <Field key={field.name} id={input} label={field.label} error={problem} hint={hint}>
          <Input {...form.register(field.name)} id={input} enablePasswordToggle disabled={pending}
            autoComplete={field.autocomplete} aria-invalid={Boolean(problem)}
            aria-describedby={problem || hint ? `${input}-detail` : undefined} />
        </Field>;
      })}
      {error && <p className="error-box" role="alert">{error}</p>}
      <Button type="submit" isLoading={pending}>Update password</Button>
    </form>
  </Card>;
}

export function ProfileForms({ user }: { user: PublicUser }) {
  return <div className="form-grid"><NameForm key={user.name} user={user} /><PasswordForm /></div>;
}
