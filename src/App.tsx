import { useCallback, useEffect, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { ChatPanel } from './components/ChatPanel';
import { AnatomyCraftView } from './components/AnatomyCraftView';
import { FlightDoctorView } from './components/FlightDoctorView';
import { NlpTraceView } from './components/NlpTraceView';
import { StandaloneSemanticNetworkPage } from './components/StandaloneSemanticNetworkPage';
import { WauMinigame } from './components/WauMinigame';
import { getTimeGreeting } from './expert/nlpProcessor';
import { createInitialGreetingMessage, runExpertInference } from './expert/inferenceEngine';
import { ChatLanguage, ChatMessage, StudioTab } from './types/chat';
import { kingVoiceAudio } from './utils/kingVoiceAudio';

const VISITOR_KEY = 'king_kangkang_visitor_name';
const LANG_KEY = 'king_kangkang_language';
const fmtClock = (d = new Date()) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const readStore = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const writeStore = (k: string, v: string | null) => {
  try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* ignore */ }
};

function buildOpeningMessage(savedName: string | null, language: ChatLanguage = 'en') {
  const now = new Date();
  const init = createInitialGreetingMessage(savedName, now, language);
  return {
    message: {
      id: `bot-init-${now.getTime()}`, sender: 'bot' as const, text: init.text,
      timestamp: fmtClock(now), language: init.language, choices: init.choices, activeNodeIds: init.activeNodeIds,
      activeEdgeIds: init.activeEdgeIds, ruleFired: init.ruleFired, engine: 'expert-system' as const,
    },
    awaitingName: init.awaitingName,
  };
}

