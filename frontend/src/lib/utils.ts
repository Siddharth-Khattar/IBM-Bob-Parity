// ABOUTME: Provides shared utility helpers used by shadcn/ui components.
// ABOUTME: Merges conditional class names without duplicating Tailwind classes.
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
