export function WaitlistCTA() {
  return (
    <section id="waitlist" className="px-4 sm:px-6 pb-20 sm:pb-28">
      <div className="mx-auto max-w-7xl">
        <div className="hover-lift animate-fade-in-up opacity-0 rounded-xl border border-border bg-card/60 glass px-8 py-16 text-center">
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.25em] sm:tracking-[0.35em] text-muted-foreground">
            Get early access
          </p>
          <h2 className="mb-4 text-3xl font-bold tracking-tight sm:text-4xl">
            Know what your GitHub{" "}
            <span className="bg-gradient-to-l from-primary/50 to-accent text-transparent bg-clip-text">
              says about you.
            </span>
          </h2>
          <p className="mx-auto mb-8 max-w-sm text-sm leading-6 text-muted-foreground">
            Takes 60 seconds. Free forever for developers. Be first when we launch.
          </p>
          <a
            href="#"
            className="group relative inline-flex items-center justify-center gap-3 overflow-hidden rounded-lg border border-primary bg-primary/10 px-8 py-4 font-mono text-sm text-primary transition-all duration-500 hover:text-primary-foreground active:scale-[0.98]"
          >
            <span className="relative z-10">Connect GitHub — it&apos;s free</span>
            <span className="relative z-10 transition-transform duration-300 group-hover:translate-x-1">→</span>
            <span className="absolute inset-0 -translate-x-full bg-primary transition-transform duration-500 group-hover:translate-x-0" />
          </a>
        </div>
      </div>
    </section>
  )
}
