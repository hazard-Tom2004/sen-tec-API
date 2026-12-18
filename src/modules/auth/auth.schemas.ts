import { z } from "zod";
import { languageCode } from "../../lib/schemas";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));

const password = z
  .string()
  .min(10, "Use at least 10 characters.")
  .refine(
    (value) => Buffer.byteLength(value) <= 72,
    "That password is too long.",
  )
  .refine(
    (value) => /[A-Za-z]/.test(value) && /\d/.test(value),
    "Include at least one letter and one number.",
  );

export const registerSchema = z.object({
  email,
  password,
  language: languageCode,
});
export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});
export const refreshSchema = z.object({ refreshToken: z.string().min(1) });
export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({
  token: z.string().min(32, 'The password reset link is incomplete.'),
  password,
  confirmPassword: z.string(),
}).refine((input) => input.password === input.confirmPassword, {
  path: ['confirmPassword'],
  message: 'Passwords do not match.',
});
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: password,
});
export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Enter your password to confirm."),
});
export const updateMeSchema = z.object({ language: languageCode });
