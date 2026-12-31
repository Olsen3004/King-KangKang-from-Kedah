export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';
export type HazardKind = 'squall' | 'hawk' | 'trellis';

export interface HazardEntity {
  active: boolean; id: number; kind: HazardKind; x: number; y: number; vx: number; vy: number;
  radius: number; phaseTimer: number; baseY: number; telegraphed: boolean; hitAlready: boolean;
}
export interface PickupEntity {
  active: boolean; id: number; kind: 'padi' | 'ring'; x: number; y: number; vx: number; radius: number; bobPhase: number;
}
export interface ParticleSlot {
  active: boolean; x: number; y: number; vx: number; vy: number; life: number; maxLife: number;
  size: number; color: string; kind: 'petal' | 'wind' | 'ring';
}
export interface InputState { upHeld: boolean; downHeld: boolean; pulseJustPressed: boolean; }
export interface SimulationSnapshot {
  phase: GamePhase; score: number; bestScore: number; distance: number; targetDistance: number;
  integrity: number; maxIntegrity: number; streak: number; busurCooldown: number;
  busurMaxCooldown: number; elapsedSeconds: number; phaseLabel: string; phaseLabelMs: string;
}
export interface WauGameState {
  phase: GamePhase; width: number; height: number; kiteX: number; kiteY: number; kiteVy: number; kiteTilt: number;
  integrity: number; maxIntegrity: number; invulnTimer: number; hitFlashTimer: number; hitstopTimer: number; trauma: number;
  score: number; bestScore: number; distance: number; targetDistance: number; elapsedSeconds: number; streak: number;
  busurCooldown: number; busurMaxCooldown: number; busurWaveTimer: number; busurWaveRadius: number;
  spawnHazardTimer: number; spawnPickupTimer: number; nextEntityId: number;
  hazards: HazardEntity[]; pickups: PickupEntity[]; particles: ParticleSlot[]; particleCursor: number;
  endDelayTimer: number; pendingOutcome: 'victory' | 'gameover' | null;
}
export interface StepEvents {
  pickedUpPadi: boolean; pickedUpRing: boolean; pulsedBusur: boolean;
  tookDamage: boolean; hawkTelegraphed: boolean; outcomeReached: 'victory' | 'gameover' | null;
}

export const TARGET_FLIGHT_DISTANCE = 1500;
export const MAX_INTEGRITY = 3;
export const BUSUR_COOLDOWN_SECONDS = 1.8;

export function createInitialGameState(width = 1200, height = 720, bestScore = 0): WauGameState {
  return {
    phase: 'title', width, height, kiteX: Math.round(width * 0.24), kiteY: Math.round(height * 0.44),
    kiteVy: 0, kiteTilt: 0, integrity: MAX_INTEGRITY, maxIntegrity: MAX_INTEGRITY, invulnTimer: 0,
    hitFlashTimer: 0, hitstopTimer: 0, trauma: 0, score: 0, bestScore, distance: 0,
    targetDistance: TARGET_FLIGHT_DISTANCE, elapsedSeconds: 0, streak: 1, busurCooldown: 0,
    busurMaxCooldown: BUSUR_COOLDOWN_SECONDS, busurWaveTimer: 0, busurWaveRadius: 0,
    spawnHazardTimer: 1.4, spawnPickupTimer: 0.7, nextEntityId: 1, particleCursor: 0,
    endDelayTimer: 0, pendingOutcome: null,
    hazards: Array.from({ length: 16 }, (_, id) => ({
      active: false, id, kind: 'squall' as const, x: 0, y: 0, vx: 0, vy: 0, radius: 26,
      phaseTimer: 0, baseY: 0, telegraphed: false, hitAlready: false,
    })),
    pickups: Array.from({ length: 16 }, (_, id) => ({
      active: false, id, kind: 'padi' as const, x: 0, y: 0, vx: 0, radius: 18, bobPhase: 0,
    })),
    particles: Array.from({ length: 96 }, () => ({
      active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, color: '#F59E0B', kind: 'petal' as const,
    })),
  };
}

