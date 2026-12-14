/** Wraps third-party text in <tag>…</tag>, removing any `</tag` inside so it cannot close the block early. */
export function wrapUntrusted(tag: string, text: string): string {
  const esc = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Loop: removing one match can splice a new one together (e.g. "</</tag>tag").
  let t = text;
  for (let prev = ""; prev !== t; ) { prev = t; t = t.replace(new RegExp(`</\\s*${esc}`, "gi"), ""); }
  return `<${tag}>${t}</${tag}>`;
}
