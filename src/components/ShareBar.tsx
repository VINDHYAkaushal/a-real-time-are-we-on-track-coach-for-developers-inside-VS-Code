"use client";

import { useMemo, useState } from "react";

import { CopyLinkButton } from "@/components/CopyLinkButton";

function encode(s: string) {
  return encodeURIComponent(s);
}

export function ShareBar(props: { path: string; label?: string; baseUrl: string }) {
  const [copied, setCopied] = useState<null | "iframe" | "markdown">(null);

  const fullUrl = useMemo(() => {
    return new URL(props.path, props.baseUrl).toString();
  }, [props.path, props.baseUrl]);

  const shareText = useMemo(() => {
    return props.label
      ? `${props.label} — DevPulse BuildScore`
      : "DevPulse builder card";
  }, [props.label]);

  const xHref = useMemo(() => {
    return `https://twitter.com/intent/tweet?text=${encode(shareText)}&url=${encode(fullUrl)}`;
  }, [shareText, fullUrl]);

  const linkedinHref = useMemo(() => {
    return `https://www.linkedin.com/sharing/share-offsite/?url=${encode(fullUrl)}`;
  }, [fullUrl]);

  const iframe = useMemo(() => {
    return `<iframe src="${fullUrl}?embed=1" width="520" height="720" style="border:0;border-radius:16px;overflow:hidden" loading="lazy"></iframe>`;
  }, [fullUrl]);

  const markdown = useMemo(() => {
    const userSlug = props.path.replace(/^\//, "");
    const og = new URL(
      `/og/${userSlug}`,
      props.baseUrl,
    ).toString();
    return `[![DevPulse](${og})](${fullUrl})`;
  }, [fullUrl, props.path, props.baseUrl]);

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <CopyLinkButton path={props.path} />
      <a
        className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white hover:border-white/30 hover:bg-white/10"
        href={xHref}
        target="_blank"
        rel="noreferrer"
      >
        Share X
      </a>
      <a
        className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white hover:border-white/30 hover:bg-white/10"
        href={linkedinHref}
        target="_blank"
        rel="noreferrer"
      >
        Share LinkedIn
      </a>
      <button
        type="button"
        className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white hover:border-white/30 hover:bg-white/10"
        onClick={async () => {
          await navigator.clipboard.writeText(iframe);
          setCopied("iframe");
          setTimeout(() => setCopied(null), 1200);
        }}
      >
        {copied === "iframe" ? "Embed copied" : "Copy embed"}
      </button>
      <button
        type="button"
        className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white hover:border-white/30 hover:bg-white/10"
        onClick={async () => {
          await navigator.clipboard.writeText(markdown);
          setCopied("markdown");
          setTimeout(() => setCopied(null), 1200);
        }}
      >
        {copied === "markdown" ? "Markdown copied" : "Copy Markdown"}
      </button>
    </div>
  );
}

