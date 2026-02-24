"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronRight as ChevronRightIcon,
  FileCode,
} from "lucide-react"

type LeverageState = "stable" | "drifting" | "looping"
type TabType = "progress" | "statistics"

type TreeNode = {
  name: string
  active?: boolean
  flagged?: boolean
  children?: TreeNode[]
}

type HighLeverageArea = {
  fileName: string
  reason: string
}

type LocalGoal = {
  name: string
  progress: number
  timeSpent: string
  promptCount: number
  filesModified: number
  leverageTrend: number[]
}

type HighlightedLine = {
  line: number
  intensity: "high" | "medium" | "low"
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

function MiniButton(props: {
  children: React.ReactNode
  variant?: "outline" | "ghost" | "primary"
  onClick?: () => void
  className?: string
  type?: "button" | "submit"
  disabled?: boolean
}) {
  const variant = props.variant ?? "outline"
  const base =
    "inline-flex items-center justify-center rounded border px-3 py-1.5 font-mono text-[11px] transition-colors disabled:opacity-60"
  const styles =
    variant === "primary"
      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15 hover:border-emerald-500/60"
      : variant === "ghost"
        ? "border-transparent bg-transparent text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/40"
        : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-900/80 hover:border-emerald-500/30"
  return (
    <button
      type={props.type ?? "button"}
      onClick={props.onClick}
      className={[base, styles, props.className ?? ""].join(" ")}
      disabled={props.disabled}
    >
      {props.children}
    </button>
  )
}

function getHighlightClass(intensity: HighlightedLine["intensity"]) {
  if (intensity === "high") return "bg-emerald-500/25 border-l-2 border-emerald-400"
  if (intensity === "medium") return "bg-emerald-500/15 border-l-2 border-emerald-500/60"
  return "bg-emerald-500/10 border-l-2 border-emerald-500/40"
}

function CodeEditorMock(props: { fileName: string; showHighlights: boolean }) {
  const codeLines = useMemo(
    () => [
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
    ],
    [],
  )

  const highlighted: HighlightedLine[] = useMemo(
    () => [
      { line: 12, intensity: "high" },
      { line: 13, intensity: "high" },
      { line: 14, intensity: "medium" },
      { line: 18, intensity: "high" },
      { line: 19, intensity: "medium" },
      { line: 23, intensity: "high" },
      { line: 24, intensity: "low" },
    ],
    [],
  )

  const intensityByLine = useMemo(() => {
    const m = new Map<number, HighlightedLine["intensity"]>()
    for (const h of highlighted) m.set(h.line, h.intensity)
    return m
  }, [highlighted])

  return (
    <div className="h-full flex flex-col bg-zinc-900 font-mono text-sm rounded-l-xl overflow-hidden border border-zinc-800/80">
      <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-800 bg-zinc-950">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500/70" />
            <div className="w-3 h-3 rounded-full bg-amber-500/70" />
            <div className="w-3 h-3 rounded-full bg-emerald-500/70" />
          </div>
          <span className="text-xs text-zinc-400 ml-2">{props.fileName}</span>
        </div>
        {props.showHighlights ? (
          <div className="flex items-center gap-2">
            <div className="text-[9px] text-zinc-500 uppercase tracking-wider">
              High-leverage zones active
            </div>
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          </div>
        ) : null}
      </div>

      <div className="flex-1 overflow-auto">
        <div className="flex">
          <div className="select-none bg-zinc-950 border-r border-zinc-800 px-3 py-4">
            {codeLines.map((_, idx) => (
              <div key={idx} className="text-zinc-600 text-xs leading-6 text-right" style={{ minWidth: "2ch" }}>
                {idx + 1}
              </div>
            ))}
          </div>

          <div className="flex-1 py-4 relative">
            {codeLines.map((line, idx) => {
              const lineNo = idx + 1
              const intensity = props.showHighlights ? intensityByLine.get(lineNo) : null
              return (
                <div
                  key={idx}
                  className={[
                    "px-4 leading-6 text-xs transition-all duration-200 relative",
                    intensity ? getHighlightClass(intensity) : "",
                  ].join(" ")}
                >
                  <code className="text-zinc-300">{line || "\u00A0"}</code>
                  {intensity ? (
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                      <div
                        className={[
                          "w-1 h-1 rounded-full",
                          intensity === "high"
                            ? "bg-emerald-400"
                            : intensity === "medium"
                              ? "bg-emerald-500/60"
                              : "bg-emerald-500/40",
                        ].join(" ")}
                      />
                      <span
                        className={[
                          "text-[9px] uppercase tracking-wider",
                          intensity === "high"
                            ? "text-emerald-400"
                            : intensity === "medium"
                              ? "text-emerald-500/80"
                              : "text-emerald-500/60",
                        ].join(" ")}
                      >
                        {intensity}
                      </span>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

function PromptLeveragePanelMock(props: { onNavigationModeChange: (nav: boolean) => void }) {
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [leverageState] = useState<LeverageState>("drifting")
  const [showIntervention, setShowIntervention] = useState(true)
  const [navigationMode, setNavigationMode] = useState(false)
  const [promptInput, setPromptInput] = useState("")
  const [currentResponse, setCurrentResponse] = useState("")
  const [leveragePercentage] = useState(78)
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set(["DevPulse App", "Extension"]))
  const [activeTab, setActiveTab] = useState<TabType>("progress")
  const [currentGoalIndex, setCurrentGoalIndex] = useState(0)

  const localGoals: LocalGoal[] = [
    {
      name: "Connect + mint token",
      progress: 80,
      timeSpent: "6m",
      promptCount: 2,
      filesModified: 0,
      leverageTrend: [35, 52, 63, 71, 78, 80, 82],
    },
    {
      name: "Ship a focused fix",
      progress: 55,
      timeSpent: "18m",
      promptCount: 7,
      filesModified: 3,
      leverageTrend: [22, 30, 44, 50, 54, 55, 56],
    },
    {
      name: "Exit a loop",
      progress: 30,
      timeSpent: "8m",
      promptCount: 5,
      filesModified: 2,
      leverageTrend: [10, 14, 18, 22, 23, 24, 30],
    },
  ]

  const currentLocalGoal = localGoals[currentGoalIndex]

  const projectTree: TreeNode[] = [
    {
      name: "DevPulse App",
      children: [
        { name: "Landing" },
        { name: "Profile" },
        { name: "Docs" },
        {
          name: "Extension",
          active: true,
          children: [
            { name: "Token mint", flagged: true },
            { name: "HUD panel" },
            { name: "Leverage chart" },
          ],
        },
      ],
    },
  ]

  const highLeverageAreas: HighLeverageArea[] = [
    { fileName: "Prompt Leverage: Open HUD", reason: "Keep leverage visible while you code" },
    { fileName: "Investigate loop", reason: "Jump to high-churn files and reduce cost" },
    { fileName: "Next best step", reason: "Turn drifting into one concrete action" },
  ]

  const currentColor =
    leverageState === "stable" ? "bg-emerald-500" : leverageState === "drifting" ? "bg-amber-500" : "bg-red-500"

  function toggleNode(nodeName: string) {
    const next = new Set(expandedNodes)
    if (next.has(nodeName)) next.delete(nodeName)
    else next.add(nodeName)
    setExpandedNodes(next)
  }

  function renderTreeNode(node: TreeNode, depth = 0): React.ReactNode {
    const hasChildren = !!node.children?.length
    const isExpanded = expandedNodes.has(node.name)
    return (
      <div key={`${node.name}-${depth}`}>
        <div
          className={[
            "flex items-center gap-2 py-1.5 px-2 cursor-pointer hover:bg-zinc-800/50",
            node.active ? "bg-zinc-800/50" : "",
          ].join(" ")}
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
          onClick={() => (hasChildren ? toggleNode(node.name) : null)}
        >
          {hasChildren ? (
            isExpanded ? (
              <ChevronDown className="w-3 h-3 text-zinc-500" />
            ) : (
              <ChevronRightIcon className="w-3 h-3 text-zinc-500" />
            )
          ) : (
            <div className="w-3" />
          )}
          <span className={["text-sm text-zinc-300", node.active ? "font-medium" : ""].join(" ")}>
            {node.name}
          </span>
          {node.flagged ? <AlertTriangle className="w-3 h-3 text-amber-500 ml-auto" /> : null}
        </div>
        {hasChildren && isExpanded ? node.children!.map((c) => renderTreeNode(c, depth + 1)) : null}
      </div>
    )
  }

  function onPromptSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!promptInput.trim()) return

    setCurrentResponse(
      "Low leverage detected → pick one concrete file-level action. Open HUD, jump to high-churn zones, and reduce cost per progress step.",
    )
    setPromptInput("")
  }

  if (isCollapsed) {
    return (
      <div className="w-8 h-full bg-zinc-950 border-l border-zinc-800 flex items-start justify-center pt-4 rounded-r-xl overflow-hidden">
        <button onClick={() => setIsCollapsed(false)} className="text-zinc-600 hover:text-emerald-400 rotate-90 text-xs">
          ▼
        </button>
      </div>
    )
  }

  return (
    <div className="w-[340px] h-full bg-zinc-950 border-l border-zinc-800 flex flex-col font-mono rounded-r-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div className="text-sm font-medium text-emerald-400">DEVPULSE</div>
          <div className="text-[10px] text-zinc-500 uppercase tracking-wider">prompt leverage</div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <div className={`w-1.5 h-1.5 rounded-full ${currentColor}`} />
            <span className="text-[10px] text-zinc-500 uppercase">drifting</span>
          </div>
          <button onClick={() => setIsCollapsed(true)} className="text-zinc-600 hover:text-zinc-400 text-xs">
            ▼
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {!navigationMode ? (
          <>
            <div className="px-4 py-4 border-b border-zinc-800/50">
              <div className="text-[10px] text-zinc-500 uppercase tracking-wider mb-2">Global Goal</div>
              <div className="text-sm text-zinc-100 mb-3">Ship faster without looping</div>
              <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full transition-all duration-300" style={{ width: "65%" }} />
              </div>
              <div className="text-[10px] text-zinc-600 mt-1.5">live signals → action</div>
            </div>

            <div className="px-4 py-4 border-b border-zinc-800/50">
              <div className="flex items-center justify-between mb-3">
                <div className="text-[10px] text-zinc-500 uppercase tracking-wider">Local Goal</div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentGoalIndex((p) => (p > 0 ? p - 1 : localGoals.length - 1))}
                    className="text-zinc-600 hover:text-emerald-400 transition-colors"
                    disabled={localGoals.length <= 1}
                  >
                    <ChevronLeft className="w-3 h-3" />
                  </button>
                  <span className="text-[10px] text-zinc-600">
                    {currentGoalIndex + 1}/{localGoals.length}
                  </span>
                  <button
                    onClick={() => setCurrentGoalIndex((p) => (p < localGoals.length - 1 ? p + 1 : 0))}
                    className="text-zinc-600 hover:text-emerald-400 transition-colors"
                    disabled={localGoals.length <= 1}
                  >
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="text-sm text-zinc-100 mb-3">{currentLocalGoal.name}</div>

              <div className="flex gap-2 mb-4 border-b border-zinc-800">
                <button
                  onClick={() => setActiveTab("progress")}
                  className={[
                    "pb-2 px-1 text-[11px] border-b-2 transition-colors",
                    activeTab === "progress"
                      ? "border-emerald-500 text-emerald-400"
                      : "border-transparent text-zinc-500 hover:text-zinc-400",
                  ].join(" ")}
                >
                  Progress
                </button>
                <button
                  onClick={() => setActiveTab("statistics")}
                  className={[
                    "pb-2 px-1 text-[11px] border-b-2 transition-colors",
                    activeTab === "statistics"
                      ? "border-emerald-500 text-emerald-400"
                      : "border-transparent text-zinc-500 hover:text-zinc-400",
                  ].join(" ")}
                >
                  Statistics
                </button>
              </div>

              {activeTab === "progress" ? (
                <div>
                  <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden mb-2">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                      style={{ width: `${clamp(currentLocalGoal.progress, 0, 100)}%` }}
                    />
                  </div>
                  <div className="text-xs text-zinc-400">{currentLocalGoal.progress}% complete</div>

                  <div className="mt-4">
                    <div className="text-[10px] text-zinc-500 mb-2 uppercase tracking-wider flex items-center gap-2">
                      <BarChart3 className="h-3.5 w-3.5 text-emerald-400/80" />
                      Leverage Trend
                    </div>
                    <div className="flex items-end gap-0.5 h-12">
                      {currentLocalGoal.leverageTrend.map((value, idx) => (
                        <div key={idx} className="flex-1 bg-emerald-500/20 rounded-t relative" style={{ height: `${clamp(value, 0, 100)}%` }}>
                          <div className="absolute bottom-0 left-0 right-0 bg-emerald-500 rounded-t" style={{ height: "100%" }} />
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between text-[9px] text-zinc-600 mt-1">
                      <span>7 steps ago</span>
                      <span>now</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] text-zinc-500">Time spent</span>
                    <span className="text-xs text-emerald-400 font-medium">{currentLocalGoal.timeSpent}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] text-zinc-500">Prompts sent</span>
                    <span className="text-xs text-emerald-400 font-medium">{currentLocalGoal.promptCount}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] text-zinc-500">Files modified</span>
                    <span className="text-xs text-emerald-400 font-medium">{currentLocalGoal.filesModified}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] text-zinc-500">Current leverage</span>
                    <span className="text-xs text-emerald-400 font-medium">{leveragePercentage}%</span>
                  </div>
                  <div className="mt-4 pt-3 border-t border-zinc-800">
                    <div className="text-[10px] text-zinc-600 leading-relaxed">
                      Avg. {(currentLocalGoal.promptCount / Math.max(1, currentLocalGoal.filesModified)).toFixed(1)} prompts per file
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="px-4 py-3 border-b border-zinc-800/50">
              <form onSubmit={onPromptSubmit}>
                <textarea
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder="> type your next step..."
                  className="w-full min-h-[60px] resize-none rounded border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-300 placeholder:text-zinc-700 focus:outline-none focus:border-emerald-500/60 font-mono"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault()
                      onPromptSubmit(e as any)
                    }
                  }}
                />
              </form>
            </div>

            {currentResponse ? (
              <div className="px-4 py-3 border-b border-zinc-800/50">
                <div className="text-[10px] text-zinc-500 mb-2 uppercase tracking-wider">Response</div>
                <div className="text-xs text-zinc-400 leading-relaxed">{currentResponse}</div>
                <div className="flex gap-2 mt-3">
                  <MiniButton variant="primary">Insert</MiniButton>
                  <MiniButton variant="ghost">Copy</MiniButton>
                </div>
              </div>
            ) : null}

            {showIntervention ? (
              <div className="px-4 py-3 bg-amber-500/10 border-b border-amber-500/20">
                <div className="text-xs text-amber-300 mb-3 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  Low leverage detected. You may be looping.
                </div>
                <div className="flex gap-2">
                  <MiniButton
                    variant="outline"
                    className="border-amber-500/30 text-amber-300 hover:bg-amber-500/10"
                    onClick={() => {
                      setNavigationMode(true)
                      setShowIntervention(false)
                      props.onNavigationModeChange(true)
                    }}
                  >
                    Investigate
                  </MiniButton>
                  <MiniButton variant="ghost" onClick={() => setShowIntervention(false)}>
                    Dismiss
                  </MiniButton>
                </div>
              </div>
            ) : null}

            <div className="px-4 py-3">
              <button className="text-[10px] text-zinc-600 hover:text-emerald-400 uppercase tracking-wider">
                View History →
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="px-4 py-3 border-b border-zinc-800/50">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[10px] text-zinc-500 uppercase tracking-wider">Intervention Path</h3>
                <MiniButton
                  variant="ghost"
                  onClick={() => {
                    setNavigationMode(false)
                    props.onNavigationModeChange(false)
                  }}
                >
                  Exit
                </MiniButton>
              </div>
              <div className="text-xs text-zinc-400 leading-relaxed">
                {">"} investigating token mint flow
                <br />
                <span className="text-zinc-600">high churn without progress</span>
              </div>
            </div>

            <div className="px-2 py-3 border-b border-zinc-800/50">{projectTree.map((n) => renderTreeNode(n))}</div>

            <div className="px-4 py-3">
              <h3 className="text-[10px] text-zinc-500 mb-3 uppercase tracking-wider">High Leverage Actions</h3>
              <div className="space-y-2">
                {highLeverageAreas.map((area, idx) => (
                  <div
                    key={idx}
                    className="p-3 border border-zinc-800 rounded bg-zinc-900/50 hover:bg-zinc-900 hover:border-emerald-500/30 cursor-pointer transition-all"
                  >
                    <div className="flex items-start gap-2 mb-1.5">
                      <FileCode className="w-3 h-3 text-emerald-500 mt-0.5 flex-shrink-0" />
                      <div className="text-xs font-medium text-zinc-300">{area.fileName}</div>
                    </div>
                    <div className="text-[11px] text-zinc-500 mb-3 pl-5">{area.reason}</div>
                    <MiniButton variant="outline" className="w-full">
                      Go →
                    </MiniButton>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export function PromptLeverageDemo() {
  const [navigationMode, setNavigationMode] = useState(false)
  const showHighlights = navigationMode

  return (
    <section className="px-4 sm:px-6 pb-20 sm:pb-28">
      <div className="mx-auto max-w-7xl">
        <div className="flex items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.25em] sm:tracking-[0.35em] text-muted-foreground animate-fade-in-up">
              Prompt leverage — take action
            </p>
            <h2 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-balance animate-fade-in-up stagger-1">
              When you drift, DevPulse gives you low-level moves inside the editor.
            </h2>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-muted-foreground animate-fade-in-up stagger-2">
              Not just a score. A live HUD that detects loops, highlights high-churn zones, and nudges you toward the next best step.
            </p>
            <div className="mt-5 flex flex-col sm:flex-row gap-3 animate-fade-in-up stagger-3">
              <Link
                href="/extension"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-primary/60 bg-primary/10 px-6 py-3 font-mono text-sm text-primary transition-colors hover:bg-primary hover:text-primary-foreground active:scale-[0.98]"
              >
                Connect the extension <span className="opacity-90">→</span>
              </Link>
              <Link
                href="/docs"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-border px-6 py-3 font-mono text-sm text-muted-foreground transition-colors hover:border-foreground hover:text-foreground hover:bg-secondary/50 active:scale-[0.98]"
              >
                Read the methodology
              </Link>
            </div>
          </div>

          <div className="hidden lg:flex flex-col items-end gap-2 text-[10px] font-mono text-muted-foreground animate-fade-in-up stagger-4">
            <div className="rounded-lg border border-border bg-card/40 px-3 py-2">
              Tip: click <span className="text-emerald-400">Investigate</span> to see the “folder” path
            </div>
          </div>
        </div>

        <div className="hover-lift animate-fade-in-up stagger-4 rounded-xl border border-border bg-card/30 glass overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px]">
            <div className="min-h-[560px]">
              <CodeEditorMock fileName="uploadHandler.ts" showHighlights={showHighlights} />
            </div>
            <div className="min-h-[560px]">
              <PromptLeveragePanelMock onNavigationModeChange={setNavigationMode} />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

