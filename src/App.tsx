import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { ChatPanel } from './components/ChatPanel';
import { AnatomyCraftView } from './components/AnatomyCraftView';
import { FlightDoctorView } from './components/FlightDoctorView';
import { NlpTraceView } from './components/NlpTraceView';
import { StandaloneSemanticNetworkPage } from './components/StandaloneSemanticNetworkPage';
import { WauMinigame } from './components/WauMinigame';
import { SEMANTIC_NODES } from './expert/knowledgeBase';
import { getTimeGreeting } from './expert/nlpProcessor';
import {
  createInitialGreetingMessage,
  runExpertInference,
} from './expert/inferenceEngine';
import { ChatLanguage, ChatMessage, StudioTab } from './types/chat';
import { kingVoiceAudio } from './utils/kingVoiceAudio';

const VISITOR_STORAGE_KEY = 'king_kangkang_visitor_name';
const LANGUAGE_STORAGE_KEY = 'king_kangkang_language';

function formatClock(date: Date = new Date()): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function buildOpeningMessage(
  savedName: string | null,
  language: ChatLanguage = 'en',
): {
  message: ChatMessage;
  awaitingName: boolean;
} {
  const now = new Date();
  const initial = createInitialGreetingMessage(savedName, now, language);
  return {
    message: {
      id: `bot-init-${now.getTime()}`,
      sender: 'bot',
      text: initial.text,
      timestamp: formatClock(now),
      language: initial.language,
      activeNodeIds: initial.activeNodeIds,
      activeEdgeIds: initial.activeEdgeIds,
      ruleFired: initial.ruleFired,
      engine: 'expert-system',
    },
    awaitingName: initial.awaitingName,
  };
}

