import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from 'recharts';

type Props = {
  subScores: {
    consistency: number;
    velocity: number;
    breadth: number;
    depth: number;
    community: number;
  };
};

const weights = {
  consistency: 30,
  velocity: 25,
  breadth: 20,
  depth: 15,
  community: 10,
};

export function SubScoresRadar({ subScores }: Props) {
  const data = [
    { subject: 'Consistency', value: subScores.consistency, weight: weights.consistency },
    { subject: 'Velocity', value: subScores.velocity, weight: weights.velocity },
    { subject: 'Breadth', value: subScores.breadth, weight: weights.breadth },
    { subject: 'Depth', value: subScores.depth, weight: weights.depth },
    { subject: 'Community', value: subScores.community, weight: weights.community },
  ];

  return (
    <div className="rounded-xl border border-gray-800 bg-black p-6">
      <h3 className="text-lg font-bold mb-6">Sub-Score Breakdown</h3>
      
      <ResponsiveContainer width="100%" height={300}>
        <RadarChart data={data}>
          <PolarGrid stroke="#374151" />
          <PolarAngleAxis
            dataKey="subject"
            tick={{ fill: '#9CA3AF', fontSize: 12 }}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 100]}
            tick={{ fill: '#6B7280', fontSize: 10 }}
          />
          <Radar
            name="Score"
            dataKey="value"
            stroke="#fff"
            fill="#fff"
            fillOpacity={0.3}
            strokeWidth={2}
          />
        </RadarChart>
      </ResponsiveContainer>

      <div className="mt-6 space-y-2">
        {data.map((item) => (
          <div key={item.subject} className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <span className="text-gray-400">{item.subject}</span>
              <span className="text-xs text-gray-600">({item.weight}%)</span>
            </div>
            <span className="font-mono font-bold">{item.value}/100</span>
          </div>
        ))}
      </div>
    </div>
  );
}
