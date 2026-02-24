"use client"

import { useState, useEffect } from "react"
import { cn } from "@/lib/utils"
import { Activity } from "lucide-react"
import { ThemeToggle } from "./theme-toggle"
import { ThemeChanger } from "./theme-changer"
import { NavAuthButton } from "@/app/NavAuthButton"
import Link from "next/link"

export function Header() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20)
    }
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-all duration-500",
        isScrolled ? "border-b border-border/50 bg-background/80 backdrop-blur-xl shadow-sm" : "bg-transparent",
      )}
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-4">
        <nav className="flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="group flex items-center gap-3">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-primary/50 bg-primary/10 text-primary transition-all duration-300 group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground group-hover:scale-105 group-hover:shadow-lg group-hover:shadow-primary/25">
              <Activity className="h-4 w-4 glitch" />
            </div>
            <span className="font-mono text-sm tracking-tight">
              DEV
              <span className="bg-gradient-to-l from-primary/50 to-accent bg-clip-text text-transparent font-semibold">
                PULSE
              </span>
            </span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden items-center gap-2 md:flex">
            <Link
              href="/extension"
              className="rounded-lg border border-border/50 bg-card/30 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              Extension
            </Link>
          </div>

          {/* Desktop right side */}
          <div className="hidden items-center gap-3 md:flex">
            {/* Status badge */}
            <div className="flex items-center gap-2.5 font-mono text-xs text-muted-foreground px-3 py-1.5 rounded-full bg-secondary/50 border border-border/50">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
              </span>
              <span>status: building</span>
            </div>

            <div className="h-5 w-px bg-border" />

            <Link
              href="/docs"
              className="rounded-full border border-border/50 bg-card/30 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary hover:bg-card/50"
            >
              docs
            </Link>

            <ThemeChanger />
            <ThemeToggle />

            <div className="h-5 w-px bg-border" />

            <NavAuthButton />
          </div>

          {/* Mobile hamburger */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card/50 md:hidden transition-colors hover:bg-secondary"
            aria-label="Toggle menu"
          >
            <div className="flex flex-col gap-1.5 w-5">
              <span
                className={cn(
                  "h-0.5 bg-foreground transition-all duration-300 origin-center",
                  isMobileMenuOpen ? "w-5 translate-y-2 rotate-45" : "w-5",
                )}
              />
              <span
                className={cn(
                  "h-0.5 w-3.5 bg-foreground transition-all duration-300",
                  isMobileMenuOpen && "opacity-0 translate-x-2",
                )}
              />
              <span
                className={cn(
                  "h-0.5 bg-foreground transition-all duration-300 origin-center",
                  isMobileMenuOpen ? "w-5 -translate-y-2 -rotate-45" : "w-5",
                )}
              />
            </div>
          </button>
        </nav>

        {/* Mobile Menu */}
        <div
          className={cn(
            "transition-all duration-300 md:hidden bg-background overflow-hidden",
            isMobileMenuOpen ? "max-h-48 opacity-100 pt-4" : "max-h-0 opacity-0",
          )}
        >
          <div className="flex flex-col gap-3 border-t border-border/50 pt-4 pb-2">
            <Link
              href="/extension"
              onClick={() => setIsMobileMenuOpen(false)}
              className="mx-1 rounded-lg border border-border/50 bg-card/30 px-3 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary hover:bg-card/50"
            >
              Extension
            </Link>

            <Link
              href="/docs"
              onClick={() => setIsMobileMenuOpen(false)}
              className="mx-1 rounded-lg border border-border/50 bg-card/30 px-3 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary hover:bg-card/50"
            >
              docs
            </Link>

            <div onClick={() => setIsMobileMenuOpen(false)}>
              <NavAuthButton />
            </div>

            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2.5 font-mono text-xs text-muted-foreground bg-secondary/30 rounded-lg px-3 py-2">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                </span>
                <span>status: building</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border/50">
                  <ThemeChanger />
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border/50">
                  <ThemeToggle />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
