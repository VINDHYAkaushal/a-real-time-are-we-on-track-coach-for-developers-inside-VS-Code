"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";

import { SignInButton, SignOutButton } from "@/components/AuthControls";

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavItem(props: { href: string; label: string; active: boolean }) {
  return (
    <Link
      href={props.href}
      className={[
        "rounded-full px-3 py-1 text-xs font-semibold",
        props.active ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/10 hover:text-white",
      ].join(" ")}
    >
      {props.label}
    </Link>
  );
}

export function AppNavbar() {
  const pathname = usePathname() ?? "/";
  const [mounted, setMounted] = useState(false);
  const [hideForEmbed, setHideForEmbed] = useState(false);
  const [recruiterJobParam, setRecruiterJobParam] = useState<string | null>(null);
  const [recruiterHref, setRecruiterHref] = useState("/recruiter");
  const [hasRecruiterAccess, setHasRecruiterAccess] = useState<boolean>(false);

  const { data } = useSession();
  const login = (data as unknown as { githubLogin?: string | null } | null)?.githubLogin ?? null;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (!data) {
      setHasRecruiterAccess(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/company/me", { method: "GET" });
        const json = (await res.json().catch(() => null)) as { membership?: unknown } | null;
        const membership = json && typeof json === "object" ? (json as { membership?: unknown }).membership : null;
        const ok = Boolean(membership && typeof membership === "object");
        if (!cancelled) setHasRecruiterAccess(ok);
      } catch {
        if (!cancelled) setHasRecruiterAccess(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [data, mounted]);

  useEffect(() => {
    if (!mounted) return;
    try {
      const sp = new URLSearchParams(window.location.search);
      const embed = sp.get("embed");
      setHideForEmbed(embed === "1" || embed === "true");
      setRecruiterJobParam(sp.get("job"));
    } catch {
      setHideForEmbed(false);
      setRecruiterJobParam(null);
    }
  }, [mounted, pathname]);

  useEffect(() => {
    try {
      const lastView = localStorage.getItem("recruiter:lastView");
      const lastJob = localStorage.getItem("recruiter:lastJobId");
      if (lastView === "job" && lastJob) {
        setRecruiterHref(`/recruiter?job=${encodeURIComponent(lastJob)}#resume`);
      } else {
        setRecruiterHref("/recruiter");
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!recruiterJobParam) return;
    try {
      localStorage.setItem("recruiter:lastJobId", recruiterJobParam);
      localStorage.setItem("recruiter:lastView", "job");
    } catch {
      // ignore
    }
    setRecruiterHref(`/recruiter?job=${encodeURIComponent(recruiterJobParam)}#resume`);
  }, [recruiterJobParam]);

  const inRecruiter = pathname.startsWith("/recruiter");

  // Keep navbar stable: items depend on access, not current page.
  const items = [
    { href: "/", label: "Builder", activeBase: "/" },
    { href: "/jobs", label: "Marketplace", activeBase: "/jobs" },
    ...(hasRecruiterAccess ? [{ href: recruiterHref, label: "Recruiter", activeBase: "/recruiter" }] : []),
  ];

  if (!mounted || hideForEmbed) return null;

  return (
    <div className="sticky top-0 z-50 border-b border-white/10 bg-black/80 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-3">
        <Link href="/" className="text-xs font-semibold tracking-widest text-white/70 hover:text-white">
          DEVPULSE / SPLOINK
        </Link>

        <nav className="hidden items-center gap-2 rounded-full border border-white/12 bg-white/[0.03] p-1 sm:flex">
          {items.map((it) => (
            <NavItem
              key={it.label}
              href={it.href}
              label={it.label}
              active={isActive(pathname, it.activeBase)}
            />
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {login ? (
            <>
              <Link
                href={`/?u=${encodeURIComponent(login)}`}
                className="hidden rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10 sm:inline-flex"
              >
                My card →
              </Link>

              {hasRecruiterAccess ? (
                <Link
                  href={inRecruiter ? `/?u=${encodeURIComponent(login)}` : recruiterHref}
                  className="hidden rounded-full border border-white/12 bg-white/[0.03] px-4 py-2 text-sm font-medium text-white/80 hover:border-white/25 hover:bg-white/10 hover:text-white sm:inline-flex"
                >
                  {inRecruiter ? "Builder →" : "Recruiter →"}
                </Link>
              ) : null}
            </>
          ) : null}
          {data ? <SignOutButton /> : <SignInButton callbackUrl={pathname} />}
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-6 pb-3 sm:hidden">
        <nav className="flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.03] p-1">
          {items.map((it) => (
            <NavItem
              key={it.label}
              href={it.href}
              label={it.label}
              active={isActive(pathname, it.activeBase)}
            />
          ))}
        </nav>
      </div>
    </div>
  );
}

