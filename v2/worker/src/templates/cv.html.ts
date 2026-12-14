import type { Profile } from "@cvbot/db/src/types.ts";

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** cvText is plain text: ALL-CAPS line = section heading, "- " line = bullet, anything else = paragraph. Everything is escaped. */
function body(cvText: string): string {
  let inList = false;
  const out: string[] = [];
  const close = () => { if (inList) { out.push("</ul>"); inList = false; } };
  for (const raw of cvText.split("\n")) {
    const line = raw.trim();
    if (!line) { close(); continue; }
    if (line.startsWith("- ")) {
      if (!inList) { out.push("<ul>"); inList = true; }
      out.push(`<li>${esc(line.slice(2))}</li>`);
      continue;
    }
    close();
    out.push(/^[A-Z][A-Z &/]+$/.test(line) ? `<h2>${esc(line)}</h2>` : `<p>${esc(line)}</p>`);
  }
  close();
  return out.join("\n");
}

export function cvHtml(p: Profile, cvText: string): string {
  const c = p.contact;
  const contact = [c.email, c.phone, c.location].filter(Boolean).map((x) => esc(x as string)).join(" &middot; ");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(c.name)} - CV</title><style>
@page { size: A4; margin: 18mm 16mm; }
body { font: 10.5pt/1.4 -apple-system, "Helvetica Neue", Arial, sans-serif; color: #111; margin: 0; }
h1 { font-size: 20pt; margin: 0 0 2px; }
.contact { color: #444; margin: 0 0 10px; }
h2 { font-size: 11pt; letter-spacing: .06em; border-bottom: 1px solid #999; margin: 14px 0 6px; padding-bottom: 2px; }
p { margin: 3px 0; }
ul { margin: 2px 0 6px; padding-left: 18px; }
li { margin: 2px 0; }
</style></head><body>
<h1>${esc(c.name)}</h1>
<p class="contact">${contact}</p>
${body(cvText)}
</body></html>`;
}
