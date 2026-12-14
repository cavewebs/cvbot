const STEPS = [
  ["cv", "CV"],
  ["profile", "Profile"],
  ["preferences", "Preferences"],
  ["answers", "Standing answers"],
  ["mode", "Mode"],
] as const;

export function Steps({ current }: { current: (typeof STEPS)[number][0] }) {
  return (
    <nav aria-label="Setup steps">
      <ol className="steps">
        {STEPS.map(([k, label], i) => (
          <li key={k}>
            <a href={`/setup/${k}`} aria-current={k === current ? "step" : undefined}>{i + 1}. {label}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
