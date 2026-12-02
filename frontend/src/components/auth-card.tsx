"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, KeyRound, UserRoundPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { loginAccount, registerAccount } from "@/action/authHandler";
import { loginSchema, registerSchema } from "@/types/authType";
import { Field } from "./field";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Input } from "./ui/input";

export function AuthCard({ registration = false, notice }: { registration?: boolean; notice?: string }) {
  const router = useRouter();
  const uid = useId();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const schema = registration ? registerSchema : loginSchema.extend({ name: registerSchema.shape.name.optional() });
  const form = useForm<z.input<typeof schema>>({ resolver: zodResolver(schema) });
  const problems = form.formState.errors;
  const Icon = registration ? UserRoundPlus : KeyRound;
  const heading = registration ? "Create your account" : "Sign in";

  function submit(values: z.input<typeof schema>) {
    setError("");
    startTransition(async () => {
      const result = await (registration ? registerAccount(values) : loginAccount(values));
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (registration) router.push("/login?created=1");
      else router.replace("/upload");
    });
  }

  return <Card className="auth-card" aria-labelledby="auth-heading">
    <div className="auth-heading">
      <span className="icon-tile heading-icon"><Icon size={22} aria-hidden="true" /></span>
      <h1 id="auth-heading">{heading}</h1>
      <p>{registration ? "Create an account to send and receive encrypted files." : "Access the files you’ve sent and received."}</p>
    </div>
    {notice && <p className="notice" role="status">{notice}</p>}
    <form className="form-stack" onSubmit={form.handleSubmit(submit)} noValidate>
      {registration && <Field id={`${uid}-name`} label="Display name" error={problems.name?.message}>
        <Input {...form.register("name")} id={`${uid}-name`} autoComplete="name" placeholder="Jane Smith" disabled={pending}
          aria-invalid={Boolean(problems.name)} aria-describedby={problems.name ? `${uid}-name-detail` : undefined} />
      </Field>}
      <Field id={`${uid}-email`} label="Email address" error={problems.email?.message}>
        <Input {...form.register("email")} id={`${uid}-email`} type="email" autoComplete="email" placeholder="you@example.com" disabled={pending}
          aria-invalid={Boolean(problems.email)} aria-describedby={problems.email ? `${uid}-email-detail` : undefined} />
      </Field>
      <Field id={`${uid}-password`} label="Password" error={problems.password?.message} hint={registration ? "Use 8 to 64 characters." : undefined}>
        <Input {...form.register("password")} id={`${uid}-password`} enablePasswordToggle
          autoComplete={registration ? "new-password" : "current-password"} placeholder="Enter your password" disabled={pending}
          aria-invalid={Boolean(problems.password)} aria-describedby={registration || problems.password ? `${uid}-password-detail` : undefined} />
      </Field>
      {error && <p className="error-box" role="alert">{error}</p>}
      <Button className="auth-submit" type="submit" isLoading={pending}>
        {registration ? "Create account" : "Sign in"}{!pending && <ArrowRight size={16} aria-hidden="true" />}
      </Button>
    </form>
    <p className="auth-footer">{registration ? "Already have an account?" : "New to JustSecure?"}{" "}
      <Link href={registration ? "/login" : "/register"}>{registration ? "Sign in" : "Create an account"}</Link>
    </p>
  </Card>;
}
