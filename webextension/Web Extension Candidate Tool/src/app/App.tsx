import { useState } from 'react';
import { LeverCandidatePage } from './components/LeverCandidatePage';
import { DevPulseOverlay } from './components/DevPulseOverlay';
import { DevPulseSidePanel } from './components/DevPulseSidePanel';

function App() {
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [hoveredClaim, setHoveredClaim] = useState<string | null>(null);

  return (
    <div className="relative min-h-screen bg-gray-50">
      {/* Mock Lever ATS Interface */}
      <LeverCandidatePage 
        onClaimHover={setHoveredClaim}
        hoveredClaim={hoveredClaim}
      />
      
      {/* DevPulse Extension Overlay */}
      <DevPulseOverlay 
        onExpand={() => setIsPanelOpen(true)}
      />
      
      {/* DevPulse Side Panel */}
      <DevPulseSidePanel 
        isOpen={isPanelOpen}
        onClose={() => setIsPanelOpen(false)}
        hoveredClaim={hoveredClaim}
      />
    </div>
  );
}

export default App;
