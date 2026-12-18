import { ChatMessage } from '../types/chat';

export function NlpTraceView({ latestBotMessage, userName }: { latestBotMessage: ChatMessage | undefined; userName: string | null }) {
  const a = latestBotMessage?.analysis;
  const rows: Array<[string, string, string]> = a
    ? [
        ['Visitor Memory', userName ?? 'Awaiting visitor name', 'font-medium text-[#115E59]'],
        ['Validation', a.isValid ? 'PASS (valid domain query)' : `BLOCKED (${a.validationError})`, 'font-mono text-[#1C1917]'],
        ['Normalized Text', a.normalizedText || '—', 'font-mono text-[#1C1917]'],
        ['Spell Corrections', a.spellingCorrections.length ? a.spellingCorrections.map((c) => `${c.original} → ${c.corrected} (d=${c.distance})`).join(', ') : 'None needed', 'font-mono text-[#B45309]'],
        ['Synonym Hits', a.matchedSynonyms.length ? a.matchedSynonyms.map((s) => `${s.matchedTerm} ⇒ ${s.concept}`).join(' · ') : 'None', 'font-mono text-[#1C1917]'],
        ['Intent & Rule', `${a.detectedIntent} (${a.questionType}) · ${latestBotMessage?.ruleFired}`, 'font-mono text-[#115E59]'],
        ['Confidence', `${Math.round(a.confidence * 100)}% · Engine: ${latestBotMessage?.engine ?? 'expert-system'}`, 'font-mono text-[#1C1917]'],
      ]
    : [];

  return (
    <div className="space-y-4">
      <div className="border-b border-[#E2D9C8] pb-3">
        <h2 className="font-display text-lg font-semibold text-[#1C1917]">NLP &amp; Inference Pipeline Trace</h2>
        <p className="text-xs text-[#57534E]">Live record of validation, Levenshtein spell correction, synonym hits, and rule firing.</p>
      </div>
      {!a ? (
        <div className="rounded-xl border border-[#E2D9C8] bg-[#FAF7F0] p-4 text-sm text-[#57534E]">
          Send a message to King KangKang to inspect real-time NLP preprocessing, spell corrections, synonym hits, and Semantic Network rule trace.
        </div>
      ) : (
        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4">
          <dl className="divide-y divide-[#EFE9DC] text-xs">
            {rows.map(([dt, dd, cls]) => (
              <div key={dt} className="grid grid-cols-3 gap-2 py-2 first:pt-0 last:pb-0">
                <dt className="font-semibold text-[#57534E]">{dt}</dt>
                <dd className={`col-span-2 ${cls}`}>{dd}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
