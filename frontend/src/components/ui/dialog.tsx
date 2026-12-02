"use client";

import * as Primitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/utils/cn";
import { Button } from "./button";

export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogTitle = Primitive.Title;
export const DialogDescription = Primitive.Description;
export const DialogClose = Primitive.Close;

export function DialogContent({ children, className, ...props }: ComponentProps<typeof Primitive.Content>) {
  return <Primitive.Portal>
    <Primitive.Overlay className="dialog-overlay" />
    <Primitive.Content {...props} className={cn("glass dialog-content", className)}>
      {children}
      <DialogClose asChild><Button variant="ghost" size="icon" className="dialog-close" aria-label="Close dialog"><X size={17} /></Button></DialogClose>
    </Primitive.Content>
  </Primitive.Portal>;
}