export function resetForNewRun(s: WauGameState): void {
  Object.assign(s, {
    phase: 'playing', kiteX: Math.round(s.width * 0.24), kiteY: Math.round(s.height * 0.44),
    kiteVy: 0, kiteTilt: 0, integrity: s.maxIntegrity, invulnTimer: 0, hitFlashTimer: 0, hitstopTimer: 0,
    trauma: 0, score: 0, distance: 0, elapsedSeconds: 0, streak: 1, busurCooldown: 0, busurWaveTimer: 0,
    busurWaveRadius: 0, spawnHazardTimer: 1.25, spawnPickupTimer: 0.6, endDelayTimer: 0, pendingOutcome: null,
  });
  for (const h of s.hazards) h.active = false;
  for (const p of s.pickups) p.active = false;
  for (const pt of s.particles) pt.active = false;
}

export function getDifficultyProfile(distance: number) {
  if (distance < 500) return { scrollSpeed: 245, spawnInterval: 1.55, phaseLabel: 'Morning Breeze', phaseLabelMs: 'Bayu Pagi', hawkChance: 0.2, trellisChance: 0.2 };
  if (distance < 1000) return { scrollSpeed: 305, spawnInterval: 1.2, phaseLabel: 'Angin Timur Surge', phaseLabelMs: 'Gelombang Angin Timur', hawkChance: 0.34, trellisChance: 0.28 };
  return { scrollSpeed: 365, spawnInterval: 0.92, phaseLabel: 'Harvest Monsoon Peak', phaseLabelMs: 'Puncak Monsun Menuai', hawkChance: 0.42, trellisChance: 0.3 };
}

export function emitParticle(
  s: WauGameState, x: number, y: number, vx: number, vy: number, maxLife: number, size: number, color: string, kind: ParticleSlot['kind'],
): void {
  const slot = s.particles[s.particleCursor];
  s.particleCursor = (s.particleCursor + 1) % s.particles.length;
  Object.assign(slot, { active: true, x, y, vx, vy, life: maxLife, maxLife, size, color, kind });
}

export function spawnHazard(s: WauGameState, forcedKind?: HazardKind, rng: () => number = Math.random): HazardEntity | null {
  const slot = s.hazards.find((h) => !h.active);
  if (!slot) return null;
  const diff = getDifficultyProfile(s.distance);
  const roll = rng();
  const kind: HazardKind = forcedKind ?? (roll < diff.hawkChance ? 'hawk' : roll < diff.hawkChance + diff.trellisChance ? 'trellis' : 'squall');
  const top = 84, span = Math.max(200, s.height - 130) - top;

  Object.assign(slot, { active: true, id: s.nextEntityId++, kind, hitAlready: false, phaseTimer: 0, telegraphed: false, x: s.width + 48 });
  if (kind === 'squall') {
    slot.baseY = top + rng() * span; slot.y = slot.baseY; slot.vx = -diff.scrollSpeed * 1.05; slot.vy = 0; slot.radius = 28;
  } else if (kind === 'hawk') {
    slot.baseY = top + rng() * span * 0.72; slot.y = slot.baseY; slot.vx = -diff.scrollSpeed * 1.38; slot.vy = 0; slot.radius = 22;
  } else {
    slot.baseY = s.height - 80; slot.y = slot.baseY; slot.vx = -diff.scrollSpeed * 0.96; slot.vy = -85 - rng() * 55; slot.radius = 25;
  }
  return slot;
}

export function spawnPickup(s: WauGameState, forcedKind?: 'padi' | 'ring', rng: () => number = Math.random): PickupEntity | null {
  const slot = s.pickups.find((p) => !p.active);
  if (!slot) return null;
  const diff = getDifficultyProfile(s.distance);
  const kind = forcedKind ?? (rng() < 0.22 ? 'ring' : 'padi');
  const top = 92, bottom = Math.max(220, s.height - 150);
  Object.assign(slot, {
    active: true, id: s.nextEntityId++, kind, x: s.width + 36, y: top + rng() * (bottom - top),
    vx: -diff.scrollSpeed, radius: kind === 'ring' ? 24 : 17, bobPhase: rng() * Math.PI * 2,
  });
  return slot;
}

