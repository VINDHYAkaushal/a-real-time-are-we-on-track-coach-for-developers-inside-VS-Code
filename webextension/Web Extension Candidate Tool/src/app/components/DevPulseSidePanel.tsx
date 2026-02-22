import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import { ScrollArea } from './ui/scroll-area';
import { 
  X, 
  CheckCircle2, 
  AlertTriangle, 
  TrendingUp, 
  GitCommit, 
  GitPullRequest,
  Code2,
  Users,
  ExternalLink,
  Copy,
  Calendar,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface DevPulseSidePanelProps {
  isOpen: boolean;
  onClose: () => void;
  hoveredClaim: string | null;
}

export function DevPulseSidePanel({ isOpen, onClose, hoveredClaim }: DevPulseSidePanelProps) {
  const claimEvidence = {
    'senior-engineer': {
      verified: true,
      title: 'Senior Software Engineer with 5+ years',
      evidence: [
        'Account age: 6.2 years (created Jan 2019)',
        '2,847 commits across 47 repositories',
        'Contributed to 12 production-grade projects',
        'Consistent activity pattern since 2019'
      ]
    },
    'react-expert': {
      verified: true,
      title: 'Expert in React and TypeScript',
      evidence: [
        'Primary language: TypeScript (68% of code)',
        '23 React-based repositories',
        'Contributed to React ecosystem libraries',
        'Advanced patterns: hooks, context, suspense'
      ]
    },
    'open-source': {
      verified: true,
      title: 'Active open-source contributor',
      evidence: [
        '847 contributions to external projects',
        'Maintainer of 3 libraries (2.1k+ stars total)',
        '156 merged PRs in popular repositories',
        'Regular code reviews and mentorship'
      ]
    },
    'team-lead': {
      verified: true,
      title: 'Led a team of 8 engineers',
      evidence: [
        'Code review activity: 340+ PRs reviewed',
        'Mentoring patterns visible in PR comments',
        'Architectural decisions documented',
        'Cross-repo coordination visible'
      ]
    },
    'scalability': {
      verified: false,
      title: 'Built systems handling 10M+ requests/day',
      evidence: [
        'No public performance metrics found',
        'Infrastructure code suggests scale capability',
        'Best practice patterns for distributed systems',
        '⚠️ Cannot verify specific traffic numbers'
      ],
      flag: 'Traffic volume claim not verifiable from public repos. Consider asking in interview.'
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/20 z-40"
            onClick={onClose}
          />

          {/* Side Panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed right-0 top-0 bottom-0 w-[480px] bg-white shadow-2xl z-50 flex flex-col"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-white rounded flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5 text-blue-600" />
                  </div>
                  <h2 className="font-semibold text-white text-lg">DevPulse Analysis</h2>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="text-white hover:bg-white/20 -mr-2"
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>
              <p className="text-sm text-blue-100">
                github.com/sarahchen
              </p>
            </div>

            {/* Scrollable Content */}
            <ScrollArea className="flex-1">
              <div className="p-6 space-y-6">
                {/* Summary Card */}
                <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-lg p-4 border border-blue-100">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-gray-900">Verification Summary</h3>
                    <Badge className="bg-green-600">High Confidence</Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-1">
                        <CheckCircle2 className="w-4 h-4 text-green-600" />
                        <span className="text-xs font-medium text-gray-600">Claims Verified</span>
                      </div>
                      <p className="text-2xl font-bold text-gray-900">4/5</p>
                    </div>
                    <div className="bg-white rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-1">
                        <AlertTriangle className="w-4 h-4 text-amber-500" />
                        <span className="text-xs font-medium text-gray-600">Flags</span>
                      </div>
                      <p className="text-2xl font-bold text-gray-900">1</p>
                    </div>
                  </div>
                </div>

                {/* Activity Metrics */}
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <Activity className="w-4 h-4" />
                    Activity Metrics
                  </h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-blue-600" />
                        <span className="text-sm font-medium text-gray-700">Last Active</span>
                      </div>
                      <span className="text-sm font-semibold text-gray-900">3 days ago</span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-green-600" />
                        <span className="text-sm font-medium text-gray-700">Active Weeks (6mo)</span>
                      </div>
                      <span className="text-sm font-semibold text-gray-900">18/26 weeks</span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-2">
                        <GitCommit className="w-4 h-4 text-purple-600" />
                        <span className="text-sm font-medium text-gray-700">Total Commits</span>
                      </div>
                      <span className="text-sm font-semibold text-gray-900">2,847</span>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Language Breakdown */}
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <Code2 className="w-4 h-4" />
                    Language Mix
                  </h3>
                  <div className="space-y-2">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm text-gray-700">TypeScript</span>
                        <span className="text-sm font-semibold text-gray-900">68%</span>
                      </div>
                      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-600" style={{ width: '68%' }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm text-gray-700">JavaScript</span>
                        <span className="text-sm font-semibold text-gray-900">22%</span>
                      </div>
                      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div className="h-full bg-yellow-500" style={{ width: '22%' }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm text-gray-700">Python</span>
                        <span className="text-sm font-semibold text-gray-900">7%</span>
                      </div>
                      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div className="h-full bg-green-600" style={{ width: '7%' }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm text-gray-700">Other</span>
                        <span className="text-sm font-semibold text-gray-900">3%</span>
                      </div>
                      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div className="h-full bg-gray-400" style={{ width: '3%' }} />
                      </div>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Contribution Stats */}
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <GitPullRequest className="w-4 h-4" />
                    Contribution Stats
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-blue-50 rounded-lg border border-blue-100">
                      <p className="text-xs text-gray-600 mb-1">Pull Requests</p>
                      <p className="text-xl font-bold text-gray-900">340+</p>
                      <p className="text-xs text-gray-500 mt-1">reviewed</p>
                    </div>
                    <div className="p-3 bg-green-50 rounded-lg border border-green-100">
                      <p className="text-xs text-gray-600 mb-1">Merged PRs</p>
                      <p className="text-xl font-bold text-gray-900">156</p>
                      <p className="text-xs text-gray-500 mt-1">in OSS projects</p>
                    </div>
                    <div className="p-3 bg-purple-50 rounded-lg border border-purple-100">
                      <p className="text-xs text-gray-600 mb-1">Repositories</p>
                      <p className="text-xl font-bold text-gray-900">47</p>
                      <p className="text-xs text-gray-500 mt-1">contributed to</p>
                    </div>
                    <div className="p-3 bg-amber-50 rounded-lg border border-amber-100">
                      <p className="text-xs text-gray-600 mb-1">Maintainer</p>
                      <p className="text-xl font-bold text-gray-900">3</p>
                      <p className="text-xs text-gray-500 mt-1">libraries (2.1k★)</p>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Claim Evidence */}
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3">
                    Evidence & Verification
                    {hoveredClaim && (
                      <span className="text-sm font-normal text-blue-600 ml-2">
                        (hover over underlined claims)
                      </span>
                    )}
                  </h3>
                  <div className="space-y-3">
                    {Object.entries(claimEvidence).map(([key, data]) => {
                      const isHighlighted = hoveredClaim === key;
                      return (
                        <motion.div
                          key={key}
                          animate={{
                            scale: isHighlighted ? 1.02 : 1,
                            backgroundColor: isHighlighted 
                              ? (data.verified ? '#f0fdf4' : '#fef3c7')
                              : '#ffffff'
                          }}
                          className={`p-4 rounded-lg border-2 transition-colors ${
                            isHighlighted 
                              ? (data.verified ? 'border-green-300' : 'border-amber-300')
                              : 'border-gray-200'
                          }`}
                        >
                          <div className="flex items-start gap-2 mb-2">
                            {data.verified ? (
                              <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                            ) : (
                              <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                            )}
                            <div className="flex-1">
                              <p className="text-sm font-semibold text-gray-900 leading-tight">
                                {data.title}
                              </p>
                              {data.verified ? (
                                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs mt-1">
                                  Verified
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-xs mt-1">
                                  Unverified
                                </Badge>
                              )}
                            </div>
                          </div>
                          <ul className="space-y-1 ml-7">
                            {data.evidence.map((item, idx) => (
                              <li key={idx} className="text-xs text-gray-600 leading-relaxed">
                                • {item}
                              </li>
                            ))}
                          </ul>
                          {data.flag && (
                            <div className="mt-2 ml-7 p-2 bg-amber-50 rounded border border-amber-200">
                              <p className="text-xs text-amber-800 leading-relaxed">
                                <strong>⚠️ Flag:</strong> {data.flag}
                              </p>
                            </div>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                </div>

                {/* Team Signals */}
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    Team & Collaboration Signals
                  </h3>
                  <div className="space-y-2 text-sm text-gray-700">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                      <p>Strong mentorship patterns in code reviews</p>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                      <p>Detailed PR descriptions and documentation</p>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                      <p>Collaborative decision-making in discussions</p>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                      <p>Active in community support and issue triage</p>
                    </div>
                  </div>
                </div>
              </div>
            </ScrollArea>

            {/* Footer Actions */}
            <div className="border-t border-gray-200 p-4 bg-gray-50 space-y-2">
              <Button className="w-full bg-blue-600 hover:bg-blue-700">
                <ExternalLink className="w-4 h-4 mr-2" />
                Add to Sploink
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1">
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Open Full Profile
                </Button>
                <Button variant="outline" className="flex-1">
                  <Copy className="w-4 h-4 mr-2" />
                  Copy Summary
                </Button>
              </div>
              <p className="text-xs text-gray-500 text-center pt-2">
                Analysis generated by DevPulse extension
              </p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
