import React, { useState } from 'react';
import { MessageSquare, Stethoscope } from 'lucide-react';
import { DIAGNOSTIC_RULES, DiagnosticRule } from '../expert/knowledgeBase';

import { ChatLanguage } from '../types/chat';

const WIND_ADVICE_EN = {
  light: 'Light breeze (<10 knots): shift the teraju tow knot 3–5 mm lower toward the waist to maximize lift.',
  steady: 'Steady Kedah harvest wind (10–16 knots): standard mid-neck teraju balance works ideally.',
  gusty: 'Gusty Angin Timur (>18 knots): shift the teraju tow knot slightly upward toward the head so excess wind spills safely.',
};

const WIND_ADVICE_MS = {
  light: 'Angin perlahan (<10 knot): alihkan simpulan teraju 3–5 mm ke bawah ke arah pinggang untuk menambah daya angkat.',
  steady: 'Angin menuai Kedah sekata (10–16 knot): imbangan teraju sederhana di tengah leher adalah paling sesuai.',
  gusty: 'Angin Timur kencang (>18 knot): naikkan simpulan teraju sedikit ke arah kepala supaya tekanan angin terlepas selamat.',
};

const WIND_LABELS_MS = { light: 'Angin Perlahan', steady: 'Angin Sekata', gusty: 'Angin Kencang' };

export function FlightDoctorView({ language = 'en', onSendDiagnosisToChat }: { language?: ChatLanguage; onSendDiagnosisToChat: (prompt: string) => void }) {
  const [selectedId, setSelectedId] = useState(DIAGNOSTIC_RULES[0].id);
  const [wind, setWind] = useState<'light' | 'steady' | 'gusty'>('steady');
  const [rule, setRule] = useState<DiagnosticRule>(DIAGNOSTIC_RULES[0]);
  const ms = language === 'ms';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setRule(DIAGNOSTIC_RULES.find((r) => r.id === selectedId) ?? DIAGNOSTIC_RULES[0]);
  };

  const ruleTitle = ms ? (rule.malayTitle ?? rule.title) : rule.title;
  const ruleCause = ms ? (rule.malayRootCause ?? rule.rootCause) : rule.rootCause;
  const ruleSteps = ms ? (rule.malayRemedySteps ?? rule.remedySteps) : rule.remedySteps;

  return (
    <div className="space-y-5">
      <div className="border-b border-[#E2D9C8] pb-3">
        <h2 className="font-display text-lg font-semibold text-[#1C1917]">{ms ? 'Doktor Penerbangan & Rangka Tukang Wau' : 'Tukang Wau Flight & Craft Doctor'}</h2>
        <p className="text-xs text-[#57534E]">{ms ? 'Perunding diagnostik berasaskan peraturan bagi menyelesaikan masalah penerbangan dan bahan Wau Kangkang.' : 'Rule-based diagnostic consultant solving Wau Kangkang flight and material defects.'}</p>
      </div>

      <form onSubmit={submit} className="space-y-4 rounded-xl border border-[#E2D9C8] bg-[#FAF7F0] p-4">
        <div>
          <label htmlFor="symptom-select" className="mb-1.5 block text-xs font-semibold text-[#292524]">{ms ? 'Gejala atau Kerosakan yang Dilihat' : 'Observed Symptom or Craft Defect'}</label>
          <select id="symptom-select" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}
            className="min-h-[42px] w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#115E59] focus:outline-none">
            {DIAGNOSTIC_RULES.map((r) => <option key={r.id} value={r.id}>{ms ? (r.malayTitle ?? r.title) : r.title}</option>)}
          </select>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#292524]">{ms ? 'Keadaan Angin Bendang Kedah' : 'Kedah Field Wind Condition'}</span>
          <div className="grid grid-cols-3 gap-2">
            {(['light', 'steady', 'gusty'] as const).map((m) => (
              <button key={m} type="button" onClick={() => setWind(m)}
                className={`rounded-lg px-2 py-2 text-xs font-medium capitalize ${wind === m ? 'bg-[#115E59] text-white' : 'border border-[#D6CEBE] bg-white text-[#44403C] hover:border-[#B45309]'}`}>
                {ms ? WIND_LABELS_MS[m] : `${m} Wind`}
              </button>
            ))}
          </div>
        </div>

        <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#B45309] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#92400E]">
          <Stethoscope className="h-4 w-4" aria-hidden="true" />
          <span>{ms ? 'Jalankan Diagnosis Pakar' : 'Run Expert Diagnosis'}</span>
        </button>
      </form>

      <div data-testid="diagnosis-result" className="space-y-3 rounded-xl border border-[#E2D9C8] bg-white p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EFE9DC] pb-2.5">
          <h3 className="font-display text-base font-semibold text-[#1C1917]">{ruleTitle}</h3>
          <span className="font-mono text-[11px] text-[#B45309]">{rule.id}</span>
        </div>
        <div><p className="text-xs font-semibold text-[#292524]">{ms ? 'Analisis Punca Utama' : 'Root Cause Analysis'}</p><p className="text-xs leading-relaxed text-[#44403C]">{ruleCause}</p></div>
        <div>
          <p className="text-xs font-semibold text-[#292524]">{ms ? 'Cadangan Pembaikan Bengkel' : 'Recommended Workshop Fixes'}</p>
          <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-[#44403C]">{ruleSteps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        </div>
        <div className="rounded-lg bg-[#FAF7F0] p-3 text-xs leading-relaxed text-[#57534E]">
          <span className="font-semibold text-[#115E59]">{ms ? 'Pelarasan Angin: ' : 'Wind Calibration: '}</span>{ms ? WIND_ADVICE_MS[wind] : WIND_ADVICE_EN[wind]}
        </div>
        <button type="button" onClick={() => onSendDiagnosisToChat(ms
          ? `Wau Kangkang saya menghadapi masalah: ${ruleTitle} dalam ${WIND_LABELS_MS[wind].toLowerCase()}. Macam mana cara membaikinya?`
          : `My Wau Kangkang has this issue: ${rule.title} in ${wind} wind. How can I fix it?`)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#115E59] bg-white px-3 py-2 text-xs font-semibold text-[#115E59] hover:bg-[#115E59] hover:text-white">
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{ms ? 'Bincang Diagnosis dengan King KangKang' : 'Discuss Diagnosis with King KangKang'}</span>
        </button>
      </div>
    </div>
  );
}
