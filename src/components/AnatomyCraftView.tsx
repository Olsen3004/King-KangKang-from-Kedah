import { useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { ANATOMY_PARTS, CRAFT_STAGES } from '../expert/knowledgeBase';
import WAU_REAL_IMAGE from '../assets/images/wau_kangkang_real.jpg';
import WORKSHOP_IMAGE from '../assets/images/wau_craft_workshop_1794768857147.jpg';

import { ChatLanguage } from '../types/chat';

export function AnatomyCraftView({ language = 'en', onAskAboutPart }: { language?: ChatLanguage; onAskAboutPart: (q: string) => void }) {
  const [selectedPartId, setSelectedPartId] = useState(ANATOMY_PARTS[5].id);
  const [anatomyFailed, setAnatomyFailed] = useState(false);
  const [workshopFailed, setWorkshopFailed] = useState(false);
  const ms = language === 'ms';
  const part = ANATOMY_PARTS.find((p) => p.id === selectedPartId) ?? ANATOMY_PARTS[0];

  return (
    <div className="space-y-5">
      <div className="border-b border-[#E2D9C8] pb-3">
        <h2 className="font-display text-lg font-semibold text-[#1C1917]">{ms ? 'Anatomi & Seni Pembuatan Wau Kangkang' : 'Wau Kangkang Anatomy & Craftsmanship'}</h2>
        <p className="text-xs text-[#57534E]">{ms ? 'Pilih mana-mana titik pada pelan wau untuk meneliti seni buluh Kedah dan fungsinya.' : 'Select any hotspot on the kite blueprint to examine its Kedah bamboo craft and role.'}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#E2D9C8] bg-[#FAF7F0] p-4 sm:grid-cols-2">
        <div className="flex flex-col items-center justify-center rounded-lg border border-[#E2D9C8] bg-white p-3">
          <div className="relative mx-auto w-full max-w-[320px] aspect-[469/482]" data-testid="wau-anatomy-diagram">
            {!anatomyFailed
              ? <img src={WAU_REAL_IMAGE} alt="Interactive anatomical photograph of a traditional Malaysian Wau Kangkang kite" onError={() => setAnatomyFailed(true)} className="h-full w-full select-none object-contain" />
              : <div className="flex h-full w-full items-center justify-center rounded-lg border border-dashed border-[#D6CEBE] bg-[#FAF7F0] p-4 text-center text-xs text-[#57534E]">Traditional Wau Kangkang Reference</div>}

            {ANATOMY_PARTS.map((item, idx) => {
              const sel = item.id === part.id;
              return (
                <button key={item.id} type="button" aria-label={`Select anatomy part ${ms ? item.malayName : item.name}`} aria-pressed={sel} onClick={() => setSelectedPartId(item.id)}
                  style={{ left: `${item.cx}%`, top: `${item.cy}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full font-mono text-[11px] font-bold shadow-md transition-transform ${sel ? 'z-20 h-7 w-7 scale-110 border-2 border-[#FEF3C7] bg-[#115E59] text-white ring-2 ring-[#115E59]/30' : 'z-10 h-6 w-6 border-2 border-[#B45309] bg-[#FAF7F0]/95 text-[#1C1917] hover:scale-110 hover:bg-white'}`}>
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <p className="mt-2 font-mono text-[10px] tracking-wide text-[#78716C]">{ms ? 'Wau Kangkang Tradisional · Sentuh penanda 1–6' : 'Traditional Wau Kangkang · Tap markers 1–6 to inspect'}</p>
        </div>

        <div className="flex flex-col justify-between space-y-3">
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {ANATOMY_PARTS.map((item, idx) => (
                <button key={item.id} type="button" onClick={() => setSelectedPartId(item.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${item.id === part.id ? 'bg-[#115E59] text-white' : 'border border-[#D6CEBE] bg-white text-[#44403C] hover:border-[#B45309]'}`}>
                  {idx + 1}. {item.malayName.split(' ')[0]}
                </button>
              ))}
            </div>
            <div className="pt-1">
              <p className="text-xs font-medium text-[#B45309]">{ms ? part.name : part.malayName}</p>
              <h3 className="font-display text-base font-semibold text-[#1C1917]">{ms ? part.malayName : part.name}</h3>
            </div>
            <dl className="space-y-2 text-xs leading-relaxed">
              {(ms
                ? [['Peranan Aerodinamik / Budaya', part.malayRole], ['Bahan Tradisional', part.malayMaterial], ['Teknik Tukang Wau', part.malayCraftDetail]]
                : [['Aerodynamic / Cultural Role', part.role], ['Traditional Material', part.material], ['Tukang Wau Technique', part.craftDetail]]
              ).map(([k, v]) => (
                <div key={k}><dt className="font-semibold text-[#292524]">{k}</dt><dd className="text-[#57534E]">{v}</dd></div>
              ))}
            </dl>
          </div>
          <button type="button" onClick={() => onAskAboutPart(ms
            ? `Terangkan bagaimana ${part.malayName} dibuat dan mengapa ia penting pada Wau Kangkang.`
            : `Explain how the ${part.name} (${part.malayName}) is crafted and why it matters on Wau Kangkang.`)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#115E59] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0F4C48]">
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ms ? `Tanya King KangKang tentang ${part.malayName}` : `Ask King KangKang about ${part.malayName}`}</span>
          </button>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-[#E2D9C8] bg-white p-4">
        <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-5">
          <div className="overflow-hidden rounded-lg border border-[#E2D9C8] bg-[#EBE4D5] sm:col-span-2">
            {!workshopFailed
              ? <img src={WORKSHOP_IMAGE} alt="Traditional Kedah Tukang Wau workbench with bamboo strips, pisau raut knife, and sobek paper patterns" onError={() => setWorkshopFailed(true)} className="h-full min-h-[140px] w-full object-cover" />
              : <div className="flex h-full min-h-[140px] items-center justify-center p-4 text-center text-xs text-[#57534E]">Traditional Tukang Wau Workbench</div>}
          </div>
          <div className="flex flex-col justify-center space-y-1.5 sm:col-span-3">
            <h3 className="font-display text-base font-semibold text-[#1C1917]">{ms ? 'Enam Peringkat Pembuatan Tradisional' : 'Six Stages of Traditional Kite-Making'}</h3>
            <p className="text-xs leading-relaxed text-[#57534E]">{ms ? 'Dibina tanpa paku atau gam sintetik—menggunakan buluh rendaman, imbangan hujung jari, ikatan benang berlilin, dan ukiran sobek tangan.' : 'Built without nails or synthetic glue—relying on pond-cured bamboo, fingertip balance, waxed cotton lashing, and hand-carved floral sobek art.'}</p>
          </div>
        </div>
        <ol className="divide-y divide-[#EFE9DC]">
          {CRAFT_STAGES.map((st) => (
            <li key={st.step} className="py-2.5 first:pt-1 last:pb-0">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs font-semibold text-[#1C1917]"><span className="font-mono text-[#B45309]">0{st.step}.</span> {ms ? st.malayTitle : st.title}</p>
                <span className="font-mono text-[11px] text-[#78716C] whitespace-nowrap shrink-0">{ms ? st.malayDuration : st.duration}</span>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-[#57534E]">{ms ? st.malaySummary : st.summary}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
