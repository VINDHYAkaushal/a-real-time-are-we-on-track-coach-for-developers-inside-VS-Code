const subscores = [
  { label: "Consistency", pct: 76, weight: "30%" },
  { label: "Velocity", pct: 61, weight: "25%" },
  { label: "Depth", pct: 88, weight: "20%" },
  { label: "Breadth", pct: 54, weight: "15%" },
  { label: "Community", pct: 38, weight: "10%" },
]

export function BuildScoreSection() {
  return (
    <section className="px-4 sm:px-6 pb-20 sm:pb-28">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="hover-lift animate-fade-in-up opacity-0 stagger-1 rounded-xl border border-border bg-card/60 glass p-8">
            <p className="mb-3 font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">BuildScore</p>
            <p className="mb-3 text-2xl font-bold tracking-tight">0 – 1000. Fully transparent.</p>
            <p className="mb-6 text-sm leading-6 text-muted-foreground">
              Five sub-scores so you always know exactly what to improve — not just a number.
            </p>
            <div className="space-y-3">
              {subscores.map((s) => (
                <div key={s.label} className="flex items-center gap-3">
                  <span className="w-24 text-xs text-muted-foreground">{s.label}</span>
                  <div className="h-1 flex-1 rounded-full bg-secondary">
                    <div
                      className="h-1 rounded-full bg-primary transition-all duration-700"
                      style={{ width: `${s.pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right font-mono text-xs text-muted-foreground">{s.pct}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="hover-lift animate-fade-in-up opacity-0 stagger-2 flex-1 rounded-xl border border-border bg-card/60 glass p-6">
              <p className="mb-2 font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">For Developers</p>
              <p className="mb-2 text-base font-semibold">Always free.</p>
              <p className="text-sm leading-6 text-muted-foreground">
                Create and share your profile at no cost. Employer visibility is{" "}
                <span className="text-foreground">off by default</span> — you flip it when you
                want to be found.
              </p>
            </div>
            <div className="hover-lift animate-fade-in-up opacity-0 stagger-3 flex-1 rounded-xl border border-border bg-card/60 glass p-6">
              <p className="mb-2 font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">For Employers</p>
              <p className="mb-2 text-base font-semibold">Signal, not noise.</p>
              <p className="text-sm leading-6 text-muted-foreground">
                Access developer profiles with verified GitHub data. Developers opt in — no
                passive harvesting, no cold outreach without consent.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
