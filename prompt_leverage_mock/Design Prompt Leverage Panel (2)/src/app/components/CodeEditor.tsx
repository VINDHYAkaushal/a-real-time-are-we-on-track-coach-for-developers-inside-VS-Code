import React from 'react';

interface HighlightedLine {
  line: number;
  intensity: 'high' | 'medium' | 'low';
}

interface CodeEditorProps {
  fileName: string;
  showHighlights: boolean;
}

export function CodeEditor({ fileName, showHighlights }: CodeEditorProps) {
  // Mock code for uploadHandler.ts
  const codeLines = [
    "import { Request, Response } from 'express';",
    "import { validateFileType } from './validators';",
    "import { processImage } from './imageProcessor';",
    "",
    "export async function uploadHandler(req: Request, res: Response) {",
    "  const file = req.file;",
    "  ",
    "  if (!file) {",
    "    return res.status(400).json({ error: 'No file provided' });",
    "  }",
    "  ",
    "  // Validate file type",
    "  const isValid = validateFileType(file.mimetype);",
    "  if (!isValid) {",
    "    return res.status(400).json({ error: 'Invalid file type' });",
    "  }",
    "  ",
    "  // Check file size",
    "  if (file.size > 5 * 1024 * 1024) {",
    "    return res.status(400).json({ error: 'File too large' });",
    "  }",
    "  ",
    "  try {",
    "    const result = await processImage(file);",
    "    return res.json({ success: true, url: result.url });",
    "  } catch (error) {",
    "    return res.status(500).json({ error: 'Upload failed' });",
    "  }",
    "}",
  ];

  // High leverage lines with intensity
  const highlightedLines: HighlightedLine[] = [
    { line: 12, intensity: 'high' },    // validateFileType call
    { line: 13, intensity: 'high' },    // isValid check
    { line: 14, intensity: 'medium' },  // error response
    { line: 18, intensity: 'high' },    // file size check
    { line: 19, intensity: 'medium' },  // error response
    { line: 23, intensity: 'high' },    // processImage call
    { line: 24, intensity: 'low' },     // success response
  ];

  const getHighlightClass = (lineNumber: number) => {
    if (!showHighlights) return '';
    
    const highlight = highlightedLines.find(h => h.line === lineNumber);
    if (!highlight) return '';

    switch (highlight.intensity) {
      case 'high':
        return 'bg-emerald-500/30 border-l-2 border-emerald-400';
      case 'medium':
        return 'bg-emerald-500/20 border-l-2 border-emerald-500/60';
      case 'low':
        return 'bg-emerald-500/10 border-l-2 border-emerald-500/40';
      default:
        return '';
    }
  };

  const getIntensityLabel = (lineNumber: number) => {
    if (!showHighlights) return null;
    
    const highlight = highlightedLines.find(h => h.line === lineNumber);
    if (!highlight) return null;

    return (
      <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
        <div className={`w-1 h-1 rounded-full ${
          highlight.intensity === 'high' ? 'bg-emerald-400' :
          highlight.intensity === 'medium' ? 'bg-emerald-500/60' :
          'bg-emerald-500/40'
        }`} />
        <span className={`text-[9px] uppercase tracking-wider ${
          highlight.intensity === 'high' ? 'text-emerald-400' :
          highlight.intensity === 'medium' ? 'text-emerald-500/80' :
          'text-emerald-500/60'
        }`}>
          {highlight.intensity}
        </span>
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col bg-zinc-900 font-mono text-sm">
      {/* Editor Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-800 bg-zinc-950">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500/80" />
            <div className="w-3 h-3 rounded-full bg-amber-500/80" />
            <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
          </div>
          <span className="text-xs text-zinc-400 ml-2">{fileName}</span>
        </div>
        {showHighlights && (
          <div className="flex items-center gap-2">
            <div className="text-[9px] text-zinc-500 uppercase tracking-wider">
              High-leverage zones active
            </div>
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          </div>
        )}
      </div>

      {/* Line numbers and code */}
      <div className="flex-1 overflow-auto">
        <div className="flex">
          {/* Line numbers */}
          <div className="select-none bg-zinc-950 border-r border-zinc-800 px-3 py-4">
            {codeLines.map((_, idx) => (
              <div
                key={idx}
                className="text-zinc-600 text-xs leading-6 text-right"
                style={{ minWidth: '2ch' }}
              >
                {idx + 1}
              </div>
            ))}
          </div>

          {/* Code content */}
          <div className="flex-1 py-4 relative">
            {codeLines.map((line, idx) => (
              <div
                key={idx}
                className={`px-4 leading-6 text-xs transition-all duration-200 relative ${
                  getHighlightClass(idx + 1)
                }`}
              >
                <code className="text-zinc-300">
                  {line || '\u00A0'}
                </code>
                {getIntensityLabel(idx + 1)}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      {showHighlights && (
        <div className="px-4 py-2 border-t border-zinc-800 bg-zinc-950 flex items-center gap-4">
          <span className="text-[9px] text-zinc-600 uppercase tracking-wider">Intensity:</span>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span className="text-[9px] text-zinc-500">High</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500/60" />
            <span className="text-[9px] text-zinc-500">Medium</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500/40" />
            <span className="text-[9px] text-zinc-500">Low</span>
          </div>
        </div>
      )}
    </div>
  );
}
