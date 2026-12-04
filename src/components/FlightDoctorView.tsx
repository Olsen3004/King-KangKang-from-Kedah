import React, { useState } from 'react';
import { MessageSquare, Stethoscope } from 'lucide-react';
import { DIAGNOSTIC_RULES, DiagnosticRule } from '../expert/knowledgeBase';
import { ChatLanguage } from '../types/chat';

interface FlightDoctorViewProps {
  language: ChatLanguage;
  onSendDiagnosisToChat: (prompt: string) => void;
}

const WIND_MODE_LABELS: Record<'light' | 'steady' | 'gusty', { en: string; ms: string }> = {
  light: { en: 'light Wind', ms: 'Angin Perlahan' },
  steady: { en: 'steady Wind', ms: 'Angin Sekata' },
  gusty: { en: 'gusty Wind', ms: 'Angin Kencang' },
};

export function FlightDoctorView({ language, onSendDiagnosisToChat }: FlightDoctorViewProps) {
  const [selectedRuleId, setSelectedRuleId] = useState<string>(DIAGNOSTIC_RULES[0].id);
  const [windCondition, setWindCondition] = useState<'light' | 'steady' | 'gusty'>('steady');
  const [diagnosedRule, setDiagnosedRule] = useState<DiagnosticRule | null>(DIAGNOSTIC_RULES[0]);

  const isMs = language === 'ms';

  const handleRunDiagnosis = (e: React.FormEvent) => {
    e.preventDefault();
    const found = DIAGNOSTIC_RULES.find((r) => r.id === selectedRuleId) ?? DIAGNOSTIC_RULES[0];
    setDiagnosedRule(found);
  };

  const windAdvice = isMs
    ? windCondition === 'light'
      ? 'Angin perlahan (<10 knot): turunkan simpul tali teraju 3–5 mm ke arah pinggang untuk memaksimumkan daya angkat.'
      : windCondition === 'gusty'
        ? 'Angin Timur kencang (>18 knot): naikkan sedikit simpul tali teraju ke arah kepala supaya lebihan angin terlepas dengan selamat.'
        : 'Angin menuai Kedah yang sekata (10–16 knot): imbangan teraju pertengahan leher yang standard adalah paling ideal.'
    : windCondition === 'light'
      ? 'Light breeze (<10 knots): shift the teraju tow knot 3–5 mm lower toward the waist to maximize lift.'
      : windCondition === 'gusty'
        ? 'Gusty Angin Timur (>18 knots): shift the teraju tow knot slightly upward toward the head so excess wind spills safely.'
        : 'Steady Kedah harvest wind (10–16 knots): standard mid-neck teraju balance works ideally.';

  const activeTitle = diagnosedRule
    ? isMs
      ? (diagnosedRule.malayTitle ?? diagnosedRule.title)
      : diagnosedRule.title
    : '';
  const activeRootCause = diagnosedRule
    ? isMs
      ? (diagnosedRule.malayRootCause ?? diagnosedRule.rootCause)
      : diagnosedRule.rootCause
    : '';
  const activeSteps = diagnosedRule
    ? isMs
      ? (diagnosedRule.malayRemedySteps ?? diagnosedRule.remedySteps)
      : diagnosedRule.remedySteps
    : [];

  return (
    <div className="space-y-5">
      <div className="border-b border-[#E2D9C8] pb-3">
        <h2 className="font-display text-lg font-semibold text-[#1C1917]">
          {isMs ? 'Doktor Terbang & Pertukangan Tukang Wau' : 'Tukang Wau Flight & Craft Doctor'}
        </h2>
        <p className="text-xs text-[#57534E]">
          {isMs
            ? 'Perunding diagnostik berasaskan peraturan bagi menyelesaikan masalah penerbangan dan kerosakan rangka wau Kedah.'
            : 'Rule-based diagnostic consultant mimicking a master Kedah kite-maker to solve flight and material defects.'}
        </p>
      </div>

      <form
        onSubmit={handleRunDiagnosis}
        className="space-y-4 rounded-xl border border-[#E2D9C8] bg-[#FAF7F0] p-4"
      >
        <div>
          <label
            htmlFor="symptom-select"
            className="mb-1.5 block text-xs font-semibold text-[#292524]"
          >
            {isMs ? 'Simptom atau Kerosakan Dikesan' : 'Observed Symptom or Craft Defect'}
          </label>
          <select
            id="symptom-select"
            value={selectedRuleId}
            onChange={(e) => setSelectedRuleId(e.target.value)}
            className="min-h-[42px] w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#115E59] focus:outline-none focus:ring-2 focus:ring-[#115E59]/20"
          >
            {DIAGNOSTIC_RULES.map((rule) => (
              <option key={rule.id} value={rule.id}>
                {isMs ? (rule.malayTitle ?? rule.title) : rule.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#292524]">
            {isMs ? 'Keadaan Angin di Bendang Kedah' : 'Kedah Field Wind Condition'}
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(['light', 'steady', 'gusty'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setWindCondition(mode)}
                className={`rounded-lg px-3 py-2 text-xs font-medium capitalize transition-colors ${
                  windCondition === mode
                    ? 'bg-[#115E59] text-white'
                    : 'border border-[#D6CEBE] bg-white text-[#44403C] hover:border-[#B45309]'
                }`}
              >
                {isMs ? WIND_MODE_LABELS[mode].ms : WIND_MODE_LABELS[mode].en}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#B45309] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#92400E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309]"
        >
          <Stethoscope className="h-4 w-4" aria-hidden="true" />
          <span>{isMs ? 'Jalankan Diagnosis Pakar' : 'Run Expert Diagnosis'}</span>
        </button>
      </form>

      {diagnosedRule && (
        <div
          data-testid="diagnosis-result"
          className="space-y-3 rounded-xl border border-[#E2D9C8] bg-white p-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EFE9DC] pb-2.5">
            <h3 className="font-display text-base font-semibold text-[#1C1917]">
              {activeTitle}
            </h3>
            <span className="font-mono text-[11px] text-[#B45309]">{diagnosedRule.id}</span>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#292524]">
              {isMs ? 'Analisis Punca Utama' : 'Root Cause Analysis'}
            </p>
            <p className="text-xs leading-relaxed text-[#44403C]">{activeRootCause}</p>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#292524]">
              {isMs ? 'Cadangan Pembaikan Bengkel' : 'Recommended Workshop Fixes'}
            </p>
            <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-[#44403C]">
              {activeSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="rounded-lg bg-[#FAF7F0] p-3 text-xs leading-relaxed text-[#57534E]">
            <span className="font-semibold text-[#115E59]">
              {isMs ? 'Pelarasan Angin: ' : 'Wind Calibration: '}
            </span>
            {windAdvice}
          </div>

          <button
            type="button"
            onClick={() =>
              onSendDiagnosisToChat(
                isMs
                  ? `Wau Kangkang saya menghadapi masalah ini: ${activeTitle} semasa ${WIND_MODE_LABELS[windCondition].ms}. Bagaimanakah cara membaikinya?`
                  : `My Wau Kangkang has this issue: ${diagnosedRule.title} in ${windCondition} wind. How can I fix it?`,
              )
            }
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#115E59] bg-white px-3 py-2 text-xs font-semibold text-[#115E59] transition-colors hover:bg-[#115E59] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#115E59]"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isMs
                ? 'Bincang Diagnosis dengan King KangKang'
                : 'Discuss Diagnosis with King KangKang'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
