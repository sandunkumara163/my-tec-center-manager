import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format currency in Sri Lankan Rupees (LKR)
 * Can handle both integer cents (divided by 100) or plain rupees
 */
export function formatLKR(amount: number): string {
  try {
    const validAmount = typeof amount === "number" && !isNaN(amount) ? amount : 0;
    return new Intl.NumberFormat("en-LK", {
      style: "currency",
      currency: "LKR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(validAmount);
  } catch {
    return `LKR ${amount || 0}`;
  }
}

export function formatDate(dateString: string | Date): string {
  try {
    if (!dateString) return "—";
    const date = typeof dateString === "string" ? new Date(dateString) : dateString;
    if (isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(date);
  } catch {
    return "—";
  }
}

/**
 * Validates Sri Lankan phone numbers:
 * - 10 digits starting with 0 (e.g. 07XXXXXXXX for mobile, 01XXXXXXXX / 02XXXXXXXX etc for landlines)
 * - Or international format starting with +94 or 94 followed by 9 digits
 * Strips spaces, dashes, parentheses and dots before validation.
 */
export function isValidSriLankanPhone(phone: string): boolean {
  if (!phone || typeof phone !== "string") return false;
  const cleaned = phone.replace(/[\s\-\(\)\.]/g, "").trim();

  // 10 digits starting with 0 and followed by non-zero digit
  if (/^0[1-9]\d{8}$/.test(cleaned)) {
    return true;
  }

  // International format +94 or 94 followed by 9 digits
  if (/^\+94[1-9]\d{8}$/.test(cleaned)) {
    return true;
  }
  if (/^94[1-9]\d{8}$/.test(cleaned)) {
    return true;
  }

  return false;
}

/**
 * Validates standard email address format (user@domain.tld)
 */
export function isValidEmail(email: string): boolean {
  if (!email || typeof email !== "string") return false;
  const trimmed = email.trim();
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(trimmed);
}
