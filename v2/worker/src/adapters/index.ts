import { ashby } from "./ashby.ts";
import { greenhouse } from "./greenhouse.ts";
import { lever } from "./lever.ts";
import type { Adapter, AtsKind } from "./types.ts";

const ADAPTERS: Partial<Record<AtsKind, Adapter>> = { greenhouse, lever, ashby };

export const adapterFor = (kind: AtsKind): Adapter | null => ADAPTERS[kind] ?? null;
