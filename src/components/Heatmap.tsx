"use client";

type Day = { date: string; count: number };

function intensity(count: number) {
  if (count <= 0) return 0;
  if (count <= 1) return 1;
  if (count <= 3) return 2;
  if (count <= 7) return 3;
  return 4;
}

const LEVELS: Record<number, string> = {
  0: "bg-white/5 border-white/10",
  1: "bg-white/10 border-white/10",
  2: "bg-white/20 border-white/10",
  3: "bg-white/35 border-white/10",
  4: "bg-white/60 border-white/10",
};

export function Heatmap(props: { days: Day[]; weeks?: number }) {
  const weeks = props.weeks ?? 26;
  const sliceDays = props.days.slice(-weeks * 7);

  // Display as columns (weeks) x rows (days of week). We don't have weekday alignment here,
  // but it still reads as a clean "consistency grid" in monochrome.
  const cols: Day[][] = [];
  for (let i = 0; i < sliceDays.length; i += 7) cols.push(sliceDays.slice(i, i + 7));

  return (
    <div className="flex gap-1">
      {cols.map((col, i) => (
        <div key={i} className="flex flex-col gap-1">
          {Array.from({ length: 7 }).map((_, j) => {
            const day = col[j];
            const lvl = intensity(day?.count ?? 0);
            return (
              <div
                key={j}
                title={day ? `${day.date}: ${day.count}` : ""}
                className={[
                  "h-2.5 w-2.5 rounded-sm border",
                  LEVELS[lvl] ?? LEVELS[0],
                ].join(" ")}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

