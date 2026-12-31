export type ClassValue = string | number | null | false | undefined;

/** Join class names without pulling in clsx/tailwind-merge. */
export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(' ');
}
