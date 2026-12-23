// Placeholder for sections that are planned but not built yet, in the style of the live site.
export function ComingSoon({ title, blurb }: { title: string; blurb: React.ReactNode }) {
  return (
    <main className="wrap coming-soon">
      <h1>{title}</h1>
      <p className="coming-soon-blurb">{blurb}</p>
      <p className="coming-soon-label">Coming soon</p>
    </main>
  );
}
