import { Clock, Users, MessageSquare, Zap } from 'lucide-react';

const benefits = [
  {
    icon: Zap,
    title: 'Scan candidates in seconds',
    description: 'Get instant behavioral insights without diving into repositories'
  },
  {
    icon: Users,
    title: 'Compare developer behavior side-by-side',
    description: 'Standardized metrics make it easy to evaluate multiple candidates'
  },
  {
    icon: MessageSquare,
    title: 'Ask an AI assistant about a candidate profile',
    description: 'Natural language queries about developer activity and patterns'
  },
  {
    icon: Clock,
    title: 'Compress 30 minutes into 15 seconds',
    description: 'No more manual GitHub scanning and interpretation'
  }
];

export function ForRecruiters() {
  return (
    <section className="px-6 py-24 border-t border-gray-900">
      <div className="mx-auto max-w-5xl">
        <div className="space-y-12">
          <div>
            <h3 className="text-3xl md:text-4xl font-bold mb-4">
              For Recruiters
            </h3>
            <p className="text-xl text-gray-400">
              Stop spending hours trying to understand GitHub profiles.
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-2">
            {benefits.map((benefit, index) => (
              <div key={index} className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-gray-900 border border-gray-800">
                    <benefit.icon className="w-5 h-5 text-gray-400" />
                  </div>
                  <h4 className="text-xl font-bold">{benefit.title}</h4>
                </div>
                <p className="text-gray-400 pl-11">{benefit.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}