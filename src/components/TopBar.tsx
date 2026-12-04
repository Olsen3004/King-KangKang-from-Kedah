import { ChatLanguage, StudioTab } from '../types/chat';

interface TopBarProps {
  activeTab: StudioTab;
  language: ChatLanguage;
  onChangeLanguage: (lang: ChatLanguage) => void;
  onSelectTab: (tab: StudioTab) => void;
  onOpenMinigame: () => void;
  onNewVisitor: () => void;
}

const NAV_ITEMS: Array<{ id: StudioTab; labelEn: string; labelMs: string }> = [
  { id: 'anatomy', labelEn: 'Wau Anatomy', labelMs: 'Anatomi Wau' },
  { id: 'doctor', labelEn: 'Flight Doctor', labelMs: 'Doktor Terbang' },
  { id: 'nlp', labelEn: 'NLP Trace', labelMs: 'Jejak NLP' },
];

export function TopBar({
  activeTab,
  language,
  onChangeLanguage,
  onSelectTab,
  onOpenMinigame,
  onNewVisitor,
}: TopBarProps) {
  const isMs = language === 'ms';

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2D9C8] bg-[#FAF7F0]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6 lg:px-8">
        <a
          href="#top"
          className="font-display text-xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#115E59]"
        >
          King KangKang
        </a>

        <nav
          aria-label={isMs ? 'Paparan Studio Ilmu' : 'Knowledge Studio Views'}
          className="hidden md:flex items-center gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#115E59] ${
                  isActive
                    ? 'text-[#115E59]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {isMs ? item.labelMs : item.labelEn}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-[#115E59]"
                  />
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpenMinigame}
            className="py-1 text-sm font-semibold text-[#B45309] transition-colors hover:text-[#92400E] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#115E59]"
          >
            {isMs ? 'Permainan Wau' : 'Wau Minigame'}
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label={isMs ? 'Bahasa antara muka' : 'Interface language'}
            className="inline-flex rounded-lg border border-[#D6CEBE] bg-[#EFE9DC] p-0.5 lg:hidden"
          >
            <button
              type="button"
              aria-pressed={language === 'en'}
              onClick={() => onChangeLanguage('en')}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                language === 'en'
                  ? 'bg-white text-[#115E59] shadow-sm'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              aria-pressed={language === 'ms'}
              onClick={() => onChangeLanguage('ms')}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                language === 'ms'
                  ? 'bg-white text-[#115E59] shadow-sm'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              BM
            </button>
          </div>

          <button
            type="button"
            onClick={onNewVisitor}
            className="rounded-lg border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#B45309] hover:text-[#B45309] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#115E59]"
          >
            {isMs ? 'Pelawat Baharu' : 'New Visitor'}
          </button>
        </div>
      </div>
    </header>
  );
}
