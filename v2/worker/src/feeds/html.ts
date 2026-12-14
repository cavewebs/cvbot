const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…", bull: "•", ndash: "–", mdash: "—", eacute: "é", copy: "©", reg: "®", trade: "™" };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] !== "#") return ENT[e] ?? ENT[e.toLowerCase()] ?? m;
    const cp = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff) ? String.fromCodePoint(cp) : m;
  });

/** HTML (possibly entity-escaped, as Greenhouse sends it) -> plain text. */
export function stripHtml(html: string): string {
  // shortcut: unknown named entities stay as-is; fine for job text.
  const once = html.includes("&lt;") && !html.includes("<") ? decode(html) : html;
  return decode(once.replace(/<\s*(br|\/p|\/div|\/li|\/h\d)\b[^>]*>/gi, "\n").replace(/<[^>]*>/g, ""))
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}
