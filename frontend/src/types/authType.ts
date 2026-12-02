import { z } from "zod";

const name = z.string().trim().min(1, "Enter your display name.").max(80);
const email = z.email("Enter a valid email address.").max(254);
const currentPassword = z.string().min(1, "Enter your password.")
  .refine((value) => [...value].length <= 64, "Use at most 64 characters.");
export const newPassword = z.string()
  .refine((value) => [...value].length >= 8 && [...value].length <= 64, "Use 8 to 64 characters.");

export const loginSchema = z.object({ email, password: currentPassword });
export const registerSchema = z.object({ name, email, password: newPassword });
export const nameSchema = z.object({ name });
export const passwordSchema = z.object({
  old_password: currentPassword,
  new_password: newPassword,
  confirm: z.string(),
}).refine((value) => value.new_password === value.confirm, {
  message: "Passwords do not match.",
  path: ["confirm"],
});

export const retrieveSchema = z.object({ shared_id: z.uuid(), password: currentPassword });
