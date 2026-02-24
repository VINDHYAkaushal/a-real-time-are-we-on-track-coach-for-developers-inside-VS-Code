import { Header } from "@/components/header"
import { HeroSection } from "@/components/hero-section"
import { CursorGlow } from "@/components/cursor-glow"
import { DevPulseFooter } from "@/components/footer"
import { ExampleProfile } from "@/components/example-profile"
import { HowItWorks } from "@/components/how-it-works"
import { PromptLeverageDemo } from "@/components/prompt-leverage-demo"
import { BuildScoreSection } from "@/components/buildscore-section"
import { WaitlistCTA } from "@/components/waitlist-cta"

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden scanlines bg-background text-foreground">
      <CursorGlow />
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.08] z-0"
        style={{
          backgroundImage:
            "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(to right, var(--border) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
        }}
      />
      <div className="relative z-10">
        <Header />
        <HeroSection />
        <ExampleProfile />
        <HowItWorks />
        <PromptLeverageDemo />
        <BuildScoreSection />
        <WaitlistCTA />
        <DevPulseFooter />
      </div>
    </main>
  )
}
