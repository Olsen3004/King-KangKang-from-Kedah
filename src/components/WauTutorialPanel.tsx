export function WauTutorialPanel() {
  return (
    <div data-testid="wau-tutorial-panel" className="space-y-4 rounded-xl border border-[#78350F]/25 bg-[#FAF7F0]/92 p-4 backdrop-blur-sm">
      <div>
        <p className="text-xs font-semibold text-[#B45309]">Quick Visual Guide</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <div className="flex flex-col items-center rounded-lg bg-[#EFE9DC]/75 px-2 py-2 text-center">
            <svg viewBox="0 0 36 28" className="h-6 w-8 text-[#115E59]" aria-hidden="true">
              <rect x="6" y="4" width="24" height="20" rx="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M18 19V9M13 14l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="mt-1 text-xs font-semibold text-[#1C1917]">W / ↑ / Drag</span>
            <span className="text-[11px] text-[#57534E]">Climb Sky</span>
          </div>

          <div className="flex flex-col items-center rounded-lg bg-[#EFE9DC]/75 px-2 py-2 text-center">
            <svg viewBox="0 0 36 28" className="h-6 w-8 text-[#115E59]" aria-hidden="true">
              <rect x="6" y="4" width="24" height="20" rx="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M18 9v10M13 14l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="mt-1 text-xs font-semibold text-[#1C1917]">S / ↓ / Drag</span>
            <span className="text-[11px] text-[#57534E]">Dive Low</span>
          </div>

          <div className="flex flex-col items-center rounded-lg bg-[#EFE9DC]/75 px-2 py-2 text-center">
            <svg viewBox="0 0 36 28" className="h-6 w-8 text-[#B45309]" aria-hidden="true">
              <circle cx="18" cy="14" r="5" fill="#FDE68A" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="18" cy="14" r="9.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 2" />
            </svg>
            <span className="mt-1 text-xs font-semibold text-[#1C1917]">Space</span>
            <span className="text-[11px] text-[#57534E]">Busur Wave</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 border-t border-[#E2D9C8] pt-3">
        <div>
          <p className="text-xs font-semibold text-[#115E59]">Catch in the Sky</p>
          <ul className="mt-1.5 space-y-1.5 text-xs text-[#292524]">
            <li className="flex items-center gap-2">
              <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
                <path d="M14 23V12M9 22l5-10M19 22l-5-10" stroke="#65A30D" strokeWidth="1.8" strokeLinecap="round" />
                <ellipse cx="14" cy="8" rx="3.2" ry="5.5" fill="#F59E0B" />
                <ellipse cx="9" cy="10" rx="2.4" ry="4.5" transform="rotate(-18 9 10)" fill="#F59E0B" />
                <ellipse cx="19" cy="10" rx="2.4" ry="4.5" transform="rotate(18 19 10)" fill="#F59E0B" />
                <rect x="10" y="16" width="8" height="3" rx="1" fill="#B91C1C" />
              </svg>
              <span><strong>Padi</strong> · +100 pts</span>
            </li>
            <li className="flex items-center gap-2">
              <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
                <circle cx="14" cy="14" r="9" fill="none" stroke="#0F766E" strokeWidth="3" strokeDasharray="12 5" />
                <circle cx="14" cy="14" r="5" fill="none" stroke="#99F6E4" strokeWidth="1.8" />
                <circle cx="22" cy="10" r="2" fill="#FDE68A" />
              </svg>
              <span><strong>Wind Ring</strong> · +180 &amp; Heal</span>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#B91C1C]">Dodge Hazards</p>
          <ul className="mt-1.5 space-y-1.5 text-xs text-[#292524]">
            <li className="flex items-center gap-2">
              <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
                <circle cx="10" cy="14" r="5" fill="#334155" />
                <circle cx="18" cy="14" r="5" fill="#334155" />
                <circle cx="14" cy="11" r="6" fill="#475569" />
                <path d="M15 8l-4 6h3l-2 7" fill="none" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span><strong>Squall</strong> · Repel w/ Space</span>
            </li>
            <li className="flex items-center gap-2">
              <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
                <path d="M8 15Q14 4 24 8l-5 8-9 1z" fill="#B45309" />
                <ellipse cx="8" cy="15" rx="4.5" ry="3" fill="#FAF7F0" stroke="#78350F" strokeWidth="1" />
                <path d="M4 14l-3 1.5L4 17z" fill="#F59E0B" />
              </svg>
              <span><strong>Hawk</strong> · Watch Dive</span>
            </li>
            <li className="flex items-center gap-2">
              <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
                <path d="M7 22L21 6M21 22L7 6" stroke="#B45309" strokeWidth="2.8" strokeLinecap="round" />
                <path d="M6 14h16" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
                <ellipse cx="9" cy="10" rx="3" ry="1.8" fill="#16A34A" />
                <path d="M14 6l7 2-7 3z" fill="#DC2626" />
              </svg>
              <span><strong>Trellis</strong> · Rises Below</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