export default function App() {
  const [userName, setUserName] = useState<string | null>(() => {
    try {
      return localStorage.getItem(VISITOR_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const [chatLanguage, setChatLanguage] = useState<ChatLanguage>(() => {
    try {
      return localStorage.getItem(LANGUAGE_STORAGE_KEY) === 'ms' ? 'ms' : 'en';
    } catch {
      return 'en';
    }
  });

  const isStandaloneSemanticRoute =
    typeof window !== 'undefined' && window.location.pathname === '/semantic-network';

  const initialSearchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const autostartMinigame = initialSearchParams?.get('autostart') === '1';
  const initialMinigameOpen =
    typeof window !== 'undefined' &&
    (window.location.pathname === '/minigame' || Boolean(initialSearchParams?.has('autostart')));

  const [showMinigame, setShowMinigame] = useState<boolean>(initialMinigameOpen);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [awaitingName, setAwaitingName] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<StudioTab>('anatomy');
  const [mobilePane, setMobilePane] = useState<'chat' | 'studio'>('chat');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isLoadingVoice, setIsLoadingVoice] = useState<boolean>(false);
  const [speechLevel, setSpeechLevel] = useState<number>(0);
  const [activeWordIndex, setActiveWordIndex] = useState<number>(-1);
  const [busurActive, setBusurActive] = useState<boolean>(false);
  const [awaitingAutoplayUnlock, setAwaitingAutoplayUnlock] = useState<boolean>(false);
  const [voiceUnavailable, setVoiceUnavailable] = useState<boolean>(false);

  const pendingAutoplayMsgRef = useRef<ChatMessage | null>(null);
  const voiceEnabledRef = useRef<boolean>(voiceEnabled);
  voiceEnabledRef.current = voiceEnabled;
  const chatLanguageRef = useRef<ChatLanguage>(chatLanguage);
  chatLanguageRef.current = chatLanguage;

  const timeGreeting = getTimeGreeting(new Date(), chatLanguage);

  const clearPendingAutoplay = useCallback(() => {
    pendingAutoplayMsgRef.current = null;
    setAwaitingAutoplayUnlock(false);
  }, []);

  const handleStopVoice = useCallback(() => {
    clearPendingAutoplay();
    kingVoiceAudio.stop();
    setSpeakingMessageId(null);
    setIsLoadingVoice(false);
    setVoiceUnavailable(false);
    setSpeechLevel(0);
    setActiveWordIndex(-1);
  }, [clearPendingAutoplay]);

  const handleSpeakMessage = useCallback(
    (msg: ChatMessage, options?: { autoplay?: boolean }) => {
      setVoiceUnavailable(false);
      if (!options?.autoplay) {
        clearPendingAutoplay();
        kingVoiceAudio.unlock();
        setSpeakingMessageId(msg.id);
        setIsLoadingVoice(true);
        setSpeechLevel(0);
        setActiveWordIndex(-1);
      }

      void kingVoiceAudio.speak(
        msg.text,
        {
          onLoading: () => {
            setSpeakingMessageId(msg.id);
            setIsLoadingVoice(true);
            setActiveWordIndex(-1);
          },
          onStart: () => {
            clearPendingAutoplay();
            setVoiceUnavailable(false);
            setIsLoadingVoice(false);
            setSpeakingMessageId(msg.id);
            setSpeechLevel(0.25);
          },
          onLevel: (lvl) => setSpeechLevel(lvl),
          onWordIndex: (wordIdx) => setActiveWordIndex(wordIdx),
          onAutoplayBlocked: () => {
            setIsLoadingVoice(false);
            setSpeakingMessageId((curr) => (curr === msg.id ? null : curr));
            setSpeechLevel(0);
            setActiveWordIndex(-1);
            pendingAutoplayMsgRef.current = msg;
            setAwaitingAutoplayUnlock(true);
          },
          onUnavailable: () => {
            setIsLoadingVoice(false);
            setSpeakingMessageId((curr) => (curr === msg.id ? null : curr));
            setSpeechLevel(0);
            setActiveWordIndex(-1);
            setVoiceUnavailable(true);
          },
          onEnd: () => {
            setIsLoadingVoice(false);
            setSpeakingMessageId((curr) => (curr === msg.id ? null : curr));
            setSpeechLevel(0);
            setActiveWordIndex(-1);
          },
        },
        {
          autoplay: options?.autoplay,
          language: msg.language ?? chatLanguageRef.current,
        },
      );
    },
    [clearPendingAutoplay],
  );

  const handleToggleVoice = useCallback(() => {
    clearPendingAutoplay();
    setVoiceUnavailable(false);
    kingVoiceAudio.unlock();
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (!next) {
        kingVoiceAudio.stop();
        setSpeakingMessageId(null);
        setIsLoadingVoice(false);
        setSpeechLevel(0);
        setActiveWordIndex(-1);
      } else {
        kingVoiceAudio.playBusurHum(true);
      }
      return next;
    });
  }, [clearPendingAutoplay]);

  const handlePlayBusurHum = useCallback(() => {
    clearPendingAutoplay();
    kingVoiceAudio.unlock();
    kingVoiceAudio.playBusurHum(false);
    setBusurActive(true);
    window.setTimeout(() => {
      setBusurActive(false);
    }, 1050);
  }, [clearPendingAutoplay]);

  // Chatbot starts with the first message and speaks it automatically
  useEffect(() => {
    const { message, awaitingName: shouldAwait } = buildOpeningMessage(
      userName,
      chatLanguageRef.current,
    );
    setMessages([message]);
    setAwaitingName(shouldAwait);

    if (!isStandaloneSemanticRoute && !initialMinigameOpen) {
      handleSpeakMessage(message, { autoplay: true });
    }

    return () => {
      kingVoiceAudio.stop();
    };
  }, []); // Run once on initial boot with persisted visitor name and language

  // If browser autoplay policy paused initial audio, start the welcome voice on first gesture
  useEffect(() => {
    if (!awaitingAutoplayUnlock) return;

    const handleFirstInteraction = () => {
      kingVoiceAudio.unlock();
      window.setTimeout(() => {
        const pending = pendingAutoplayMsgRef.current;
        if (pending && voiceEnabledRef.current) {
          pendingAutoplayMsgRef.current = null;
          setAwaitingAutoplayUnlock(false);
          handleSpeakMessage(pending);
        }
      }, 0);
    };

    window.addEventListener('pointerdown', handleFirstInteraction, {
      capture: true,
      once: true,
    });
    window.addEventListener('keydown', handleFirstInteraction, {
      capture: true,
      once: true,
    });

    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction, {
        capture: true,
      });
      window.removeEventListener('keydown', handleFirstInteraction, {
        capture: true,
      });
    };
  }, [awaitingAutoplayUnlock, handleSpeakMessage]);

  const handleChangeLanguage = useCallback(
    (nextLang: ChatLanguage) => {
      if (nextLang === chatLanguageRef.current) return;
      setChatLanguage(nextLang);
      chatLanguageRef.current = nextLang;
      try {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang);
      } catch {
        // Ignore storage error
      }

      if (messages.length <= 1 && (!messages[0] || messages[0].sender === 'bot')) {
        handleStopVoice();
        kingVoiceAudio.unlock();
        const { message, awaitingName: shouldAwait } = buildOpeningMessage(userName, nextLang);
        setMessages([message]);
        setAwaitingName(shouldAwait);
        if (voiceEnabledRef.current) {
          handleSpeakMessage(message);
        }
      }
    },
    [messages, userName, handleStopVoice, handleSpeakMessage],
  );

  const handleNewVisitor = useCallback(() => {
    handleStopVoice();
    kingVoiceAudio.unlock();
    try {
      localStorage.removeItem(VISITOR_STORAGE_KEY);
    } catch {
      // Ignore storage failures in private sessions
    }
    setUserName(null);
    const { message, awaitingName: shouldAwait } = buildOpeningMessage(
      null,
      chatLanguageRef.current,
    );
    setMessages([message]);
    setAwaitingName(shouldAwait);
    setMobilePane('chat');
    if (voiceEnabledRef.current) {
      handleSpeakMessage(message);
    } else {
      void kingVoiceAudio.prefetch(message.text, chatLanguageRef.current);
    }
  }, [handleStopVoice, handleSpeakMessage]);

  const handleSendMessage = useCallback(
    async (rawText: string) => {
      clearPendingAutoplay();
      kingVoiceAudio.unlock();
      const now = new Date();
      const currentLang = chatLanguageRef.current;

      const lastBotMessage = [...messages].reverse().find((m) => m.sender === 'bot');
      const inference = runExpertInference(
        rawText,
        userName,
        awaitingName,
        now,
        lastBotMessage
          ? { ruleFired: lastBotMessage.ruleFired, text: lastBotMessage.text }
          : undefined,
        currentLang,
      );

      if (inference.language !== currentLang) {
        setChatLanguage(inference.language);
        chatLanguageRef.current = inference.language;
        try {
          localStorage.setItem(LANGUAGE_STORAGE_KEY, inference.language);
        } catch {
          // Ignore storage error
        }
      }

      const userMsg: ChatMessage = {
        id: `user-${now.getTime()}`,
        sender: 'user',
        text: rawText,
        timestamp: formatClock(now),
        language: inference.language,
      };

      // Update remembered visitor name
      if (inference.updatedUserName && inference.updatedUserName !== userName) {
        setUserName(inference.updatedUserName);
        try {
          localStorage.setItem(VISITOR_STORAGE_KEY, inference.updatedUserName);
        } catch {
          // Ignore storage error
        }
      }
      setAwaitingName(inference.stillAwaitingName);
      setMessages((prev) => [...prev, userMsg]);

      const shouldEnrichWithServer =
        inference.analysis.isValid &&
        inference.analysis.detectedIntent !== 'off_topic' &&
        inference.analysis.detectedIntent !== 'name_intro' &&
        inference.analysis.detectedIntent !== 'farewell';

      let finalReply = inference.replyText;
      let engineUsed: 'expert-system' | 'hybrid-gemini-expert' = 'expert-system';

      if (shouldEnrichWithServer) {
        setIsSending(true);
        try {
          const activeNodeSummaries = inference.activeNodeIds
            .map((id) => SEMANTIC_NODES.find((n) => n.id === id))
            .filter(Boolean)
            .map((n) => `${n!.label} (${n!.malayTerm ?? ''}): ${n!.facts.join(' ')}`);

          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 2100);

          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              userMessage: rawText,
              userName: inference.updatedUserName,
              timeGreeting: getTimeGreeting(now, inference.language),
              language: inference.language,
              intent: inference.analysis.detectedIntent,
              ruleFired: inference.ruleFired,
              activeNodeSummaries,
              deterministicReply: inference.replyText,
              conversationHistory: messages.slice(-4).map((m) => ({
                role: m.sender === 'user' ? 'user' : 'assistant',
                text: m.text,
              })),
            }),
          });
          clearTimeout(timeoutId);

          if (res.ok) {
            const data = (await res.json()) as {
              text?: string;
              engine?: 'expert-system' | 'hybrid-gemini-expert';
            };
            if (data.text) {
              finalReply = data.text;
              engineUsed = data.engine ?? 'expert-system';
            }
          }
        } catch {
          // Graceful deterministic fallback
        } finally {
          setIsSending(false);
        }
      }

      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        sender: 'bot',
        text: finalReply,
        timestamp: formatClock(new Date()),
        language: inference.language,
        activeNodeIds: inference.activeNodeIds,
        activeEdgeIds: inference.activeEdgeIds,
        ruleFired: inference.ruleFired,
        matchedDiagnosis: inference.matchedDiagnosis,
        analysis: inference.analysis,
        engine: engineUsed,
      };

      setMessages((prev) => [...prev, botMsg]);
      if (voiceEnabled) {
        handleSpeakMessage(botMsg);
      } else {
        void kingVoiceAudio.prefetch(botMsg.text, inference.language);
      }
    },
    [
      userName,
      awaitingName,
      messages,
      voiceEnabled,
      handleSpeakMessage,
      clearPendingAutoplay,
    ],
  );

  const handleAskFromStudio = useCallback(
    (question: string) => {
      setMobilePane('chat');
      void handleSendMessage(question);
    },
    [handleSendMessage],
  );

  const handleSelectStudioTab = useCallback((tab: StudioTab) => {
    setActiveTab(tab);
    setMobilePane('studio');
  }, []);

  const latestBotMessage = [...messages]
    .reverse()
    .find((m) => m.sender === 'bot' && m.analysis);

  if (isStandaloneSemanticRoute) {
    return <StandaloneSemanticNetworkPage />;
  }

  if (showMinigame) {
    return (
      <WauMinigame
        autostart={autostartMinigame}
        language={chatLanguage}
        onChangeLanguage={handleChangeLanguage}
        onExitToAtelier={() => {
          setShowMinigame(false);
          if (
            typeof window !== 'undefined' &&
            (window.location.pathname === '/minigame' || window.location.search.includes('autostart'))
          ) {
            window.history.replaceState({}, '', '/');
          }
        }}
      />
    );
  }

  const isMs = chatLanguage === 'ms';

  return (
    <div id="top" className="min-h-screen bg-[#FAF7F0] text-[#1C1917]">
      <TopBar
        activeTab={activeTab}
        language={chatLanguage}
        onChangeLanguage={handleChangeLanguage}
        onSelectTab={handleSelectStudioTab}
        onOpenMinigame={() => setShowMinigame(true)}
        onNewVisitor={handleNewVisitor}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8">
        {/* Mobile Pane Switcher */}
        <div className="mb-4 flex gap-1.5 rounded-lg border border-[#E2D9C8] bg-[#F2ECE0] p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane('chat')}
            className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors ${
              mobilePane === 'chat'
                ? 'bg-white text-[#1C1917] shadow-sm'
                : 'text-[#57534E]'
            }`}
          >
            {isMs ? 'Sembang Diraja' : 'Royal Chat'}
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('studio')}
            className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors ${
              mobilePane === 'studio'
                ? 'bg-white text-[#1C1917] shadow-sm'
                : 'text-[#57534E]'
            }`}
          >
            {isMs ? 'Studio Ilmu' : 'Knowledge Studio'}
          </button>
          <button
            type="button"
            onClick={() => setShowMinigame(true)}
            className="flex-1 rounded-md py-2 text-xs font-semibold text-[#B45309] transition-colors hover:bg-white/60"
          >
            {isMs ? 'Permainan' : 'Minigame'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:h-[calc(100vh-112px)] lg:min-h-[600px] lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)]">
          {/* Primary Chat Atelier (Left 7 cols) */}
          <div
            className={`lg:col-span-7 lg:h-full lg:min-h-0 lg:overflow-hidden ${
              mobilePane === 'chat' ? 'block' : 'hidden lg:block'
            }`}
          >
            <ChatPanel
              messages={messages}
              userName={userName}
              language={chatLanguage}
              timeGreeting={timeGreeting}
              isSending={isSending}
              voiceEnabled={voiceEnabled}
              speakingMessageId={speakingMessageId}
              isLoadingVoice={isLoadingVoice}
              speechLevel={speechLevel}
              activeWordIndex={activeWordIndex}
              busurActive={busurActive}
              awaitingAutoplayUnlock={awaitingAutoplayUnlock}
              voiceUnavailable={voiceUnavailable}
              onChangeLanguage={handleChangeLanguage}
              onToggleVoice={handleToggleVoice}
              onSpeakMessage={handleSpeakMessage}
              onStopVoice={handleStopVoice}
              onPlayBusurHum={handlePlayBusurHum}
              onSendMessage={(txt) => void handleSendMessage(txt)}
            />
          </div>

          {/* Interactive Knowledge Studio (Right 5 cols) */}
          <aside
            aria-label={isMs ? 'Studio Ilmu Wau Kangkang Kedah' : 'Kedah Wau Kangkang Knowledge Studio'}
            className={`flex flex-col overflow-hidden rounded-xl border border-[#E2D9C8] bg-white lg:col-span-5 lg:h-full lg:min-h-0 ${
              mobilePane === 'studio' ? 'block' : 'hidden lg:flex'
            }`}
          >
            {/* Studio Sub-Navigation Tabs (Mobile/Tablet only; desktop uses TopBar) */}
            <div
              role="tablist"
              aria-label={isMs ? 'Tab Studio Ilmu' : 'Knowledge Studio Tabs'}
              className="grid grid-cols-3 border-b border-[#E2D9C8] bg-[#F7F3EA] p-1.5 gap-1 lg:hidden"
            >
              {(
                [
                  { id: 'anatomy', labelEn: 'Anatomy', labelMs: 'Anatomi' },
                  { id: 'doctor', labelEn: 'Doctor', labelMs: 'Doktor' },
                  { id: 'nlp', labelEn: 'NLP', labelMs: 'NLP' },
                ] as const
              ).map((tab) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-md px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#115E59] ${
                      isSelected
                        ? 'bg-white text-[#115E59] shadow-sm'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {isMs ? tab.labelMs : tab.labelEn}
                  </button>
                );
              })}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              {activeTab === 'anatomy' && (
                <AnatomyCraftView
                  language={chatLanguage}
                  onAskAboutPart={handleAskFromStudio}
                />
              )}

              {activeTab === 'doctor' && (
                <FlightDoctorView
                  language={chatLanguage}
                  onSendDiagnosisToChat={handleAskFromStudio}
                />
              )}

              {activeTab === 'nlp' && (
                <NlpTraceView
                  language={chatLanguage}
                  latestBotMessage={latestBotMessage}
                  userName={userName}
                />
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
