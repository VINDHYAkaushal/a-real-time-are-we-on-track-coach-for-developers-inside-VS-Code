const steps = [
  {
    n: "01",
    title: "Connect GitHub",
    body: "One-click OAuth. We read repos, commits, PR descriptions, and code review history. Nothing stored beyond what's needed for your profile.",
    delay: "stagger-1",
  },
  {
    n: "02",
    title: "AI builds your profile",
    body: "The model identifies your engineering biases, communication style, domain gravitation, and one insight you probably haven't articulated yourself.",
    delay: "stagger-2",
  },
  {
    n: "03",
    title: "Share your link",
    body: "You get sploinkrecruiter.vercel.app/username — a public profile with your BuildScore, AI paragraph, and contribution data. Drop it on your resume.",
    delay: "stagger-3",
  },
]

export function HowItWorks() {
  return (
    <section id="how-it-works" className="px-4 sm:px-6 pb-20 sm:pb-28">
      <div className="mx-auto max-w-7xl">
        <p className="mb-10 text-center font-mono text-xs uppercase tracking-[0.25em] sm:tracking-[0.35em] text-muted-foreground animate-fade-in-up">
          How it works
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          {steps.map((s) => (
            <div
              key={s.n}
              className={`hover-lift animate-fade-in-up opacity-0 ${s.delay} rounded-xl border border-border bg-card/60 glass p-6`}
            >
              <p className="mb-4 font-mono text-xs text-primary/50">{s.n}</p>
              <p className="mb-2 text-base font-semibold">{s.title}</p>
              <p className="text-sm leading-6 text-muted-foreground">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
