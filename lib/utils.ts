import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** 89000 -> "89,000" */
export function formatAmount(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}
