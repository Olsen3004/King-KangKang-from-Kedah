import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Music,
  Play,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChatLanguage, ChatMessage } from '../types/chat';
import { FormattedProse } from './FormattedProse';
import { KingKangKangAvatar } from './KingKangKangAvatar';

const HERO_PATH = '/src/assets/images/wau_kangkang_hero_1794768856663.jpg';

interface ChatPanelProps {
  messages: ChatMessage[];
  userName: string | null;
  language: ChatLanguage;
  timeGreeting: string;
  isSending: boolean;
  voiceEnabled: boolean;
  speakingMessageId: string | null;
  isLoadingVoice: boolean;
  speechLevel: number;
  activeWordIndex: number;
  busurActive: boolean;
  awaitingAutoplayUnlock?: boolean;
  voiceUnavailable?: boolean;
  onChangeLanguage: (lang: ChatLanguage) => void;
  onToggleVoice: () => void;
  onSpeakMessage: (msg: ChatMessage) => void;
  onStopVoice: () => void;
  onPlayBusurHum: () => void;
  onSendMessage: (text: string) => void;
}

const OPTIONAL_TOPIC_STARTERS = [
  {
    label: 'Origin in Kedah',
    prompt: 'Where did Wau Kangkang originate in Kedah and why is it flown after harvest?',
  },
  {
    label: 'Why "Kangkang"?',
    prompt: 'Why is this kite named Wau Kangkang and what does its splayed silhouette symbolize?',
  },
  {
    label: 'Bamboo Curing',
    prompt: 'How do traditional Kedah artisans select and cure bamboo for the kite frame?',
  },
  {
    label: 'Sobek Paper Art',
    prompt: 'How are traditional floral sobek patterns carved and pasted onto Wau Kangkang?',
  },
  {
    label: 'Singing Busur Bow',
    prompt: 'How does the busur humming bow produce its resonant sound in the sky?',
  },
  {
    label: 'Fix Spinning Kite',
    prompt: 'My Wau Kangkang keeps spinning to one side when I fly it—how do I fix it?',
  },
];

const OPTIONAL_TOPIC_STARTERS_MS = [
  {
    label: 'Asal Usul di Kedah',
    prompt: 'Di manakah asal usul Wau Kangkang di Kedah dan mengapa ia dinaikkan selepas musim menuai?',
  },
  {
    label: 'Kenapa "Kangkang"?',
    prompt: 'Mengapakah wau ini dinamakan Wau Kangkang dan apakah maksud bentuk kaki terkangkangnya?',
  },
  {
    label: 'Rawatan Buluh',
    prompt: 'Bagaimanakah tukang wau Kedah memilih dan merendam buluh untuk rangka wau?',
  },
  {
    label: 'Seni Ukiran Sobek',
    prompt: 'Bagaimanakah corak bunga sobek diukir dan ditampal pada Wau Kangkang?',
  },
  {
    label: 'Busur Berdengung',
    prompt: 'Bagaimanakah busur menghasilkan bunyi dengungan yang merdu di langit?',
  },
  {
    label: 'Baiki Wau Berpusing',
    prompt: 'Wau Kangkang saya asyik berpusing ke satu arah semasa terbang—macam mana nak membaikinya?',
  },
];