export function stepSimulation(s: WauGameState, rawDt: number, input: InputState, rng: () => number = Math.random): StepEvents {
  const ev: StepEvents = { pickedUpPadi: false, pickedUpRing: false, pulsedBusur: false, tookDamage: false, hawkTelegraphed: false, outcomeReached: null };
  const dt = Math.min(Math.max(rawDt, 0), 0.05);

  s.hitFlashTimer = Math.max(0, s.hitFlashTimer - dt);
  s.trauma = Math.max(0, s.trauma - dt * 1.9);
  for (const pt of s.particles) {
    if (!pt.active) continue;
    pt.life -= dt;
    if (pt.life <= 0) { pt.active = false; continue; }
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
  }
  if (s.phase !== 'playing') return ev;

  if (s.pendingOutcome) {
    s.endDelayTimer -= dt; s.kiteVy += 380 * dt;
    s.kiteY = Math.min(s.height - 70, s.kiteY + s.kiteVy * dt);
    s.kiteTilt += 2.2 * dt;
    if (s.endDelayTimer <= 0) {
      s.phase = s.pendingOutcome;
      s.bestScore = Math.max(s.bestScore, Math.round(s.score));
      ev.outcomeReached = s.pendingOutcome;
      s.pendingOutcome = null;
    }
    return ev;
  }
  if (s.hitstopTimer > 0) { s.hitstopTimer = Math.max(0, s.hitstopTimer - dt); return ev; }

  const diff = getDifficultyProfile(s.distance);
  s.elapsedSeconds += dt;
  s.invulnTimer = Math.max(0, s.invulnTimer - dt);
  s.busurCooldown = Math.max(0, s.busurCooldown - dt);
  if (s.busurWaveTimer > 0) { s.busurWaveTimer = Math.max(0, s.busurWaveTimer - dt); s.busurWaveRadius += 420 * dt; }

  const accelY = (input.upHeld ? -860 : 0) + (input.downHeld ? 860 : 0);
  const neutralLift = !input.upHeld && !input.downHeld ? -22 * Math.sin(s.elapsedSeconds * 2.1) : 0;
  s.kiteVy = Math.max(-360, Math.min(360, (s.kiteVy + (accelY + neutralLift) * dt) * Math.pow(0.06, dt)));
  s.kiteY += s.kiteVy * dt;
  const maxKiteY = Math.max(180, s.height - 108);
  if (s.kiteY < 74) { s.kiteY = 74; s.kiteVy = Math.max(0, s.kiteVy); }
  else if (s.kiteY > maxKiteY) { s.kiteY = maxKiteY; s.kiteVy = Math.min(0, s.kiteVy); }
  s.kiteTilt += ((s.kiteVy / 360) * 0.36 - s.kiteTilt) * Math.min(1, dt * 10);

  if (input.pulseJustPressed && s.busurCooldown <= 0) {
    s.busurCooldown = s.busurMaxCooldown; s.busurWaveTimer = 0.42; s.busurWaveRadius = 24; ev.pulsedBusur = true;
    emitParticle(s, s.kiteX, s.kiteY, 0, 0, 0.42, 26, '#D97706', 'ring');
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      emitParticle(s, s.kiteX, s.kiteY, Math.cos(a) * 140, Math.sin(a) * 140, 0.45, 4, '#F59E0B', 'petal');
    }
  }

  const distDelta = (diff.scrollSpeed * dt) / 10;
  s.distance = Math.min(s.targetDistance, s.distance + distDelta);
  s.score += distDelta * 2;

  if (rng() < dt * 7) emitParticle(s, s.width + 10, 70 + rng() * (s.height - 160), -diff.scrollSpeed * 1.45, 0, 0.7, 2, 'rgba(255,255,255,0.45)', 'wind');
  if ((s.spawnHazardTimer -= dt) <= 0) { spawnHazard(s, undefined, rng); s.spawnHazardTimer = diff.spawnInterval * (0.82 + rng() * 0.36); }
  if ((s.spawnPickupTimer -= dt) <= 0) { spawnPickup(s, undefined, rng); s.spawnPickupTimer = 0.85 + rng() * 0.55; }

  const kiteR = 24;
  for (const p of s.pickups) {
    if (!p.active) continue;
    p.bobPhase += dt * 4; p.x += p.vx * dt; p.y += Math.sin(p.bobPhase) * 28 * dt;
    if (s.busurWaveTimer > 0) {
      const dx = s.kiteX - p.x, dy = s.kiteY - p.y, d = Math.hypot(dx, dy);
      if (d > 1 && d < 250) { p.x += (dx / d) * 380 * dt; p.y += (dy / d) * 380 * dt; }
    }
    if (p.x < -50) { p.active = false; continue; }
    if (Math.hypot(p.x - s.kiteX, p.y - s.kiteY) <= kiteR + p.radius) {
      p.active = false;
      if (p.kind === 'ring') {
        ev.pickedUpRing = true; s.streak = Math.min(4, s.streak + 1); s.score += 180 * s.streak;
        if (s.integrity < s.maxIntegrity && s.streak >= 3) s.integrity += 1;
        for (let i = 0; i < 8; i++) { const a = (Math.PI * 2 * i) / 8; emitParticle(s, p.x, p.y, Math.cos(a) * 110, Math.sin(a) * 110, 0.45, 5, '#0D9488', 'petal'); }
      } else {
        ev.pickedUpPadi = true; s.score += 100 * s.streak;
        for (let i = 0; i < 5; i++) emitParticle(s, p.x, p.y, -60 + rng() * 120, -80 + rng() * 160, 0.4, 4, '#F59E0B', 'petal');
      }
    }
  }

  for (const h of s.hazards) {
    if (!h.active) continue;
    h.phaseTimer += dt;
    if (h.kind === 'squall') { h.x += h.vx * dt; h.y = h.baseY + Math.sin(h.phaseTimer * 3.1) * 44; }
    else if (h.kind === 'hawk') {
      if (!h.telegraphed && h.x < s.width * 0.72) { h.telegraphed = true; h.vy = Math.max(-175, Math.min(175, (s.kiteY - h.y) * 1.15)); ev.hawkTelegraphed = true; }
      h.x += h.vx * dt; h.y += h.vy * dt;
    } else { h.x += h.vx * dt; h.y += h.vy * dt; }

    if (s.busurWaveTimer > 0 && h.kind === 'squall') {
      const dx = h.x - s.kiteX, dy = h.y - s.kiteY, d = Math.hypot(dx, dy);
      if (d > 1 && d < s.busurWaveRadius + 30) { h.x += (dx / d) * 180 * dt; h.baseY += (dy / d) * 160 * dt; }
    }
    if (h.x < -70 || h.y < -70) { h.active = false; continue; }

    if (!h.hitAlready && s.invulnTimer <= 0 && Math.hypot(h.x - s.kiteX, h.y - s.kiteY) <= kiteR + h.radius - 4) {
      h.hitAlready = true; h.active = false; s.integrity = Math.max(0, s.integrity - 1); s.streak = 1;
      s.invulnTimer = 1.15; s.hitFlashTimer = 0.06; s.hitstopTimer = 0.05; s.trauma = Math.min(1, s.trauma + 0.65); ev.tookDamage = true;
      for (let i = 0; i < 14; i++) {
        const a = (Math.PI * 2 * i) / 14;
        emitParticle(s, s.kiteX, s.kiteY, Math.cos(a) * (90 + rng() * 90), Math.sin(a) * (90 + rng() * 90), 0.5, 5, '#DC2626', 'petal');
      }
      if (s.integrity <= 0) { s.pendingOutcome = 'gameover'; s.endDelayTimer = 0.45; return ev; }
    }
  }

  if (s.distance >= s.targetDistance) { s.score += s.integrity * 250; s.pendingOutcome = 'victory'; s.endDelayTimer = 0.35; }
  return ev;
}

export function getSnapshot(s: WauGameState): SimulationSnapshot {
  const diff = getDifficultyProfile(s.distance);
  return {
    phase: s.phase, score: Math.round(s.score), bestScore: Math.round(Math.max(s.bestScore, s.score)),
    distance: Math.round(s.distance), targetDistance: s.targetDistance, integrity: s.integrity, maxIntegrity: s.maxIntegrity,
    streak: s.streak, busurCooldown: Number(s.busurCooldown.toFixed(1)), busurMaxCooldown: s.busurMaxCooldown,
    elapsedSeconds: Math.round(s.elapsedSeconds), phaseLabel: diff.phaseLabel, phaseLabelMs: diff.phaseLabelMs,
  };
}
