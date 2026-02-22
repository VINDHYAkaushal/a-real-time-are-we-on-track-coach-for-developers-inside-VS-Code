const metrics = [
  {
    name: 'Consistency',
    weight: '30%',
    description: 'How regularly you contribute over time'
  },
  {
    name: 'Velocity',
    weight: '25%',
    description: 'Volume and pace of your development activity'
  },
  {
    name: 'Breadth',
    weight: '20%',
    description: 'Diversity of languages and technologies used'
  },
  {
    name: 'Depth',
    weight: '15%',
    description: 'Complexity and sophistication of your work'
  },
  {
    name: 'Collaboration',
    weight: '10%',
    description: 'Engagement with pull requests and code reviews'
  }
];

export function BuildScore() {
  return (
    <section className="px-6 py-24 border-t border-gray-900">
      <div className="mx-auto max-w-5xl">
        <div className="space-y-12">
          {/* Header */}
          <div>
            <h3 className="text-3xl md:text-4xl font-bold mb-6">
              What We Measure
            </h3>
            <div className="inline-block">
              <p className="text-xl text-gray-400 font-mono">BuildScore =</p>
            </div>
          </div>

          {/* Metrics Grid */}
          <div className="grid gap-4 md:grid-cols-2">
            {metrics.map((metric, index) => (
              <div
                key={index}
                className="p-6 rounded-lg border border-gray-800 bg-black hover:border-gray-700 transition-colors"
              >
                <div className="flex items-baseline justify-between mb-3">
                  <h4 className="text-xl font-bold uppercase tracking-wider text-gray-300">
                    {metric.name}
                  </h4>
                  <span className="text-lg font-mono text-gray-500">
                    {metric.weight}
                  </span>
                </div>
                <p className="text-gray-400">{metric.description}</p>
              </div>
            ))}
          </div>

          {/* Example Score Display */}
          <div className="mt-12 p-8 rounded-xl border border-gray-800 bg-gradient-to-br from-gray-950 to-black">
            <div className="flex items-end gap-4">
              <div>
                <p className="text-sm uppercase tracking-wider text-gray-500 mb-2">BuildScore</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-6xl font-bold">272</span>
                  <span className="text-2xl text-gray-600">/ 1000</span>
                </div>
              </div>
              <div className="ml-auto">
                <div className="px-4 py-2 rounded-lg border border-gray-700 bg-gray-900">
                  <p className="text-xs uppercase tracking-wider text-gray-500 mb-1">Tier</p>
                  <p className="text-2xl font-bold">C</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