export default function App() {
  const [userName, setUserName] = useState<string | null>(() => readStore(VISITOR_KEY));
  const [chatLanguage, setChatLanguage] = useState<ChatLanguage>(() => (readStore(LANG_KEY) === 'ms' ? 'ms' : 'en'));
  const isSemanticRoute = typeof window !== 'undefined' && window.location.pathname === '/semantic-network';
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const autostartMinigame = params?.get('autostart') === '1';
  const initialGame = typeof window !== 'undefined' && (window.location.pathname === '/minigame' || Boolean(params?.has('autostart')));

  const [showMinigame, setShowMinigame] = useState(initialGame);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [awaitingName, setAwaitingName] = useState(true);
  const [activeTab, setActiveTab] = useState<StudioTab>('anatomy');
  const [mobilePane, setMobilePane] = useState<'chat' | 'studio'>('chat');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isLoadingVoice, setIsLoadingVoice] = useState(false);
  const [speechLevel, setSpeechLevel] = useState(0);
  const [activeWordIndex, setActiveWordIndex] = useState(-1);
  const [busurActive, setBusurActive] = useState(false);
  const [awaitingAutoplayUnlock, setAwaitingAutoplayUnlock] = useState(false);
  const [voiceUnavailable, setVoiceUnavailable] = useState(false);
  const [showNewVisitorConfirm, setShowNewVisitorConfirm] = useState(false);

  const pendingAutoplayRef = useRef<ChatMessage | null>(null);
  const msgSeqRef = useRef(0);
  const voiceEnabledRef = useRef(voiceEnabled); voiceEnabledRef.current = voiceEnabled;
  const langRef = useRef(chatLanguage); langRef.current = chatLanguage;

  const clearAutoplay = useCallback(() => { pendingAutoplayRef.current = null; setAwaitingAutoplayUnlock(false); }, []);
  const resetVoiceUi = useCallback((id?: string) => {
    setIsLoadingVoice(false);
    setSpeakingMessageId((curr) => (id && curr !== id ? curr : null));
    setSpeechLevel(0); setActiveWordIndex(-1);
  }, []);

  const handleStopVoice = useCallback(() => {
    clearAutoplay(); kingVoiceAudio.stop(); setVoiceUnavailable(false); resetVoiceUi();
  }, [clearAutoplay, resetVoiceUi]);

  const handleSpeakMessage = useCallback((msg: ChatMessage, options?: { autoplay?: boolean }) => {
    setVoiceUnavailable(false);
    if (!options?.autoplay) {
      clearAutoplay(); kingVoiceAudio.unlock();
      setSpeakingMessageId(msg.id); setIsLoadingVoice(true); setSpeechLevel(0); setActiveWordIndex(-1);
    }
    void kingVoiceAudio.speak(msg.text, {
      onLoading: () => { setSpeakingMessageId(msg.id); setIsLoadingVoice(true); setActiveWordIndex(-1); },
      onStart: () => { clearAutoplay(); setVoiceUnavailable(false); setIsLoadingVoice(false); setSpeakingMessageId(msg.id); setSpeechLevel(0.25); },
      onLevel: setSpeechLevel,
      onWordIndex: setActiveWordIndex,
      onAutoplayBlocked: () => { resetVoiceUi(msg.id); pendingAutoplayRef.current = msg; setAwaitingAutoplayUnlock(true); },
      onUnavailable: () => { resetVoiceUi(msg.id); setVoiceUnavailable(true); },
      onEnd: () => resetVoiceUi(msg.id),
    }, { autoplay: options?.autoplay, language: msg.language ?? langRef.current });
  }, [clearAutoplay, resetVoiceUi]);

  const handleToggleVoice = useCallback(() => {
    clearAutoplay(); setVoiceUnavailable(false); kingVoiceAudio.unlock();
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (!next) { kingVoiceAudio.stop(); resetVoiceUi(); }
      else kingVoiceAudio.playBusurHum(true);
      return next;
    });
  }, [clearAutoplay, resetVoiceUi]);

  const handlePlayBusurHum = useCallback(() => {
    clearAutoplay(); kingVoiceAudio.unlock(); kingVoiceAudio.playBusurHum(false);
    setBusurActive(true); window.setTimeout(() => setBusurActive(false), 1050);
  }, [clearAutoplay]);

  useEffect(() => {
    const { message, awaitingName: wait } = buildOpeningMessage(userName, langRef.current);
    setMessages([message]); setAwaitingName(wait);
    if (!isSemanticRoute && !initialGame) handleSpeakMessage(message, { autoplay: true });
    return () => kingVoiceAudio.stop();
  }, []); // Initial greeting once

  useEffect(() => {
    if (!awaitingAutoplayUnlock) return;
    const onGesture = () => {
      kingVoiceAudio.unlock();
      window.setTimeout(() => {
        const pending = pendingAutoplayRef.current;
        if (pending && voiceEnabledRef.current) {
          pendingAutoplayRef.current = null; setAwaitingAutoplayUnlock(false); handleSpeakMessage(pending);
        }
      }, 0);
    };
    window.addEventListener('pointerdown', onGesture, { capture: true, once: true });
    window.addEventListener('keydown', onGesture, { capture: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', onGesture, { capture: true });
      window.removeEventListener('keydown', onGesture, { capture: true });
    };
  }, [awaitingAutoplayUnlock, handleSpeakMessage]);

  const handleChangeLanguage = useCallback((next: ChatLanguage) => {
    if (next === langRef.current) return;
    setChatLanguage(next); langRef.current = next; writeStore(LANG_KEY, next);
    if (messages.length <= 1 && (!messages[0] || messages[0].sender === 'bot')) {
      handleStopVoice(); kingVoiceAudio.unlock();
      const { message, awaitingName: wait } = buildOpeningMessage(userName, next);
      setMessages([message]); setAwaitingName(wait);
      if (voiceEnabledRef.current) handleSpeakMessage(message);
    }
  }, [messages, userName, handleStopVoice, handleSpeakMessage]);

  const handleNewVisitor = useCallback(() => {
    setShowNewVisitorConfirm(false);
    handleStopVoice(); kingVoiceAudio.unlock(); writeStore(VISITOR_KEY, null);
    setUserName(null);
    const { message, awaitingName: wait } = buildOpeningMessage(null, langRef.current);
    setMessages([message]); setAwaitingName(wait); setMobilePane('chat');
    if (voiceEnabledRef.current) handleSpeakMessage(message);
    else void kingVoiceAudio.prefetch(message.text, langRef.current);
  }, [handleStopVoice, handleSpeakMessage]);

  useEffect(() => {
    if (!showNewVisitorConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowNewVisitorConfirm(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showNewVisitorConfirm]);

  // Synchronous <2ms inference & immediate response + voice trigger (zero blocking network round-trip)
  const handleSendMessage = useCallback((rawText: string) => {
    clearAutoplay(); kingVoiceAudio.unlock();
    const now = new Date();
    const lastBot = [...messages].reverse().find((m) => m.sender === 'bot');
    const inf = runExpertInference(rawText, userName, awaitingName, now,
      lastBot ? { ruleFired: lastBot.ruleFired, text: lastBot.text } : undefined, langRef.current);

    if (inf.language !== langRef.current) {
      setChatLanguage(inf.language); langRef.current = inf.language; writeStore(LANG_KEY, inf.language);
    }
    if (inf.updatedUserName && inf.updatedUserName !== userName) {
      setUserName(inf.updatedUserName); writeStore(VISITOR_KEY, inf.updatedUserName);
    }
    setAwaitingName(inf.stillAwaitingName);

    msgSeqRef.current += 1;
    const seq = msgSeqRef.current;
    const userMsg: ChatMessage = { id: `user-${now.getTime()}-${seq}`, sender: 'user', text: rawText, timestamp: fmtClock(now), language: inf.language };
    const botMsg: ChatMessage = {
      id: `bot-${now.getTime()}-${seq}`, sender: 'bot', text: inf.replyText, timestamp: fmtClock(now),
      language: inf.language, choices: inf.choices, activeNodeIds: inf.activeNodeIds, activeEdgeIds: inf.activeEdgeIds,
      ruleFired: inf.ruleFired, matchedDiagnosis: inf.matchedDiagnosis, analysis: inf.analysis, engine: 'expert-system',
    };
    setMessages((prev) => [...prev, userMsg, botMsg]);

    if (voiceEnabled) handleSpeakMessage(botMsg);
    else void kingVoiceAudio.prefetch(botMsg.text, inf.language);
  }, [userName, awaitingName, messages, voiceEnabled, handleSpeakMessage, clearAutoplay]);

  const latestBotMessage = [...messages].reverse().find((m) => m.sender === 'bot' && m.analysis);
  if (isSemanticRoute) return <StandaloneSemanticNetworkPage />;
  if (showMinigame) {
    return (
      <WauMinigame
        autostart={autostartMinigame}
        onExitToAtelier={() => {
          setShowMinigame(false);
          if (typeof window !== 'undefined' && (window.location.pathname === '/minigame' || window.location.search.includes('autostart'))) {
            window.history.replaceState({}, '', '/');
          }
        }}
      />
    );
  }

  return (
    <div id="top" className="min-h-screen bg-[#FAF7F0] text-[#1C1917]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(t) => { setActiveTab(t); setMobilePane('studio'); }}
        onOpenMinigame={() => setShowMinigame(true)}
        onNewVisitor={() => setShowNewVisitorConfirm(true)}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8">
        <div className="mb-4 flex gap-1.5 rounded-lg border border-[#E2D9C8] bg-[#F2ECE0] p-1 lg:hidden">
          {([['chat', 'Royal Chat'], ['studio', 'Knowledge Studio']] as const).map(([pane, label]) => (
            <button key={pane} type="button" onClick={() => setMobilePane(pane)}
              className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors ${mobilePane === pane ? 'bg-white text-[#1C1917] shadow-sm' : 'text-[#57534E]'}`}>
              {label}
            </button>
          ))}
          <button type="button" onClick={() => setShowMinigame(true)} className="flex-1 rounded-md py-2 text-xs font-semibold text-[#B45309] hover:bg-white/60">Minigame</button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:h-[calc(100vh-112px)] lg:min-h-[600px] lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)]">
          <div className={`lg:col-span-7 lg:h-full lg:min-h-0 lg:overflow-hidden ${mobilePane === 'chat' ? 'block' : 'hidden lg:block'}`}>
            <ChatPanel
              messages={messages} userName={userName} language={chatLanguage} timeGreeting={getTimeGreeting(new Date(), chatLanguage)}
              isSending={false} voiceEnabled={voiceEnabled} speakingMessageId={speakingMessageId} isLoadingVoice={isLoadingVoice}
              speechLevel={speechLevel} activeWordIndex={activeWordIndex} busurActive={busurActive}
              awaitingAutoplayUnlock={awaitingAutoplayUnlock} voiceUnavailable={voiceUnavailable}
              onChangeLanguage={handleChangeLanguage} onToggleVoice={handleToggleVoice}
              onSpeakMessage={handleSpeakMessage} onStopVoice={handleStopVoice}
              onPlayBusurHum={handlePlayBusurHum} onSendMessage={handleSendMessage}
            />
          </div>

          <aside aria-label="Kedah Wau Kangkang Knowledge Studio"
            className={`flex flex-col overflow-hidden rounded-xl border border-[#E2D9C8] bg-white lg:col-span-5 lg:h-full lg:min-h-0 ${mobilePane === 'studio' ? 'block' : 'hidden lg:flex'}`}>
            <div role="tablist" aria-label="Knowledge Studio Tabs" className="grid grid-cols-3 gap-1 border-b border-[#E2D9C8] bg-[#F7F3EA] p-1.5 lg:hidden">
              {([['anatomy', 'Anatomy'], ['doctor', 'Doctor'], ['nlp', 'NLP']] as const).map(([id, label]) => (
                <button key={id} role="tab" type="button" aria-selected={activeTab === id} onClick={() => setActiveTab(id)}
                  className={`rounded-md px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap truncate ${activeTab === id ? 'bg-white text-[#115E59] shadow-sm' : 'text-[#57534E] hover:text-[#1C1917]'}`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              {activeTab === 'anatomy' && <AnatomyCraftView language={chatLanguage} onAskAboutPart={(q) => { setMobilePane('chat'); handleSendMessage(q); }} />}
              {activeTab === 'doctor' && <FlightDoctorView language={chatLanguage} onSendDiagnosisToChat={(q) => { setMobilePane('chat'); handleSendMessage(q); }} />}
              {activeTab === 'nlp' && <NlpTraceView latestBotMessage={latestBotMessage} userName={userName} />}
            </div>
          </aside>
        </div>
      </main>

      {showNewVisitorConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/55 p-4"
          onClick={() => setShowNewVisitorConfirm(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-visitor-dialog-title"
            data-testid="new-visitor-confirm-dialog"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#E2D9C8] bg-[#FAF7F0] p-6 shadow-xl"
          >
            <h2 id="new-visitor-dialog-title" className="font-display text-lg font-semibold text-[#1C1917]">
              {chatLanguage === 'ms' ? 'Mulakan Sesi Pelawat Baru?' : 'Start a New Visitor Session?'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
              {chatLanguage === 'ms'
                ? 'Ini akan memadamkan nama anda yang disimpan dan mengosongkan sejarah perbualan semasa.'
                : 'This will clear your saved visitor name and reset the current conversation history.'}
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                data-testid="new-visitor-cancel"
                onClick={() => setShowNewVisitorConfirm(false)}
                className="rounded-lg border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-semibold text-[#44403C] hover:border-[#1C1917] hover:text-[#1C1917]"
              >
                {chatLanguage === 'ms' ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                data-testid="new-visitor-confirm"
                onClick={handleNewVisitor}
                className="rounded-lg bg-[#B45309] px-4 py-2 text-xs font-semibold text-white hover:bg-[#92400E]"
              >
                {chatLanguage === 'ms' ? 'Ya, Mula Baru' : 'Yes, Start Fresh'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
