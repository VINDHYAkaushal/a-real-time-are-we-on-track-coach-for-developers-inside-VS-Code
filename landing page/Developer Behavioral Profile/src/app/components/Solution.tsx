import { FileText, BarChart3, Activity, Share2, Eye } from 'lucide-react';

const features = [
  {
    icon: FileText,
    text: 'A structured behavioral profile'
  },
  {
    icon: BarChart3,
    text: 'A BuildScore'
  },
  {
    icon: Activity,
    text: 'Visualized depth & consistency'
  },
  {
    icon: Share2,
    text: 'A shareable card'
  },
  {
    icon: Eye,
    text: 'A recruiter-ready view'
  }
];

export function Solution() {
  return (
    <section className="px-6 py-24 border-t border-gray-900">
      <div className="mx-auto max-w-5xl">
        <h3 className="text-3xl md:text-4xl font-bold mb-12">
          Sploink turns your GitHub activity into:
        </h3>
        
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feature, index) => (
            <div
              key={index}
              className="flex items-start gap-4 p-6 rounded-lg border border-gray-800 bg-gray-950/50 hover:border-gray-700 transition-colors"
            >
              <feature.icon className="w-5 h-5 text-gray-400 mt-0.5 flex-shrink-0" />
              <p className="text-lg text-gray-300">{feature.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
