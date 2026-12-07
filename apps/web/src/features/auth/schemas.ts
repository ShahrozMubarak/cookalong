import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  handle: z
    .string()
    .trim()
    .min(3, "Handle must be at least 3 characters.")
    .max(30, "Handle must be 30 characters or less.")
    .regex(/^[a-z0-9_]+$/i, "Use letters, numbers, or underscores only."),
  password: z.string().min(10, "Password must be at least 10 characters."),
});

export type RegisterValues = z.infer<typeof registerSchema>;

export const forgotSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export type ForgotValues = z.infer<typeof forgotSchema>;

export const resetSchema = z.object({
  token: z.string().min(1, "Reset token is required."),
  password: z.string().min(10, "Password must be at least 10 characters."),
});

export type ResetValues = z.infer<typeof resetSchema>;

export function getPasswordStrength(password: string): "weak" | "fair" | "strong" {
  let score = 0;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  if (score >= 3) return "strong";
  if (score === 2) return "fair";
  return "weak";
}
