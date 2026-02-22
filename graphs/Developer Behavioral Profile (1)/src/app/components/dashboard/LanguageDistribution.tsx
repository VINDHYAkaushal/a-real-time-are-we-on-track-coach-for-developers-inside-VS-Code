import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

type Props = {
  languages: { name: string; size: number; pct: number }[];
};

const COLORS = [
  '#3b82f6', // blue
  '#10b981', // green
  '#f59e0b', // amber
  '#ef4444', // red
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#6366f1', // indigo
];

export function LanguageDistribution({ languages }: Props) {
  const data = languages.map((lang) => ({
    name: lang.name,
    value: lang.pct,
    size: lang.size,
  }));

  return (
    <div className="rounded-xl border border-gray-800 bg-black p-6">
      <h3 className="text-lg font-bold mb-6">Language Distribution</h3>
      
      <ResponsiveContainer width="100%" height={250}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            labelLine={false}
            outerRadius={80}
            fill="#8884d8"
            dataKey="value"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: '#000',
              border: '1px solid #374151',
              borderRadius: '8px',
            }}
            formatter={(value: number) => `${value.toFixed(1)}%`}
          />
        </PieChart>
      </ResponsiveContainer>

      <div className="mt-6 space-y-2">
        {languages.map((lang, index) => (
          <div key={lang.name} className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: COLORS[index % COLORS.length] }}
              />
              <span className="text-gray-300">{lang.name}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-gray-500 text-xs">
                {(lang.size / 1000).toFixed(1)}kb
              </span>
              <span className="font-mono font-bold w-12 text-right">
                {lang.pct.toFixed(1)}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
