type Props = {
  calendar: { date: string; count: number }[];
};

export function ContributionCalendar({ calendar }: Props) {
  // Group by weeks (7 days each)
  const weeks: { date: string; count: number }[][] = [];
  for (let i = 0; i < calendar.length; i += 7) {
    weeks.push(calendar.slice(i, i + 7));
  }

  const maxCount = Math.max(...calendar.map((d) => d.count), 1);

  const getIntensity = (count: number) => {
    if (count === 0) return 'bg-gray-900';
    const ratio = count / maxCount;
    if (ratio > 0.75) return 'bg-green-500';
    if (ratio > 0.5) return 'bg-green-600';
    if (ratio > 0.25) return 'bg-green-700';
    return 'bg-green-800';
  };

  return (
    <div className="rounded-xl border border-gray-800 bg-black p-6">
      <h3 className="text-lg font-bold mb-6">Contribution Activity (Last 90 Days)</h3>
      
      <div className="overflow-x-auto">
        <div className="inline-flex gap-1">
          {weeks.map((week, weekIdx) => (
            <div key={weekIdx} className="flex flex-col gap-1">
              {week.map((day, dayIdx) => (
                <div
                  key={day.date}
                  className={`w-3 h-3 rounded-sm ${getIntensity(day.count)} hover:ring-2 hover:ring-white hover:ring-offset-1 hover:ring-offset-black transition-all cursor-pointer`}
                  title={`${day.date}: ${day.count} contributions`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 mt-6 text-xs text-gray-500">
        <span>Less</span>
        <div className="flex gap-1">
          <div className="w-3 h-3 rounded-sm bg-gray-900" />
          <div className="w-3 h-3 rounded-sm bg-green-800" />
          <div className="w-3 h-3 rounded-sm bg-green-700" />
          <div className="w-3 h-3 rounded-sm bg-green-600" />
          <div className="w-3 h-3 rounded-sm bg-green-500" />
        </div>
        <span>More</span>
      </div>
    </div>
  );
}
