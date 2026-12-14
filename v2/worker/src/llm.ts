// The only module that calls Claude. Model ids are named here and nowhere else.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { ZodType } from "zod";

const MODELS = { fast: "claude-haiku-5-5", smart: "claude-sonnet-5-5" } as const;

export class LlmRefusal extends Error {
  constructor() { super("model refused the request"); }
}
export class LlmParseError extends Error {
  constructor() { super("model output did not match the schema"); }
}

export type StructuredOpts<T> = {
  model: keyof typeof MODELS;
  system: string;
  user: string | Anthropic.ContentBlockParam[];
  schema: ZodType<T>;
  effort?: "low" | "medium" | "high";
};
export type Llm = <T>(opts: StructuredOpts<T>) => Promise<T>;

let client: Anthropic | undefined;
let fake: Llm | null = null;

/** Tests inject a fake for the whole module; null restores the real client. */
export function setLlm(f: Llm | null) { fake = f; }
export function setClient(c: Anthropic | undefined) { client = c; }

export async function structured<T>(opts: StructuredOpts<T>): Promise<T> {
  if (fake) return fake(opts);
  client ??= new Anthropic(); // reads ANTHROPIC_API_KEY; SDK retries transient errors itself
  const res = await client.messages.parse({
    model: MODELS[opts.model],
    max_tokens: 16000,
    system: opts.system,
    messages: [{ role: "user", content: opts.user }],
    output_config: { format: zodOutputFormat(opts.schema), effort: opts.effort },
  });
  if (res.stop_reason === "refusal") throw new LlmRefusal();
  if (res.parsed_output == null) throw new LlmParseError();
  return res.parsed_output as T;
}