export function ChatPanel({
  messages,
  userName,
  language,
  timeGreeting,
  isSending,
  voiceEnabled,
  speakingMessageId,
  isLoadingVoice,
  speechLevel,
  activeWordIndex,
  busurActive,
  awaitingAutoplayUnlock = false,
  voiceUnavailable = false,
  onChangeLanguage,
  onToggleVoice,
  onSpeakMessage,
  onStopVoice,
  onPlayBusurHum,
  onSendMessage,
}: ChatPanelProps) {
  const [inputValue, setInputValue] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [showTopicMenu, setShowTopicMenu] = useState(false);
  const [heroFailed, setHeroFailed] = useState(false);

  const isMs = language === 'ms';
  const topicStarters = isMs ? OPTIONAL_TOPIC_STARTERS_MS : OPTIONAL_TOPIC_STARTERS;

  const logRef = useRef<HTMLDivElement | null>(null);
  const isSpeaking = (speakingMessageId !== null && !isLoadingVoice) || busurActive;
  const latestBotMsg = [...messages].reverse().find((m) => m.sender === 'bot') ?? null;

  useEffect(() => {
    const el = logRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages.length, isSending]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed) {
      setInputError(
        isMs
          ? 'Sila taip mesej, nama anda, atau soalan tentang Wau Kangkang.'
          : 'Please enter a message, your name, or a question about Wau Kangkang.',
      );
      return;
    }
    setInputError(null);
    onSendMessage(trimmed);
    setInputValue('');
  };

  const handleTopicPick = (prompt: string) => {
    setShowTopicMenu(false);
    setInputError(null);
    onSendMessage(prompt);
  };

  return (
    <section
      aria-label="Conversation with King KangKang"
      className="flex h-[calc(100vh-176px)] min-h-[520px] flex-col overflow-hidden rounded-xl border border-[#E2D9C8] bg-white lg:h-full lg:min-h-0"
    >
      {/* Heritage Atelier Persona Banner */}
      <div className="border-b border-[#E2D9C8] bg-[#F7F3EA] px-5 py-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-[#D6CEBE] bg-[#E0F2FE] shadow-sm">
              <KingKangKangAvatar
                isSpeaking={isSpeaking}
                isThinking={isSending}
                speechLevel={speechLevel}
                animateIdle
              />
            </div>

            <div className="min-w-0">
              <h1 className="font-display text-lg font-semibold leading-tight text-[#1C1917] sm:text-xl">
                King KangKang
              </h1>
              <p className="mt-0.5 text-xs text-[#57534E]">
                <span>{timeGreeting}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{isMs ? 'Pakar Wau Kangkang Kedah' : 'Kedah Wau Kangkang Expert'}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span data-testid="visitor-name-label" className="font-medium text-[#115E59]">
                  {userName
                    ? `${isMs ? 'Pelawat' : 'Visitor'}: ${userName}`
                    : isMs
                      ? 'Pelawat: Tetamu'
                      : 'Visitor: Guest'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label={isMs ? 'Bahasa perbualan' : 'Chat language'}
              className="inline-flex rounded-lg border border-[#D6CEBE] bg-[#EFE9DC] p-0.5"
            >
              <button
                type="button"
                data-testid="lang-btn-en"
                aria-pressed={language === 'en'}
                onClick={() => onChangeLanguage('en')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#115E59] ${
                  language === 'en'
                    ? 'bg-white text-[#115E59] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                data-testid="lang-btn-ms"
                aria-pressed={language === 'ms'}
                onClick={() => onChangeLanguage('ms')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#115E59] ${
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
              aria-expanded={showTopicMenu}
              onClick={() => setShowTopicMenu((prev) => !prev)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-xs font-medium text-[#292524] transition-colors hover:border-[#115E59] hover:text-[#115E59] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#115E59]"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isMs ? 'Menu Topik' : 'Topic Menu'}</span>
              {showTopicMenu ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Optional Topic Menu */}
        {showTopicMenu && (
          <div className="mt-3 border-t border-[#E2D9C8] pt-3">
            <p className="mb-2 text-xs text-[#57534E]">
              {isMs
                ? 'Cadangan topik permulaan — atau taip sahaja sebarang soalan anda di bawah:'
                : 'Optional conversation starters — or simply type any question in your own words below:'}
            </p>
            <div className="flex flex-wrap gap-2">
              {topicStarters.map((topic) => (
                <button
                  key={topic.label}
                  type="button"
                  onClick={() => handleTopicPick(topic.prompt)}
                  className="rounded-lg border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#B45309] hover:bg-[#FEF8EE] hover:text-[#92400E] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#115E59]"
                >
                  {topic.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Live Animated AI Avatar & Sound Stage */}
      <div
        data-testid="ai-avatar-stage"
        data-speaking={String(isSpeaking)}
        className="relative w-full shrink-0 overflow-hidden border-b border-[#E2D9C8] bg-[#1C2A24]"
      >
        {!heroFailed ? (
          <img
            src={HERO_PATH}
            alt="Traditional Kedah Wau Kangkang kite soaring above golden rice paddy fields"
            referrerPolicy="no-referrer"
            onError={() => setHeroFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-[65%_22%]"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-r from-[#115E59] to-[#B45309]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#14201B]/90 via-[#14201B]/72 to-[#14201B]/45" />

        <div className="relative flex flex-col gap-3 px-4 py-3.5 text-white sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-3.5">
            <div
              className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 bg-[#7DD3FC] shadow-lg transition-all sm:h-24 sm:w-24 ${
                isSpeaking
                  ? 'border-[#FDE047] ring-4 ring-[#FDE047]/35'
                  : isSending
                    ? 'border-[#F59E0B] ring-2 ring-[#F59E0B]/35'
                    : 'border-[#FEF3C7]/85'
              }`}
            >
              <KingKangKangAvatar
                label="King KangKang, Royal Wau Kangkang Avatar with Crown"
                isSpeaking={isSpeaking}
                isThinking={isSending}
                speechLevel={speechLevel}
                animateIdle
              />
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <p className="font-display text-sm font-semibold tracking-wide text-white sm:text-base">
                  {isMs ? 'King KangKang · Pemandu Beranimasi' : 'King KangKang · Animated Guide'}
                </p>
                {/* Voice Equalizer Visualizer */}
                <span
                  aria-hidden="true"
                  className="inline-flex h-4 items-end gap-0.5"
                >
                  {[0, 1, 2, 3, 4].map((barIdx) => (
                    <span
                      key={barIdx}
                      style={{
                        animationDelay: `${barIdx * 90}ms`,
                        height: isSpeaking
                          ? `${Math.round(35 + ((speechLevel * 65 + barIdx * 17) % 65))}%`
                          : '26%',
                      }}
                      className={`w-0.5 rounded-full transition-all ${
                        isSpeaking
                          ? 'kkk-eq-bar bg-[#FDE047]'
                          : 'bg-white/45'
                      }`}
                    />
                  ))}
                </span>
              </div>

              <p className="text-xs text-[#E7E0D3]">
                {busurActive
                  ? isMs
                    ? 'Berdengung bersama busur buluh...'
                    : 'Humming with the bamboo busur bow...'
                  : isLoadingVoice
                    ? isMs
                      ? 'Menyediakan suara King KangKang...'
                      : 'Preparing King’s voice...'
                    : speakingMessageId
                      ? isMs
                        ? 'Sedang bertutur — seiring kata demi kata'
                        : 'Speaking aloud — synced word-by-word'
                      : isSending
                        ? isMs
                          ? 'Meneliti catatan bengkel Kedah...'
                          : 'Consulting the Kedah workshop notes...'
                        : awaitingAutoplayUnlock && voiceEnabled
                          ? isMs
                            ? 'Sentuh mana-mana atau tekan Sebut untuk mulakan suara alu-aluan'
                            : 'Tap anywhere or press Speak to start the welcome voice'
                          : voiceUnavailable && voiceEnabled
                            ? isMs
                              ? 'Suara belum bersedia — tekan Sebut untuk cuba lagi'
                              : 'Voice not ready right now — tap Speak to try again'
                            : voiceEnabled
                              ? isMs
                                ? 'Suara AI sedia — tekan Sebut atau hantar mesej'
                                : 'AI Voice ready — tap Speak or send a message'
                              : isMs
                                ? 'Suara AI dimatikan — tekan Bunyikan untuk mendengar'
                                : 'AI Voice muted — tap Unmute to hear replies'}
              </p>

              {/* Voice & Sound Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  aria-pressed={voiceEnabled}
                  aria-label={voiceEnabled ? 'Mute AI voice' : 'Unmute AI voice'}
                  onClick={onToggleVoice}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047] ${
                    voiceEnabled
                      ? 'border-[#5EEAD4]/60 bg-[#0F766E]/90 text-white hover:bg-[#0D9488]'
                      : 'border-white/30 bg-black/35 text-white/85 hover:bg-black/55'
                  }`}
                >
                  {voiceEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {voiceEnabled
                      ? isMs
                        ? 'Suara Aktif'
                        : 'Voice On'
                      : isMs
                        ? 'Senyap'
                        : 'Muted'}
                  </span>
                </button>

                {latestBotMsg && (
                  <button
                    type="button"
                    aria-label={
                      speakingMessageId ? 'Stop AI voice' : 'Speak latest reply'
                    }
                    onClick={() =>
                      speakingMessageId ? onStopVoice() : onSpeakMessage(latestBotMsg)
                    }
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#FDE68A]/60 bg-[#B45309]/90 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#D97706] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047]"
                  >
                    {speakingMessageId ? (
                      <>
                        <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                        <span>
                          {isLoadingVoice
                            ? isMs
                              ? 'Menyediakan...'
                              : 'Preparing...'
                            : isMs
                              ? 'Henti'
                              : 'Stop'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                        <span>{isMs ? 'Sebut' : 'Speak'}</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  aria-label="Play bamboo busur humming bow sound"
                  onClick={onPlayBusurHum}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-white/30 bg-black/35 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:border-[#FDE68A]/70 hover:bg-black/55 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047]"
                >
                  <Music className="h-3.5 w-3.5 text-[#FDE68A]" aria-hidden="true" />
                  <span>{isMs ? 'Bunyi Busur' : 'Busur Hum'}</span>
                </button>
              </div>
            </div>
          </div>

          <span className="hidden text-right text-[11px] font-medium text-white/80 xl:inline">
            {isMs ? 'Warisan Jelapang Padi' : 'Jelapang Padi Tradition'}
          </span>
        </div>
      </div>

      {/* Conversation Transcript */}
      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label="Chat messages"
        className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5"
      >
        {messages.map((msg) => {
          if (msg.sender === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[82%] rounded-2xl rounded-br-sm bg-[#115E59] px-4 py-3 text-[15px] leading-relaxed text-white">
                  <p>{msg.text}</p>
                  <div className="mt-1.5 text-right text-[11px] text-white/75">
                    {userName ?? (isMs ? 'Anda' : 'You')} · {msg.timestamp}
                  </div>
                </div>
              </div>
            );
          }

          const corrections = msg.analysis?.spellingCorrections ?? [];
          const isThisSpeaking = speakingMessageId === msg.id;
          const isActivelySpeaking = isThisSpeaking && !isLoadingVoice;

          return (
            <div key={msg.id} className="flex items-start gap-3">
              <div className="mt-0.5 h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[#D6CEBE] bg-[#E0F2FE]">
                <KingKangKangAvatar
                  isSpeaking={isActivelySpeaking}
                  speechLevel={isActivelySpeaking ? speechLevel : 0}
                />
              </div>

              <div className="max-w-[86%] space-y-2 rounded-2xl rounded-tl-sm border border-[#E7E0D3] bg-[#FAF7F0] px-4 py-3.5">
                <FormattedProse
                  text={msg.text}
                  activeWordIndex={isActivelySpeaking ? activeWordIndex : null}
                />

                {corrections.length > 0 && (
                  <p className="text-xs text-[#78716C]">
                    {isMs ? 'Ditafsirkan:' : 'Interpreted:'}{' '}
                    {corrections
                      .map((c) => `"${c.original}" ${isMs ? 'sebagai' : 'as'} "${c.corrected}"`)
                      .join(', ')}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-[#78716C]">
                    King KangKang · {msg.timestamp}
                  </p>
                  <button
                    type="button"
                    aria-label={
                      isThisSpeaking
                        ? 'Stop reading message'
                        : 'Listen to King KangKang message'
                    }
                    onClick={() =>
                      isThisSpeaking ? onStopVoice() : onSpeakMessage(msg)
                    }
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#115E59] ${
                      isThisSpeaking
                        ? 'bg-[#115E59] text-white'
                        : 'border border-[#D6CEBE] bg-white text-[#44403C] hover:border-[#115E59] hover:text-[#115E59]'
                    }`}
                  >
                    {isThisSpeaking ? (
                      <>
                        <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                        <span>
                          {isLoadingVoice
                            ? isMs
                              ? 'Memulakan...'
                              : 'Starting...'
                            : isMs
                              ? 'Henti'
                              : 'Stop'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3 w-3" aria-hidden="true" />
                        <span>{isMs ? 'Dengar' : 'Listen'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {isSending && (
          <div className="flex items-center gap-3 text-xs text-[#57534E]">
            <div className="h-8 w-8 overflow-hidden rounded-full border border-[#D6CEBE] bg-[#E0F2FE]">
              <KingKangKangAvatar isThinking animateIdle />
            </div>
            <span>
              {isMs
                ? 'King KangKang sedang meneliti rekod bengkel...'
                : 'King KangKang is consulting the workshop records...'}
            </span>
          </div>
        )}
      </div>

      {/* Chat Composer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-[#E2D9C8] bg-[#FAF7F0] px-4 py-3.5"
      >
        {inputError && (
          <p role="alert" className="mb-2 text-xs font-medium text-[#B91C1C]">
            {inputError}
          </p>
        )}
        <div className="flex items-center gap-2.5">
          <label htmlFor="chat-input" className="sr-only">
            Message King KangKang
          </label>
          <input
            id="chat-input"
            type="text"
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              if (inputError) setInputError(null);
            }}
            placeholder={
              isMs
                ? userName
                  ? `Tanya King KangKang tentang Wau Kangkang, ${userName}...`
                  : 'Kongsi nama anda atau tanya tentang Wau Kangkang Kedah...'
                : userName
                  ? `Ask King KangKang about Wau Kangkang, ${userName}...`
                  : 'Share your name or ask about Kedah’s Wau Kangkang...'
            }
            maxLength={500}
            className="min-h-[44px] flex-1 rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#115E59] focus:outline-none focus:ring-2 focus:ring-[#115E59]/20"
          />
          <button
            type="submit"
            disabled={isSending}
            aria-label={isMs ? 'Hantar mesej' : 'Send message'}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#115E59] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F4C48] disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#115E59]"
          >
            <span>{isMs ? 'Hantar' : 'Send'}</span>
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  );
}
