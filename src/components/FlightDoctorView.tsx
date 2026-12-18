import React, { useState } from 'react';
import { MessageSquare, Stethoscope } from 'lucide-react';
import { DIAGNOSTIC_RULES, DiagnosticRule } from '../expert/knowledgeBase';

const WIND_ADVICE = {
  light: 'Light breeze (<10 knots): shift the teraju tow knot 3–5 mm lower toward the waist to maximize lift.',
  steady: 'Steady Kedah harvest wind (10–16 knots): standard mid-neck teraju balance works ideally.',
  gusty: 'Gusty Angin Timur (>18 knots): shift the teraju tow knot slightly upward toward the head so excess wind spills safely.',
};

export function FlightDoctorView({ onSendDiagnosisToChat }: { onSendDiagnosisToChat: (prompt: string) => void }) {
  const [selectedId, setSelectedId] = useState(DIAGNOSTIC_RULES[0].id);
  const [wind, setWind] = useState<'light' | 'steady' | 'gusty'>('steady');
  const [rule, setRule] = useState<DiagnosticRule>(DIAGNOSTIC_RULES[0]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setRule(DIAGNOSTIC_RULES.find((r) => r.id === selectedId) ?? DIAGNOSTIC_RULES[0]);
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-[#E2D9C8] pb-3">
        <h2 className="font-display text-lg font-semibold text-[#1C1917]">Tukang Wau Flight &amp; Craft Doctor</h2>
        <p className="text-xs text-[#57534E]">Rule-based diagnostic consultant solving Wau Kangkang flight and material defects.</p>
      </div>

      <form onSubmit={submit} className="space-y-4 rounded-xl border border-[#E2D9C8] bg-[#FAF7F0] p-4">
        <div>
          <label htmlFor="symptom-select" className="mb-1.5 block text-xs font-semibold text-[#292524]">Observed Symptom or Craft Defect</label>
          <select id="symptom-select" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}
            className="min-h-[42px] w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#115E59] focus:outline-none">
            {DIAGNOSTIC_RULES.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
          </select>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#292524]">Kedah Field Wind Condition</span>
          <div className="grid grid-cols-3 gap-2">
            {(['light', 'steady', 'gusty'] as const).map((m) => (
              <button key={m} type="button" onClick={() => setWind(m)}
                className={`rounded-lg px-3 py-2 text-xs font-medium capitalize ${wind === m ? 'bg-[#115E59] text-white' : 'border border-[#D6CEBE] bg-white text-[#44403C] hover:border-[#B45309]'}`}>
                {m} Wind
              </button>
            ))}
          </div>
        </div>

        <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#B45309] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#92400E]">
          <Stethoscope className="h-4 w-4" aria-hidden="true" />
          <span>Run Expert Diagnosis</span>
        </button>
      </form>

      <div data-testid="diagnosis-result" className="space-y-3 rounded-xl border border-[#E2D9C8] bg-white p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EFE9DC] pb-2.5">
          <h3 className="font-display text-base font-semibold text-[#1C1917]">{rule.title}</h3>
          <span className="font-mono text-[11px] text-[#B45309]">{rule.id}</span>
        </div>
        <div><p className="text-xs font-semibold text-[#292524]">Root Cause Analysis</p><p className="text-xs leading-relaxed text-[#44403C]">{rule.rootCause}</p></div>
        <div>
          <p className="text-xs font-semibold text-[#292524]">Recommended Workshop Fixes</p>
          <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-[#44403C]">{rule.remedySteps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        </div>
        <div className="rounded-lg bg-[#FAF7F0] p-3 text-xs leading-relaxed text-[#57534E]">
          <span className="font-semibold text-[#115E59]">Wind Calibration: </span>{WIND_ADVICE[wind]}
        </div>
        <button type="button" onClick={() => onSendDiagnosisToChat(`My Wau Kangkang has this issue: ${rule.title} in ${wind} wind. How can I fix it?`)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#115E59] bg-white px-3 py-2 text-xs font-semibold text-[#115E59] hover:bg-[#115E59] hover:text-white">
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Discuss Diagnosis with King KangKang</span>
        </button>
      </div>
    </div>
  );
}
