import type { ComponentProps } from "react";
import { cn } from "@/utils/cn";

export function Card({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("glass card", className)} {...props} />;
}
