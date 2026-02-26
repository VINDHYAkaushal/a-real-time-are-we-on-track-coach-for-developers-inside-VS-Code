import { PromptLeveragePanel } from './components/PromptLeveragePanel';
import { CodeEditor } from './components/CodeEditor';
import { useState } from 'react';

export default function App() {
  const [showHotspot, setShowHotspot] = useState(false);

  return (
    <div className="flex h-screen bg-zinc-900">
      {/* Main Content Area - Simulated Editor */}
      <div className="flex-1">
        {showHotspot ? (
          <CodeEditor fileName="uploadHandler.ts" showHighlights={true} />
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <h1 className="text-2xl font-medium text-zinc-100 mb-2">VS Code Editor Simulation</h1>
              <p className="text-sm text-zinc-500">
                Instrument panel on the right
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Prompt Leverage Panel */}
      <PromptLeveragePanel onNavigationModeChange={setShowHotspot} />
    </div>
  );
}