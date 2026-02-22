import { useState, useEffect } from 'react';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { CheckCircle2, AlertTriangle, TrendingUp, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface DevPulseOverlayProps {
  onExpand: () => void;
}

export function DevPulseOverlay({ onExpand }: DevPulseOverlayProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Simulate detection + API call
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, 1000);

    const loadTimer = setTimeout(() => {
      setIsLoading(false);
    }, 2500);

    return () => {
      clearTimeout(timer);
      clearTimeout(loadTimer);
    };
  }, []);

  if (!isVisible) return null;

  return (
    <div 
      className="fixed bottom-6 right-6 z-50"
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}
    >
      <AnimatePresence mode="wait">
        {!isExpanded ? (
          // Minimized Badge
          <motion.div
            key="minimized"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-full shadow-lg px-4 py-2 cursor-pointer hover:shadow-xl transition-shadow"
          >
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 bg-white rounded-full flex items-center justify-center">
                <CheckCircle2 className="w-3 h-3 text-blue-600" />
              </div>
              <span className="font-semibold text-white text-sm">DevPulse</span>
              <Badge variant="secondary" className="bg-white/20 text-white border-0 text-xs px-1.5 py-0">
                4/5
              </Badge>
            </div>
          </motion.div>
        ) : (
          // Expanded Card
          <motion.div
            key="expanded"
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: "spring", damping: 20, stiffness: 300 }}
            className="bg-white rounded-lg shadow-2xl border border-gray-200 w-80 overflow-hidden"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 bg-white rounded flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4 text-blue-600" />
                </div>
                <span className="font-semibold text-white text-sm">DevPulse</span>
              </div>
              <Badge variant="secondary" className="bg-white/20 text-white border-0 text-xs">
                Extension
              </Badge>
            </div>

            {/* Content */}
            {isLoading ? (
              <div className="p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                  Analyzing GitHub activity...
                </div>
                <div className="space-y-2">
                  <div className="h-4 bg-gray-200 rounded animate-pulse w-3/4" />
                  <div className="h-4 bg-gray-200 rounded animate-pulse w-1/2" />
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-4">
                {/* Quick Stats */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-gray-900">Verified Claims</span>
                    <div className="flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4 text-green-600" />
                      <span className="text-sm font-semibold text-green-700">4/5</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-600">Confidence:</span>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs">
                      High
                    </Badge>
                  </div>
                </div>

                {/* Activity Metrics */}
                <div className="grid grid-cols-2 gap-3 py-3 border-t border-gray-100">
                  <div>
                    <div className="flex items-center gap-1 mb-1">
                      <TrendingUp className="w-3 h-3 text-blue-600" />
                      <span className="text-xs font-medium text-gray-600">Recency</span>
                    </div>
                    <p className="text-sm font-semibold text-gray-900">Active 3d ago</p>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 mb-1">
                      <CheckCircle2 className="w-3 h-3 text-green-600" />
                      <span className="text-xs font-medium text-gray-600">Consistency</span>
                    </div>
                    <p className="text-sm font-semibold text-gray-900">18/26 weeks</p>
                  </div>
                </div>

                {/* Flags */}
                <div className="pt-3 border-t border-gray-100">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <span className="text-sm font-semibold text-gray-900">Flags</span>
                    <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-xs">
                      1
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    "10M+ requests/day" claim not verifiable from public repos
                  </p>
                </div>

                {/* Actions */}
                <div className="flex gap-2 pt-3 border-t border-gray-100">
                  <Button 
                    size="sm" 
                    className="flex-1 bg-blue-600 hover:bg-blue-700"
                    onClick={onExpand}
                  >
                    View Details
                  </Button>
                  <Button 
                    size="sm" 
                    variant="outline"
                    className="flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Add to Sploink
                  </Button>
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="bg-gray-50 px-4 py-2 text-xs text-gray-500 text-center border-t border-gray-100">
              Powered by DevPulse • github.com/sarahchen
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}