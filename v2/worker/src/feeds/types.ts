export type NormalizedJob = {
  externalId: string;
  title: string;
  location: string;
  remote: boolean;
  description: string;
  applyUrl: string;
};
export type FetchFn = typeof fetch;
export const isRemote = (...s: (string | undefined)[]) => s.some((x) => /remote/i.test(x ?? ""));
