"use client";

import * as React from "react";

type Day = { date: string; count: number };

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : 0));
}

function toPath(points: Array<{ x: number; y: number }>) {
  if (points.length < 2) return "";
  const d: string[] = [];
  d.push(`M ${points[0]!.x.toFixed(2)} ${points[0]!.y.toFixed(2)}`);
  for (let i = 1; i < points.length - 1; i++) {
    const p0 = points[i]!;
    const p1 = points[i + 1]!;
    const mx = (p0.x + p1.x) / 2;
    const my = (p0.y + p1.y) / 2;
    d.push(`Q ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`);
  }
  const last = points[points.length - 1]!;
  d.push(`T ${last.x.toFixed(2)} ${last.y.toFixed(2)}`);
  return d.join(" ");
}

export function ActivityPulse(props: { days: Day[]; className?: string; height?: number; maxDays?: number }) {
  const height = props.height ?? 110;
  const maxDays = props.maxDays ?? 90;
  const days = React.useMemo(() => (Array.isArray(props.days) ? props.days : []), [props.days]);

  const counts = React.useMemo(() => {
    const trimmed = days.slice(-maxDays);
    const values = trimmed.map((d) => clamp(Number(d.count ?? 0), 0, 99999));
    const max = values.length ? Math.max(...values) : 0;
    return { values, max: Math.max(1, max) };
  }, [days, maxDays]);

  const width = 1000;
  const paddingY = 10;
  const baseY = height - paddingY;
  const amp = height - paddingY * 2;

  const points = React.useMemo(() => {
    const values = counts.values.length ? counts.values : new Array(24).fill(0);
    const step = width / Math.max(1, values.length - 1);
    return values.map((v, i) => {
      const x = i * step;
      const y = baseY - (v / counts.max) * amp;
      return { x, y };
    });
  }, [amp, baseY, counts.max, counts.values]);

  const path = React.useMemo(() => toPath(points), [points]);

  return (
    <div className={props.className} aria-hidden>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-full w-full">
        <defs>
          <linearGradient id="pulseStroke" x1="0" x2="1">
            <stop offset="0" stopColor="rgba(255,255,255,0.10)" />
            <stop offset="0.45" stopColor="rgba(125,211,252,0.55)" />
            <stop offset="0.65" stopColor="rgba(167,139,250,0.65)" />
            <stop offset="1" stopColor="rgba(255,255,255,0.10)" />
          </linearGradient>
          <linearGradient id="pulseFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="rgba(56,189,248,0.14)" />
            <stop offset="1" stopColor="rgba(0,0,0,0)" />
          </linearGradient>
          <filter id="pulseGlow" x="-20%" y="-40%" width="140%" height="180%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feColorMatrix
              in="blur"
              type="matrix"
              values="
                1 0 0 0 0
                0 1 0 0 0
                0 0 1 0 0
                0 0 0 0.85 0"
              result="glow"
            />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {path ? (
          <>
            <path d={`${path} L ${width} ${height} L 0 ${height} Z`} fill="url(#pulseFill)" opacity={0.9} />
            <path
              d={path}
              fill="none"
              stroke="url(#pulseStroke)"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#pulseGlow)"
              className="pulse-stroke"
            />
          </>
        ) : null}
      </svg>

      <style jsx>{`
        .pulse-stroke {
          stroke-dasharray: 22 10;
          animation: dash 6.5s linear infinite;
        }
        @keyframes dash {
          from {
            stroke-dashoffset: 0;
          }
          to {
            stroke-dashoffset: -220;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .pulse-stroke {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}

