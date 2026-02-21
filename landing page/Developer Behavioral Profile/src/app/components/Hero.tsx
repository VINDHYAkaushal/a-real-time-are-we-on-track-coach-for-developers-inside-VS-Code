import { Github } from 'lucide-react';

export function Hero() {
  return (
    <section className="relative px-6 py-24 md:py-32">
      <div className="mx-auto max-w-5xl">
        {/* Logo/Brand */}
        <div className="mb-12">
          <h1 className="text-2xl font-mono tracking-tight text-white">
            Sploink
          </h1>
          <p className="text-sm text-gray-500 mt-1">Developer Behavioral Intelligence</p>
        </div>

        {/* Main Headline */}
        <div className="space-y-6">
          <h2 className="text-5xl md:text-7xl font-bold leading-tight tracking-tight">
            Stop Letting Your Resume
            <br />
            Hide Your Real Skill.
          </h2>
          
          <p className="text-xl md:text-2xl text-gray-400 max-w-3xl">
            Sploink analyzes your GitHub and creates a behavioral builder profile 
            recruiters can understand in 15 seconds.
          </p>

          {/* CTA */}
          <div className="pt-8">
            <div className="flex flex-col sm:flex-row gap-4">
              <button className="group relative inline-flex items-center justify-center gap-3 bg-white text-black px-8 py-4 rounded-lg font-medium hover:bg-gray-100 transition-colors">
                <Github className="w-5 h-5" />
                <span>Create My Builder Card</span>
              </button>
              <button className="group relative inline-flex items-center justify-center gap-3 bg-transparent text-white border border-gray-700 px-8 py-4 rounded-lg font-medium hover:border-gray-500 transition-colors">
                <span>I&apos;m a Recruiter</span>
              </button>
            </div>
            <p className="text-sm text-gray-500 mt-3">Sign in with GitHub</p>
          </div>
        </div>
      </div>
    </section>
  );
}