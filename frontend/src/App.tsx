import { useState, useRef, useCallback } from 'react'
import { Shield, RefreshCw, AlertTriangle } from 'lucide-react'
import ScanInput from './components/ScanInput'
import StreamingPanel from './components/StreamingPanel'
import HealthScoreCard from './components/HealthScoreCard'
import CategoryBreakdown from './components/CategoryBreakdown'
import FindingsTable from './components/FindingsTable'
import HotspotPanel from './components/HotspotPanel'
import ExplainModal from './components/ExplainModal'
import { startScan, startPRReview, getScanResult, streamScan } from './api/client'
import { StreamEvent, ScanResult, Finding } from './types'

type Phase = 'idle' | 'streaming' | 'done' | 'error'

export default function App() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [scanId, setScanId] = useState<string | null>(null)
  const [events, setEvents] = useState<StreamEvent[]>([])
  const [result, setResult] = useState<ScanResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [explainData, setExplainData] = useState<{ finding: Finding; explanation: string } | null>(null)
  const esRef = useRef<EventSource | null>(null)

  const addEvent = useCallback((e: StreamEvent) => {
    setEvents(prev => [...prev, e])
  }, [])

  const handleScanDone = useCallback(async (id: string) => {
    try {
      const res = await getScanResult(id)
      setResult(res)
      setPhase('done')
    } catch (err) {
      setError(`Failed to fetch results: ${err}`)
      setPhase('error')
    }
  }, [])

  const initiateScan = async (getIdFn: () => Promise<string>) => {
    setPhase('streaming')
    setEvents([])
    setResult(null)
    setError(null)

    let id: string
    try {
      id = await getIdFn()
    } catch (err) {
      setError(String(err))
      setPhase('error')
      return
    }

    setScanId(id)

    // Connect to SSE stream
    esRef.current?.close()
    esRef.current = streamScan(
      id,
      addEvent,
      () => handleScanDone(id),
      (msg) => { setError(msg); setPhase('error') },
    )
  }

  const handleReset = () => {
    esRef.current?.close()
    setPhase('idle')
    setScanId(null)
    setEvents([])
    setResult(null)
    setError(null)
  }

  return (
    <div className="min-h-screen bg-[#0d1117]">
      {/* Nav bar */}
      <nav className="border-b border-[#30363d] px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-blue-400" />
          <span className="text-white font-semibold text-sm">PRISM Guardian AI</span>
          <span className="text-[#484f58] text-xs ml-1">v1.0</span>
        </div>
        {phase !== 'idle' && (
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 text-[#8b949e] hover:text-white text-xs transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            New Scan
          </button>
        )}
      </nav>

      {/* Content */}
      {phase === 'idle' && (
        <ScanInput
          onScan={(url) => initiateScan(() => startScan(url))}
          onPRReview={(url) => initiateScan(() => startPRReview(url))}
          isLoading={false}
        />
      )}

      {(phase === 'streaming' || (phase === 'done' && events.length > 0)) && scanId && (
        <StreamingPanel events={events} scanId={scanId} />
      )}

      {phase === 'error' && (
        <div className="max-w-2xl mx-auto mt-12 px-4">
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6 text-center">
            <AlertTriangle className="w-8 h-8 text-red-400 mx-auto mb-3" />
            <h3 className="text-white font-semibold mb-2">Scan Failed</h3>
            <p className="text-red-300 text-sm mb-4">{error}</p>
            <button onClick={handleReset} className="bg-[#161b22] border border-[#30363d] text-white px-4 py-2 rounded-lg text-sm hover:bg-[#1c2128] transition-colors">
              Try Again
            </button>
          </div>
        </div>
      )}

      {phase === 'done' && result && (
        <div className="max-w-6xl mx-auto px-4 pb-12 space-y-5">
          {/* Top row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2">
              <HealthScoreCard result={result} />
            </div>
            <div>
              <CategoryBreakdown scores={result.category_scores} />
            </div>
          </div>

          {/* Findings table */}
          <FindingsTable
            findings={result.findings}
            scanId={result.scan_id}
            onExplain={(finding, explanation) => setExplainData({ finding, explanation })}
          />

          {/* Hotspots */}
          {result.hotspots.length > 0 && (
            <HotspotPanel hotspots={result.hotspots} />
          )}

          {result.findings.length === 0 && (
            <div className="text-center py-12 bg-[#161b22] border border-[#30363d] rounded-xl">
              <div className="text-4xl mb-3">✅</div>
              <h3 className="text-white font-semibold text-lg">No Issues Found</h3>
              <p className="text-[#8b949e] text-sm mt-1">This repository looks clean!</p>
            </div>
          )}
        </div>
      )}

      {/* Explain modal */}
      {explainData && (
        <ExplainModal
          finding={explainData.finding}
          explanation={explainData.explanation}
          onClose={() => setExplainData(null)}
        />
      )}
    </div>
  )
}
