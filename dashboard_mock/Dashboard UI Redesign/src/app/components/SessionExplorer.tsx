import { useState } from 'react';
import { ChevronRight, Activity, TrendingDown, Clock } from 'lucide-react';

interface Session {
  id: string;
  repo: string;
  timestamp: string;
  tokensBaseline: number;
  tokensActual: number;
  retries: number;
  convergenceTime: string;
  thrashEvents: number;
  status: 'converged' | 'intervened' | 'failed';
}

export function SessionExplorer() {
  const [selectedSession, setSelectedSession] = useState<string | null>(null);

  // Mock session data
  const sessions: Session[] = [
    {
      id: 'ses_7xk2m',
      repo: 'api-gateway',
      timestamp: '2026-02-25 14:32',
      tokensBaseline: 15200,
      tokensActual: 10100,
      retries: 2,
      convergenceTime: '4.2min',
      thrashEvents: 1,
      status: 'intervened'
    },
    {
      id: 'ses_9pl4n',
      repo: 'user-service',
      timestamp: '2026-02-25 12:18',
      tokensBaseline: 12500,
      tokensActual: 8300,
      retries: 1,
      convergenceTime: '3.8min',
      thrashEvents: 0,
      status: 'converged'
    },
    {
      id: 'ses_3mn8q',
      repo: 'frontend-web',
      timestamp: '2026-02-25 09:45',
      tokensBaseline: 18500,
      tokensActual: 11800,
      retries: 3,
      convergenceTime: '5.7min',
      thrashEvents: 2,
      status: 'intervened'
    },
    {
      id: 'ses_5rt2w',
      repo: 'data-pipeline',
      timestamp: '2026-02-24 16:22',
      tokensBaseline: 9800,
      tokensActual: 7200,
      retries: 1,
      convergenceTime: '2.9min',
      thrashEvents: 0,
      status: 'converged'
    }
  ];

  const getStatusColor = (status: Session['status']) => {
    switch (status) {
      case 'converged': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
      case 'intervened': return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
      case 'failed': return 'bg-red-500/10 text-red-400 border-red-500/30';
    }
  };

  const calculateSavings = (session: Session) => {
    const saved = session.tokensBaseline - session.tokensActual;
    const percent = ((saved / session.tokensBaseline) * 100).toFixed(0);
    return { saved, percent };
  };

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight mb-1">Session Explorer</h2>
        <p className="text-sm text-[#888] font-mono">Drill down • Where trust is built</p>
      </div>

      <div className="bg-[#111] border border-[#222] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[#222]">
                <th className="text-left px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Session</th>
                <th className="text-left px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Repo</th>
                <th className="text-left px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Timestamp</th>
                <th className="text-right px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Tokens</th>
                <th className="text-right px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Saved</th>
                <th className="text-right px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Retries</th>
                <th className="text-right px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Time</th>
                <th className="text-left px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Status</th>
                <th className="px-6 py-4"></th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((session) => {
                const { saved, percent } = calculateSavings(session);
                return (
                  <tr 
                    key={session.id} 
                    className="border-b border-[#1a1a1a] hover:bg-[#1a1a1a]/50 transition-colors cursor-pointer"
                    onClick={() => setSelectedSession(session.id === selectedSession ? null : session.id)}
                  >
                    <td className="px-6 py-4">
                      <span className="font-mono text-sm text-emerald-400">{session.id}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm">{session.repo}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-[#888] font-mono">{session.timestamp}</span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="text-sm font-mono">
                        <span className="text-[#666] line-through">{session.tokensBaseline.toLocaleString()}</span>
                        <span className="ml-2 text-emerald-400">{session.tokensActual.toLocaleString()}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex flex-col items-end">
                        <span className="text-sm font-mono text-emerald-400">-{saved.toLocaleString()}</span>
                        <span className="text-xs text-[#666] font-mono">{percent}%</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="text-sm font-mono">{session.retries}</span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="text-sm font-mono">{session.convergenceTime}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-xs font-mono px-2 py-1 rounded border ${getStatusColor(session.status)}`}>
                        {session.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <ChevronRight className={`w-4 h-4 text-[#666] transition-transform ${selectedSession === session.id ? 'rotate-90' : ''}`} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {selectedSession && (
          <div className="border-t border-[#222] bg-[#0a0a0a] p-6">
            <SessionDetail session={sessions.find(s => s.id === selectedSession)!} />
          </div>
        )}
      </div>
    </section>
  );
}

function SessionDetail({ session }: { session: Session }) {
  // Mock timeline data
  const timeline = [
    { time: '0:00', event: 'Session started', type: 'info' },
    { time: '0:45', event: 'First convergence attempt', type: 'info' },
    { time: '1:23', event: 'Thrash detected: circular dependency loop', type: 'warning' },
    { time: '1:24', event: 'Intervention applied: context pruning', type: 'success' },
    { time: '2:18', event: 'Retry initiated', type: 'info' },
    { time: session.convergenceTime, event: 'Converged successfully', type: 'success' }
  ];

  const getEventColor = (type: string) => {
    switch (type) {
      case 'warning': return 'text-amber-400';
      case 'success': return 'text-emerald-400';
      default: return 'text-[#888]';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-8">
        <div className="flex-1 space-y-4">
          <h3 className="text-lg font-semibold mb-4">Session Timeline</h3>
          <div className="space-y-3">
            {timeline.map((item, index) => (
              <div key={index} className="flex items-start gap-3">
                <div className="w-16 text-xs font-mono text-[#666] flex-shrink-0">{item.time}</div>
                <div className={`flex-1 text-sm ${getEventColor(item.type)}`}>
                  {item.event}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="w-80 space-y-4">
          <div className="bg-[#111] border border-[#222] rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <TrendingDown className="w-4 h-4 text-emerald-400" />
              <h4 className="text-sm font-mono uppercase tracking-wider text-[#888]">Token Usage</h4>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-[#666]">Baseline estimate:</span>
                <span className="font-mono">{session.tokensBaseline.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#666]">Actual usage:</span>
                <span className="font-mono text-emerald-400">{session.tokensActual.toLocaleString()}</span>
              </div>
              <div className="pt-2 border-t border-[#222]">
                <div className="flex justify-between text-sm font-semibold">
                  <span>Saved:</span>
                  <span className="text-emerald-400 font-mono">
                    {(session.tokensBaseline - session.tokensActual).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#111] border border-[#222] rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-emerald-400" />
              <h4 className="text-sm font-mono uppercase tracking-wider text-[#888]">Efficiency</h4>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-[#666]">Retries:</span>
                <span className="font-mono">{session.retries}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#666]">Thrash events:</span>
                <span className="font-mono">{session.thrashEvents}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#666]">Convergence time:</span>
                <span className="font-mono">{session.convergenceTime}</span>
              </div>
            </div>
          </div>

          <div className="bg-[#111] border border-[#222] rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <Activity className="w-4 h-4 text-emerald-400" />
              <h4 className="text-sm font-mono uppercase tracking-wider text-[#888]">Interventions</h4>
            </div>
            <div className="space-y-2">
              <div className="text-xs bg-[#1a1a1a] rounded p-2 font-mono text-emerald-400">
                ✓ Context pruning applied at 1:24
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
