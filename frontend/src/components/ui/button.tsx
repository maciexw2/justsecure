import { Slot } from "@radix-ui/react-slot";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/utils/cn";
import type { ComponentProps } from "react";

type ButtonProps = ComponentProps<"button"> & {
  asChild?: boolean;
  isLoading?: boolean;
  variant?: "primary" | "outline" | "ghost";
  size?: "default" | "sm" | "icon";
};

export function Button({
  asChild, isLoading, variant = "primary", size = "default", className,
  children, disabled, type = "button", ...props
}: ButtonProps) {
  const styles = cn("button", `button-${variant}`, `button-${size}`, className);
  if (asChild) return <Slot className={styles} {...props}>{children}</Slot>;
  return <button type={type} {...props} className={styles} disabled={disabled || isLoading} aria-busy={isLoading || undefined}>
    {isLoading && <LoaderCircle aria-hidden="true" size={16} className="animate-spin" />}
    {children}
  </button>;
}
