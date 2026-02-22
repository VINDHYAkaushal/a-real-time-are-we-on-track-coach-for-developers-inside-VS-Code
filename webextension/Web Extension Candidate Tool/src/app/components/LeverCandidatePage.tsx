import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Mail, Linkedin, Github, MapPin, Briefcase } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from './ui/popover';
import { CheckCircle2, AlertTriangle } from 'lucide-react';

interface LeverCandidatePageProps {
  onClaimHover: (claim: string | null) => void;
  hoveredClaim: string | null;
}

export function LeverCandidatePage({ onClaimHover, hoveredClaim }: LeverCandidatePageProps) {
  const claims = {
    'senior-engineer': {
      text: 'Senior Software Engineer with 5+ years experience',
      verified: true,
      evidence: [
        'Account age: 6.2 years (created Jan 2019)',
        '2,847 commits across 47 repositories',
        'Contributed to 12 production-grade projects',
        'Consistent activity pattern since 2019'
      ]
    },
    'react-expert': {
      text: 'Expert in React and TypeScript',
      verified: true,
      evidence: [
        'Primary language: TypeScript (68% of code)',
        '23 React-based repositories',
        'Contributed to React ecosystem libraries',
        'Advanced patterns: hooks, context, suspense'
      ]
    },
    'open-source': {
      text: 'Active open-source contributor',
      verified: true,
      evidence: [
        '847 contributions to external projects',
        'Maintainer of 3 libraries (2.1k+ stars total)',
        '156 merged PRs in popular repositories',
        'Regular code reviews and mentorship'
      ]
    },
    'team-lead': {
      text: 'Led a team of 8 engineers',
      verified: true,
      evidence: [
        'Code review activity: 340+ PRs reviewed',
        'Mentoring patterns visible in PR comments',
        'Architectural decisions documented',
        'Cross-repo coordination visible'
      ]
    },
    'scalability': {
      text: 'Built systems handling 10M+ requests/day',
      verified: false,
      evidence: [
        'No public performance metrics found',
        'Infrastructure code suggests scale capability',
        'Best practice patterns for distributed systems',
        '⚠️ Cannot verify specific traffic numbers'
      ],
      flag: 'Traffic volume claim not verifiable from public repos. Consider asking in interview.'
    }
  };

  const getClaimStyle = (claimId: string, verified: boolean) => {
    const baseStyle = 'cursor-help transition-all duration-200';
    
    if (verified) {
      return `${baseStyle} border-b-2 border-green-400 border-dotted hover:border-green-500 hover:bg-green-50`;
    } else {
      return `${baseStyle} border-b-2 border-amber-400 border-dotted hover:border-amber-500 hover:bg-amber-50`;
    }
  };

  const ClaimWithEvidence = ({ claimId }: { claimId: keyof typeof claims }) => {
    const claim = claims[claimId];
    
    return (
      <Popover>
        <PopoverTrigger asChild>
          <span 
            className={getClaimStyle(claimId, claim.verified)}
            onMouseEnter={() => onClaimHover(claimId)}
            onMouseLeave={() => onClaimHover(null)}
          >
            {claim.text}
          </span>
        </PopoverTrigger>
        <PopoverContent className="w-80" side="top" align="start">
          <div className="space-y-3">
            <div className="flex items-start gap-2">
              {claim.verified ? (
                <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-sm font-semibold text-gray-900 leading-tight mb-2">
                  {claim.text}
                </p>
                {claim.verified ? (
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs">
                    ✓ Verified by DevPulse
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-xs">
                    ⚠ Unverified
                  </Badge>
                )}
              </div>
            </div>
            
            <div className="space-y-1">
              <p className="text-xs font-semibold text-gray-700">Evidence:</p>
              <ul className="space-y-1">
                {claim.evidence.map((item, idx) => (
                  <li key={idx} className="text-xs text-gray-600 leading-relaxed pl-2">
                    • {item}
                  </li>
                ))}
              </ul>
            </div>
            
            {claim.flag && (
              <div className="p-2 bg-amber-50 rounded border border-amber-200">
                <p className="text-xs text-amber-800 leading-relaxed">
                  <strong>⚠️ Flag:</strong> {claim.flag}
                </p>
              </div>
            )}
          </div>
        </PopoverContent>
      </Popover>
    );
  };

  return (
    <div className="w-full h-screen overflow-auto pb-24">
      {/* Lever Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-10">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <div className="flex items-center gap-4">
            <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
              <rect width="32" height="32" rx="6" fill="#2D3648"/>
              <path d="M9 12h14M9 16h14M9 20h8" stroke="white" strokeWidth="2" strokeLinecap="round"/>
            </svg>
            <div className="text-sm text-gray-600">
              <span className="text-gray-400">Candidates /</span> Sarah Chen
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm">
              Archive
            </Button>
            <Button variant="outline" size="sm">
              Move to Stage
            </Button>
            <Button size="sm" className="bg-blue-600 hover:bg-blue-700">
              Schedule Interview
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-6">
        <div className="grid grid-cols-3 gap-6">
          {/* Left Sidebar */}
          <div className="col-span-1 space-y-4">
            {/* Candidate Info Card */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white text-xl font-semibold">
                  SC
                </div>
                <div className="flex-1">
                  <h2 className="text-xl font-semibold text-gray-900">Sarah Chen</h2>
                  <p className="text-sm text-gray-600">Applied 2 days ago</p>
                </div>
              </div>

              <div className="space-y-3 mb-4">
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <Mail className="w-4 h-4 text-gray-400" />
                  sarah.chen@email.com
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <MapPin className="w-4 h-4 text-gray-400" />
                  San Francisco, CA
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <Briefcase className="w-4 h-4 text-gray-400" />
                  Currently at TechCorp
                </div>
              </div>

              <div className="space-y-2 pt-4 border-t border-gray-200">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Links</p>
                <a 
                  href="#" 
                  className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700"
                  data-github-profile="true"
                  data-github-username="sarahchen"
                >
                  <Github className="w-4 h-4" />
                  github.com/sarahchen
                </a>
                <a href="#" className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700">
                  <Linkedin className="w-4 h-4" />
                  linkedin.com/in/sarahchen
                </a>
              </div>
            </div>

            {/* Pipeline Status */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="font-semibold text-gray-900 mb-3">Pipeline</h3>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Stage</span>
                  <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                    Phone Screen
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Owner</span>
                  <span className="text-sm font-medium text-gray-900">Alex Rivera</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Source</span>
                  <span className="text-sm text-gray-700">LinkedIn</span>
                </div>
              </div>
            </div>

            {/* Tags */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="font-semibold text-gray-900 mb-3">Tags</h3>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">Frontend</Badge>
                <Badge variant="secondary">React</Badge>
                <Badge variant="secondary">Senior</Badge>
                <Badge variant="secondary">Strong Hire</Badge>
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="col-span-2 space-y-6">
            {/* Resume Section */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-gray-900">Resume</h3>
                <Button variant="outline" size="sm">
                  Download PDF
                </Button>
              </div>

              {/* Summary */}
              <div className="mb-6">
                <h4 className="font-semibold text-gray-900 mb-3">Summary</h4>
                <p className="text-sm text-gray-700 leading-relaxed">
                  <ClaimWithEvidence claimId="senior-engineer" />
                  building modern web applications. {' '}
                  <ClaimWithEvidence claimId="react-expert" />
                  with a track record of delivering high-quality, scalable solutions. {' '}
                  <ClaimWithEvidence claimId="open-source" />
                  with multiple popular libraries.
                </p>
              </div>

              {/* Experience */}
              <div className="space-y-6">
                <div>
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="font-semibold text-gray-900">Senior Software Engineer</h4>
                      <p className="text-sm text-gray-600">TechCorp · San Francisco, CA</p>
                    </div>
                    <span className="text-sm text-gray-500">2021 - Present</span>
                  </div>
                  <ul className="list-disc list-inside space-y-2 text-sm text-gray-700 ml-2">
                    <li>
                      <ClaimWithEvidence claimId="team-lead" />
                      in rebuilding the core platform using React and TypeScript
                    </li>
                    <li>
                      <ClaimWithEvidence claimId="scalability" />
                      improving performance by 40%
                    </li>
                    <li>Architected reusable component library used across 15+ product teams</li>
                    <li>Mentored junior engineers and conducted technical interviews</li>
                  </ul>
                </div>

                <div>
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="font-semibold text-gray-900">Software Engineer</h4>
                      <p className="text-sm text-gray-600">StartupXYZ · Remote</p>
                    </div>
                    <span className="text-sm text-gray-500">2019 - 2021</span>
                  </div>
                  <ul className="list-disc list-inside space-y-2 text-sm text-gray-700 ml-2">
                    <li>Developed customer-facing features using React, Redux, and GraphQL</li>
                    <li>Implemented CI/CD pipelines reducing deployment time by 60%</li>
                    <li>Collaborated with design team to create responsive, accessible interfaces</li>
                  </ul>
                </div>

                <div>
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="font-semibold text-gray-900">Junior Developer</h4>
                      <p className="text-sm text-gray-600">WebAgency · New York, NY</p>
                    </div>
                    <span className="text-sm text-gray-500">2018 - 2019</span>
                  </div>
                  <ul className="list-disc list-inside space-y-2 text-sm text-gray-700 ml-2">
                    <li>Built and maintained client websites using modern web technologies</li>
                    <li>Worked closely with senior developers to learn best practices</li>
                  </ul>
                </div>
              </div>

              {/* Skills */}
              <div className="mt-6 pt-6 border-t border-gray-200">
                <h4 className="font-semibold text-gray-900 mb-3">Skills</h4>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline">JavaScript</Badge>
                  <Badge variant="outline">TypeScript</Badge>
                  <Badge variant="outline">React</Badge>
                  <Badge variant="outline">Node.js</Badge>
                  <Badge variant="outline">GraphQL</Badge>
                  <Badge variant="outline">PostgreSQL</Badge>
                  <Badge variant="outline">AWS</Badge>
                  <Badge variant="outline">Docker</Badge>
                  <Badge variant="outline">Git</Badge>
                </div>
              </div>

              {/* Education */}
              <div className="mt-6 pt-6 border-t border-gray-200">
                <h4 className="font-semibold text-gray-900 mb-3">Education</h4>
                <div>
                  <p className="font-medium text-gray-900">BS Computer Science</p>
                  <p className="text-sm text-gray-600">University of California, Berkeley · 2014 - 2018</p>
                </div>
              </div>
            </div>

            {/* Interview Notes Section */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Interview Notes</h3>
              <div className="bg-gray-50 rounded p-4 text-sm text-gray-500 text-center">
                No notes yet. Click "Schedule Interview" to add feedback.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}