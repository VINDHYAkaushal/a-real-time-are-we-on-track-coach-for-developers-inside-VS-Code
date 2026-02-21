"use client";

import { useMemo, useState } from "react";

export function CopyLinkButton(props: { path: string }) {
  const [copied, setCopied] = useState(false);
  const label = useMemo(() => (copied ? "Copied" : "Copy link"), [copied]);
  const url = useMemo(() => {
    if (typeof window === "undefined") return props.path;
    return new URL(props.path, window.location.origin).toString();
  }, [props.path]);

  return (
    <button
      type="button"
      className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white hover:border-white/30 hover:bg-white/10"
      onClick={async () => {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }}
    >
      {label}
    </button>
  );
}

