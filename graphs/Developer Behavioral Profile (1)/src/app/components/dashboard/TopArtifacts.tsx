import { Star, GitFork, ExternalLink } from 'lucide-react';

type Props = {
  artifacts: {
    name: string;
    url: string;
    description: string | null;
    stars: number;
    forks: number;
    primaryLanguage: string | null;
    tier: 'S' | 'A' | 'B' | 'C';
    score: number;
  }[];
};

const tierColors = {
  S: 'border-purple-500 bg-purple-500/10 text-purple-400',
  A: 'border-blue-500 bg-blue-500/10 text-blue-400',
  B: 'border-green-500 bg-green-500/10 text-green-400',
  C: 'border-gray-500 bg-gray-500/10 text-gray-400',
};

export function TopArtifacts({ artifacts }: Props) {
  return (
    <div className="rounded-xl border border-gray-800 bg-black p-6">
      <h3 className="text-lg font-bold mb-6">Top Artifacts</h3>
      
      <div className="space-y-4">
        {artifacts.map((artifact) => (
          <div
            key={artifact.name}
            className="p-4 rounded-lg border border-gray-800 bg-gray-950/50 hover:border-gray-700 transition-colors"
          >
            <div className="flex items-start justify-between mb-2">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <a
                    href={artifact.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-white hover:text-gray-300 transition-colors flex items-center gap-1"
                  >
                    {artifact.name}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  {artifact.primaryLanguage && (
                    <span className="text-xs text-gray-500 px-2 py-0.5 rounded-full border border-gray-700">
                      {artifact.primaryLanguage}
                    </span>
                  )}
                </div>
                {artifact.description && (
                  <p className="text-sm text-gray-400 line-clamp-2">
                    {artifact.description}
                  </p>
                )}
              </div>
              <div className={`ml-4 px-3 py-1 rounded border text-sm font-bold ${tierColors[artifact.tier]}`}>
                {artifact.tier}
              </div>
            </div>

            <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
              <div className="flex items-center gap-1">
                <Star className="w-4 h-4" />
                <span>{artifact.stars}</span>
              </div>
              <div className="flex items-center gap-1">
                <GitFork className="w-4 h-4" />
                <span>{artifact.forks}</span>
              </div>
              <div className="ml-auto">
                <span className="text-xs">Score: {artifact.score}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
