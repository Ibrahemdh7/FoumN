import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merge class names, resolving conflicting Tailwind utilities (last one
 * wins) the way `clsx` + `tailwind-merge` are meant to be combined. Used
 * by every component in this package so consumers can override styling
 * via a trailing `className` prop safely.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
