export const str = (fd: FormData, name: string): string => String(fd.get(name) ?? "").trim();
export const opt = (fd: FormData, name: string): string | undefined => str(fd, name) || undefined;
/** One entry per line, blanks dropped. */
export const lines = (fd: FormData, name: string): string[] => str(fd, name).split("\n").map((l) => l.trim()).filter(Boolean);
/** Comma-separated, blanks dropped. */
export const commas = (fd: FormData, name: string): string[] => str(fd, name).split(",").map((l) => l.trim()).filter(Boolean);
/** "yes" | "no" | "" → boolean | undefined. */
export const yesNo = (fd: FormData, name: string): boolean | undefined => ({ yes: true, no: false } as Record<string, boolean>)[str(fd, name)];
