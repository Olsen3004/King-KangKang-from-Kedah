import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createInitialGameState, getSnapshot, resetForNewRun, SimulationSnapshot, stepSimulation, WauGameState } from '../game/wauFlightRules';
import { renderWauScene } from '../game/wauCanvasRenderer';
import { wauAudio } from '../game/wauAudio';
import { WauTutorialPanel } from './WauTutorialPanel';

interface WauMinigameProps { autostart?: boolean; onExitToAtelier: () => void; }
const BEST_SCORE_KEY = 'king_kangkang_minigame_best';

function BambooSocket({ full }: { full: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
      <rect x="7" y="3" width="10" height="18" rx="3" fill={full ? '#15803D' : '#1C1917'} fillOpacity={full ? 1 : 0.35} stroke="#1C1917" strokeWidth="2" />
      <line x1="7" y1="9" x2="17" y2="9" stroke="#FDE68A" strokeWidth="1.5" />
      <line x1="7" y1="15" x2="17" y2="15" stroke="#FDE68A" strokeWidth="1.5" />
      {full && <rect x="9" y="5" width="2" height="14" rx="1" fill="#86EFAC" fillOpacity="0.65" />}
    </svg>
  );
}

export function WauMinigame({ autostart = false, onExitToAtelier }: WauMinigameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bestStored = (() => { try { return Number(localStorage.getItem(BEST_SCORE_KEY) || 0) || 0; } catch { return 0; } })();

  const simRef = useRef<WauGameState>(createInitialGameState(1200, 720, bestStored));
  const inputRef = useRef({ upHeld: false, downHeld: false, pulseQueued: false });
  const pointerYRef = useRef<number | null>(null);
  const [hud, setHud] = useState<SimulationSnapshot>(() => getSnapshot(simRef.current));
  const [muted, setMuted] = useState(false);

  const syncBody = useCallback((phase: WauGameState['phase']) => {
    if (typeof document !== 'undefined') document.body.dataset.state = phase === 'victory' ? 'gameover' : phase;
  }, []);

  const clearInputs = useCallback(() => {
    inputRef.current = { upHeld: false, downHeld: false, pulseQueued: false };
    pointerYRef.current = null;
  }, []);

  const handleStart = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    clearInputs();
    resetForNewRun(simRef.current);
    syncBody('playing');
    setHud(getSnapshot(simRef.current));
    canvasRef.current?.focus();
  }, [clearInputs, syncBody]);

  const handlePause = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'playing' && s.phase !== 'paused') return;
    s.phase = s.phase === 'playing' ? 'paused' : 'playing';
    clearInputs(); syncBody(s.phase); setHud(getSnapshot(s));
    if (s.phase === 'playing') canvasRef.current?.focus();
  }, [clearInputs, syncBody]);

  const handleToggleMute = useCallback(() => setMuted((m) => { wauAudio.setMuted(!m); return !m; }), []);

  useEffect(() => {
    if (autostart) handleStart(); else syncBody('title');
    return () => { if (typeof document !== 'undefined') delete document.body.dataset.state; };
  }, [autostart, handleStart, syncBody]);

  useEffect(() => {
    const box = containerRef.current, cvs = canvasRef.current;
    if (!box || !cvs) return;
    const resize = () => {
      const r = box.getBoundingClientRect();
      const w = Math.max(320, Math.round(r.width)), h = Math.max(420, Math.round(r.height));
      cvs.width = w; cvs.height = h;
      simRef.current.width = w; simRef.current.height = h; simRef.current.kiteX = Math.round(w * 0.24);
      simRef.current.kiteY = simRef.current.phase === 'title' || simRef.current.elapsedSeconds < 0.05
        ? Math.round(h * 0.44) : Math.max(52, Math.min(h - 108, simRef.current.kiteY));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const p = simRef.current.phase;
      if (p === 'title' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); handleStart(); return; }
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (p === 'playing' || p === 'paused') { e.preventDefault(); handlePause(); } return; }
      if (e.key === 'm' || e.key === 'M') { handleToggleMute(); return; }
      if ((e.key === 'r' || e.key === 'R') && p !== 'title') { handleStart(); return; }
      if (p !== 'playing') return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); inputRef.current.upHeld = true; }
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); inputRef.current.downHeld = true; }
      else if (e.key === ' ') { e.preventDefault(); if (!e.repeat) inputRef.current.pulseQueued = true; }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') inputRef.current.upHeld = false;
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') inputRef.current.downHeld = false;
    };
    window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs); document.addEventListener('visibilitychange', clearInputs);
    return () => {
      window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs); document.removeEventListener('visibilitychange', clearInputs);
    };
  }, [clearInputs, handlePause, handleStart, handleToggleMute]);

  useEffect(() => {
    let rafId = 0, last = performance.now(), hudAccum = 0, clock = 0;
    const frame = (now: number) => {
      const rawDt = (now - last) / 1000;
      last = now; clock += Math.min(rawDt, 0.05);
      const s = simRef.current;
      const diffY = pointerYRef.current !== null && s.phase === 'playing' ? pointerYRef.current - s.kiteY : 0;
      const ev = stepSimulation(s, rawDt, {
        upHeld: inputRef.current.upHeld || diffY < -14,
        downHeld: inputRef.current.downHeld || diffY > 14,
        pulseJustPressed: inputRef.current.pulseQueued,
      });
      inputRef.current.pulseQueued = false;

      if (ev.pulsedBusur) wauAudio.playBusurPulse();
      if (ev.pickedUpPadi) wauAudio.playPickup(false);
      if (ev.pickedUpRing) wauAudio.playPickup(true);
      if (ev.hawkTelegraphed) wauAudio.playHawkTelegraph();
      if (ev.tookDamage) wauAudio.playDamage();
      if (ev.outcomeReached) {
        if (ev.outcomeReached === 'victory') wauAudio.playVictory();
        syncBody('gameover');
        try { localStorage.setItem(BEST_SCORE_KEY, String(s.bestScore)); } catch { /* ignore */ }
        setHud(getSnapshot(s));
      }

      const ctx = canvasRef.current?.getContext('2d', { alpha: false, willReadFrequently: true });
      if (ctx) renderWauScene(ctx, s, clock);
      hudAccum += rawDt;
      if (s.phase === 'playing' && hudAccum >= 0.08) { hudAccum = 0; setHud(getSnapshot(s)); }
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [syncBody]);

  const onPtr = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (simRef.current.phase !== 'playing') return;
    pointerYRef.current = e.clientY - e.currentTarget.getBoundingClientRect().top;
  };

  const busurReady = hud.busurCooldown <= 0;
  const busurPct = Math.max(0, Math.min(100, Math.round((1 - hud.busurCooldown / hud.busurMaxCooldown) * 100)));
  const distPct = Math.min(100, Math.round((hud.distance / hud.targetDistance) * 100));

  return (
    <div ref={containerRef} className="fixed inset-0 z-50 overflow-hidden bg-[#FEF3C7] select-none">
      <canvas
        ref={canvasRef} tabIndex={0} data-testid="wau-game-canvas" aria-label="Wau Kangkang Sky Flight Minigame Canvas"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); onPtr(e); }}
        onPointerMove={(e) => { if (e.buttons > 0 || e.pointerType === 'touch') onPtr(e); }}
        onPointerUp={() => { pointerYRef.current = null; }} onPointerCancel={() => { pointerYRef.current = null; }}
        className="block h-full w-full touch-none outline-none"
      />

      {hud.phase === 'title' && (
        <div className="pointer-events-none fixed inset-0 overflow-y-auto p-5 sm:p-8 lg:p-12">
          <div className="pointer-events-auto max-w-lg space-y-4 sm:pt-4">
            <svg viewBox="0 0 380 96" className="h-auto w-full max-w-[330px]" role="img" aria-label="Angin Timur Wau Kangkang">
              <path d="M 18 22 Q 95 2 172 22" fill="none" stroke="#B45309" strokeWidth="3.5" strokeLinecap="round" />
              <text x="8" y="54" fontFamily="Fraunces, Georgia, serif" fontSize="36" fontWeight="700" fill="#1C1917">Angin Timur</text>
              <text x="10" y="82" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="16" fontWeight="700" letterSpacing="0.8" fill="#115E59">Wau Kangkang Sky Flight</text>
            </svg>
            <p className="rounded-lg bg-[#FAF7F0]/70 px-2.5 py-1.5 text-sm leading-relaxed text-[#1C1917] sm:bg-transparent sm:p-0">
              Ride post-harvest east monsoon winds across Kedah’s golden paddy fields. Gather rice sheaves, pulse your <em>busur</em> bow, and clear 1,500 meters cleanly.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" data-start="true" onClick={handleStart} className="rounded-lg bg-[#115E59] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#0F4C48]">Launch Wau</button>
              <button type="button" onClick={onExitToAtelier} className="rounded-lg border border-[#78350F]/40 bg-[#FAF7F0] px-5 py-3 text-sm font-semibold text-[#1C1917] hover:border-[#115E59] hover:text-[#115E59]">Back to Atelier</button>
            </div>
            <WauTutorialPanel />
          </div>
        </div>
      )}

      {hud.phase !== 'title' && (
        <div className="pointer-events-none fixed inset-0 flex flex-col justify-between p-2.5 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2 sm:flex-nowrap sm:gap-4">
            <div className="order-1 flex flex-col gap-1.5 rounded-xl border border-[#78350F]/30 bg-[#FAF7F0]/90 px-2.5 py-2 shadow-sm sm:gap-2 sm:px-3.5 sm:py-2.5">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#57534E] sm:text-[11px]">Frame</span>
                <div className="flex items-center gap-0.5 sm:gap-1" aria-label={`Bamboo integrity ${hud.integrity} of ${hud.maxIntegrity}`}>
                  {Array.from({ length: hud.maxIntegrity }).map((_, i) => <BambooSocket key={i} full={i < hud.integrity} />)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#57534E] whitespace-nowrap sm:text-[11px]">Busur<span className="hidden sm:inline"> [Space]</span></span>
                <div className="h-2 w-16 overflow-hidden rounded-full bg-[#E2D9C8] sm:w-24">
                  <div className="h-full transition-transform duration-75" style={{ width: '100%', transform: `scaleX(${busurPct / 100})`, transformOrigin: 'left', backgroundColor: busurReady ? '#B45309' : '#78716C' }} />
                </div>
              </div>
            </div>

            <div className="order-3 mx-auto flex w-full items-center justify-between gap-3 rounded-xl border border-[#78350F]/30 bg-[#FAF7F0]/90 px-3 py-1.5 shadow-sm sm:order-2 sm:mx-0 sm:w-auto sm:justify-start sm:gap-5 sm:px-4 sm:py-2">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#57534E] whitespace-nowrap">{hud.phaseLabel}</div>
                <div className="font-mono text-sm font-bold tabular-nums text-[#1C1917] whitespace-nowrap sm:text-lg">{hud.distance} / {hud.targetDistance} m</div>
                <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-[#E2D9C8] sm:w-32"><div className="h-full bg-[#115E59]" style={{ width: `${distPct}%` }} /></div>
              </div>
              <div className="border-l border-[#E2D9C8] pl-3 sm:pl-4">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#57534E] whitespace-nowrap">Score · {hud.streak}x</div>
                <div data-testid="game-score" className="font-mono text-xl font-bold leading-none tabular-nums text-[#B45309] sm:text-2xl">{hud.score}</div>
              </div>
            </div>

            <div className="order-2 pointer-events-auto flex items-center gap-1.5 sm:order-3">
              {[
                { label: muted ? 'Unmute audio (M)' : 'Mute audio (M)', fn: handleToggleMute, icon: <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 5L6 9H2v6h4l5 4V5z" />{muted ? <path d="M23 9l-6 6M17 9l6 6" /> : <path d="M15.5 8.5a5 5 0 010 7M19 5a9 9 0 010 14" />}</svg> },
                { label: 'Pause game (P)', fn: handlePause, icon: <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg> },
                { label: 'Restart flight (R)', fn: handleStart, icon: <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg> },
              ].map((b) => (
                <button key={b.label} type="button" tabIndex={-1} aria-label={b.label} onClick={(e) => { e.currentTarget.blur(); b.fn(); }}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#78350F]/30 bg-[#FAF7F0]/90 text-[#1C1917] hover:border-[#115E59] sm:h-10 sm:w-10">{b.icon}</button>
              ))}
            </div>
          </div>

          {hud.phase === 'playing' && (
            <div className="flex items-end justify-between gap-3">
              {hud.elapsedSeconds < 5 ? (
                <div data-testid="flight-quick-hint" className="mx-auto hidden rounded-lg border border-[#78350F]/25 bg-[#FAF7F0]/90 px-4 py-2 text-xs font-medium text-[#292524] shadow-sm sm:block">
                  Hold <strong className="text-[#115E59]">W / ↑</strong> or <strong className="text-[#115E59]">S / ↓</strong> (or Drag) to steer · Press <strong className="text-[#B45309]">Space</strong> to repel storm clouds &amp; attract padi
                </div>
              ) : <span />}
              <div className="pointer-events-auto flex justify-end sm:hidden">
                <button type="button" onClick={() => { inputRef.current.pulseQueued = true; }} disabled={!busurReady}
                  className="rounded-full bg-[#B45309] px-5 py-3 text-xs font-bold text-white shadow-md disabled:opacity-50">
                  {busurReady ? 'Pulse Busur' : `Wait ${hud.busurCooldown}s`}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-[#1C1917]/55 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#D6CEBE] bg-[#FAF7F0] p-6 text-center shadow-xl">
            <h2 className="font-display text-2xl font-semibold text-[#1C1917]">Flight Paused</h2>
            <p className="mt-1 text-xs text-[#57534E]">Holding altitude at {hud.distance} m · Score {hud.score}</p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button type="button" onClick={handlePause} className="rounded-lg bg-[#115E59] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F4C48]">Resume Flight</button>
              <button type="button" onClick={handleStart} className="rounded-lg border border-[#D6CEBE] bg-white px-4 py-2.5 text-sm font-semibold text-[#1C1917] hover:border-[#B45309]">Restart</button>
              <button type="button" onClick={() => { simRef.current.phase = 'title'; clearInputs(); syncBody('title'); setHud(getSnapshot(simRef.current)); }}
                className="rounded-lg border border-[#D6CEBE] bg-white px-4 py-2.5 text-sm font-semibold text-[#57534E] hover:text-[#1C1917]">Title Screen</button>
              <button type="button" onClick={onExitToAtelier} className="pt-1 text-xs font-medium text-[#115E59] underline underline-offset-4">Return to King KangKang Atelier</button>
            </div>
          </div>
        </div>
      )}

      {(hud.phase === 'victory' || hud.phase === 'gameover') && (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-[#1C1917]/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#D6CEBE] bg-[#FAF7F0] p-6 text-center shadow-xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309]">{hud.phase === 'victory' ? 'Harvest Flight Complete' : 'Bamboo Frame Snapped'}</p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-[#1C1917]">{hud.phase === 'victory' ? 'Master of Angin Timur' : 'Down Over the Bendang'}</h2>
            <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-[#E2D9C8] bg-white p-3.5">
              {[['Score', hud.score, 'text-[#115E59]'], ['Distance', `${hud.distance} m`, 'text-[#1C1917]'], ['Best', hud.bestScore, 'text-[#B45309]']].map(([k, v, c]) => (
                <div key={String(k)}><div className="text-[11px] text-[#57534E]">{k}</div><div className={`font-mono text-lg font-bold tabular-nums ${c}`}>{v}</div></div>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button type="button" data-start="true" onClick={handleStart} className="rounded-lg bg-[#115E59] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F4C48]">{hud.phase === 'victory' ? 'Fly Again' : 'Try Again'}</button>
              <button type="button" onClick={onExitToAtelier} className="rounded-lg border border-[#D6CEBE] bg-white px-5 py-2.5 text-sm font-semibold text-[#1C1917] hover:border-[#115E59]">Back to Atelier</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
