import { WauGameState } from './wauFlightRules';

function drawBambooJointedLine(
  ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, width: number, joints = 3,
): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = Math.max(1.2, width * 0.65);
  for (let i = 1; i <= joints; i++) {
    const t = i / (joints + 1);
    const jx = x1 + (x2 - x1) * t;
    const jy = y1 + (y2 - y1) * t;
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * (width * 0.85), ny = (dx / len) * (width * 0.85);
    ctx.beginPath();
    ctx.moveTo(jx - nx, jy - ny);
    ctx.lineTo(jx + nx, jy + ny);
    ctx.stroke();
  }
}

function drawWauKangkang(
  ctx: CanvasRenderingContext2D, x: number, y: number, tilt: number, t: number, flash: boolean, blink: boolean, busurTimer: number, scale = 1.12,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  if (blink) ctx.globalAlpha = 0.45;

  // Soft aerial shadow below wing silhouette
  if (!flash) {
    ctx.save();
    ctx.translate(4, 7);
    ctx.beginPath();
    ctx.moveTo(0, -36); ctx.lineTo(6, -17);
    ctx.bezierCurveTo(27, -21, 47, -11, 50, 0); ctx.bezierCurveTo(47, 11, 22, 15, 6, 13);
    ctx.bezierCurveTo(9, 23, 21, 33, 31, 45); ctx.bezierCurveTo(18, 39, 8, 30, 0, 22);
    ctx.bezierCurveTo(-8, 30, -18, 39, -31, 45); ctx.bezierCurveTo(-21, 33, -9, 23, -6, 13);
    ctx.bezierCurveTo(-22, 15, -47, 11, -50, 0); ctx.bezierCurveTo(-47, -11, -27, -21, -6, -17);
    ctx.closePath();
    ctx.fillStyle = 'rgba(28, 25, 23, 0.16)';
    ctx.fill();
    ctx.restore();
  }

  // Top Bamboo Busur Humming Bow + Vibrating Daun Ibus Ribbon
  const activeBusur = busurTimer > 0;
  const vib = activeBusur ? Math.sin(t * 62) * 3.8 : Math.sin(t * 18) * 0.9;
  ctx.beginPath();
  ctx.moveTo(-26, -18);
  ctx.quadraticCurveTo(0, -35 + vib * 0.5, 26, -18);
  ctx.strokeStyle = flash ? '#FFFFFF' : '#92400E';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-25, -18);
  ctx.quadraticCurveTo(0, -21 + vib * 1.45, 25, -18);
  ctx.strokeStyle = flash ? '#FFFFFF' : '#FDE68A';
  ctx.lineWidth = activeBusur ? 2.2 : 1.5;
  ctx.stroke();

  if (activeBusur && !flash) {
    for (let r = 1; r <= 2; r++) {
      ctx.beginPath();
      ctx.arc(0, -26, 14 + r * 9, Math.PI * 1.15, Math.PI * 1.85);
      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.75 / r).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  // Outer crimson Wau Kangkang canopy silhouette
  ctx.beginPath();
  ctx.moveTo(0, -37); ctx.lineTo(6, -17);
  ctx.bezierCurveTo(28, -22, 48, -11, 51, 0);
  ctx.bezierCurveTo(48, 11, 22, 15, 6, 13);
  ctx.bezierCurveTo(9, 23, 21, 33, 31, 46);
  ctx.bezierCurveTo(18, 40, 8, 30, 0, 22);
  ctx.bezierCurveTo(-8, 30, -18, 40, -31, 46);
  ctx.bezierCurveTo(-21, 33, -9, 23, -6, 13);
  ctx.bezierCurveTo(-22, 15, -48, 11, -51, 0);
  ctx.bezierCurveTo(-48, -11, -28, -22, -6, -17);
  ctx.closePath();
  ctx.fillStyle = flash ? '#FFFFFF' : '#B91C1C';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = flash ? '#FFFFFF' : '#FDE68A';
  ctx.stroke();

  if (!flash) {
    // Wing crescent fields (royal pandan teal)
    for (const s of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(s * 14, -7);
      ctx.quadraticCurveTo(s * 33, -13, s * 44, -1);
      ctx.quadraticCurveTo(s * 34, 9, s * 14, 7);
      ctx.closePath();
      ctx.fillStyle = '#0F766E';
      ctx.fill();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Gold sobek paisley motif on wingtip
      ctx.beginPath();
      ctx.arc(s * 34, -1, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#FDE047';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s * 24, -1, 2.1, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF3C7';
      ctx.fill();

      // Gold inner trim along splayed legs (Kaki Terkangkang)
      ctx.beginPath();
      ctx.moveTo(s * 4, 15);
      ctx.quadraticCurveTo(s * 16, 28, s * 25, 39);
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Gold crown ornament at Kepala finial
    ctx.beginPath();
    ctx.moveTo(-4, -27); ctx.lineTo(0, -39); ctx.lineTo(4, -27); ctx.closePath();
    ctx.fillStyle = '#F59E0B'; ctx.fill();
    ctx.strokeStyle = '#FEF3C7'; ctx.lineWidth = 1; ctx.stroke();

    // Central Awan Larat 8-petal floral medallion on waist
    ctx.save();
    ctx.fillStyle = '#F59E0B';
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / 8);
      ctx.beginPath();
      ctx.ellipse(0, -7.5, 2.6, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = '#115E59'; ctx.fill();
    ctx.strokeStyle = '#FEF3C7'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#FDE047'; ctx.fill();
    ctx.restore();

    // Bamboo Tulang Belakang spine & wing spars
    drawBambooJointedLine(ctx, 0, -33, 0, 22, '#FDE68A', 1.8, 3);
    drawBambooJointedLine(ctx, -45, 0, 45, 0, '#FDE68A', 1.3, 4);

    // Fluttering jambu tassels from wingtips & splayed legs
    const fl = Math.sin(t * 14) * 4;
    for (const [tx, ty, sign, col] of [
      [-30, 45, 1, '#FDE047'], [30, 45, -1, '#FDE047'],
      [-50, 1, 1, '#FEF3C7'], [50, 1, -1, '#FEF3C7'],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx - 6 * sign, ty + 8 + fl * 0.4 * sign, tx - 12 * sign, ty + 16 + fl * sign);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPalmTree(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, sway: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Curved trunk
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(6 + sway * 0.4, -22, 10 + sway, -44);
  ctx.strokeStyle = '#3F2E21';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.stroke();
  // Radiating fronds
  const topX = 10 + sway, topY = -44;
  ctx.strokeStyle = '#14532D';
  ctx.lineWidth = 2.6;
  for (const [dx, dy] of [[-18, -8], [-15, 6], [0, -16], [17, -9], [16, 7], [-7, -15]] as const) {
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(topX + dx * 0.6, topY + dy - 6, topX + dx, topY + dy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawKampungHouse(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#78350F';
  ctx.fillRect(-11, -13, 22, 10);
  ctx.fillStyle = '#451A03';
  ctx.fillRect(-9, -3, 2, 5);
  ctx.fillRect(7, -3, 2, 5);
  ctx.beginPath();
  ctx.moveTo(-15, -13); ctx.lineTo(0, -23); ctx.lineTo(15, -13); ctx.closePath();
  ctx.fillStyle = '#9A3412';
  ctx.fill();
  ctx.restore();
}

function drawPadiPickup(ctx: CanvasRenderingContext2D, radius: number, clock: number, phase: number): void {
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, radius * 1.45);
  glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
  glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, radius * 1.45, 0, Math.PI * 2); ctx.fill();

  const sway = Math.sin(clock * 4 + phase) * 0.08;
  ctx.rotate(sway);
  // Bundled rice stalks
  for (const ang of [-0.34, -0.17, 0, 0.17, 0.34]) {
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(0, 14); ctx.quadraticCurveTo(2, 0, 4, -14);
    ctx.strokeStyle = '#65A30D'; ctx.lineWidth = 2; ctx.stroke();
    // Plump golden grain head
    ctx.beginPath(); ctx.ellipse(4, -12, 3.2, 7.2, 0.25, 0, Math.PI * 2);
    ctx.fillStyle = '#F59E0B'; ctx.fill();
    ctx.strokeStyle = '#FEF3C7'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }
  // Crimson ribbon tie
  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(-5, 3, 10, 4);
  ctx.strokeStyle = '#FDE68A'; ctx.lineWidth = 1; ctx.strokeRect(-5, 3, 10, 4);
}

function drawWindRingPickup(ctx: CanvasRenderingContext2D, radius: number, clock: number): void {
  const rot = clock * 2.8;
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, radius * 1.35);
  glow.addColorStop(0, 'rgba(153, 246, 228, 0.45)');
  glow.addColorStop(1, 'rgba(15, 118, 110, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, radius * 1.35, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.rotate(rot);
  // Outer segmented breeze arcs
  for (let i = 0; i < 3; i++) {
    const a = (Math.PI * 2 * i) / 3;
    ctx.beginPath();
    ctx.arc(0, 0, radius, a, a + 1.45);
    ctx.strokeStyle = '#0F766E'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius - 5, a + 0.2, a + 1.25);
    ctx.strokeStyle = '#99F6E4'; ctx.lineWidth = 2.2; ctx.stroke();

    // Orbiting leaf/wind wisp
    const wx = Math.cos(a) * radius, wy = Math.sin(a) * radius;
    ctx.beginPath(); ctx.arc(wx, wy, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#FDE68A'; ctx.fill();
  }
  ctx.restore();
}

function drawSquallObstacle(ctx: CanvasRenderingContext2D, radius: number, clock: number, id: number): void {
  // Animated falling monsoon rain streaks underneath
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
  ctx.lineWidth = 1.6;
  for (let r = -2; r <= 2; r++) {
    const rx = r * 8 - ((clock * 60 + r * 7) % 10);
    const ry = radius * 0.55 + ((clock * 90 + r * 11) % 14);
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 10); ctx.stroke();
  }

  // Dark storm cloud base + shaded crown lobes
  const lobes = [[-16, 7, 0.64], [16, 6, 0.64], [-8, -6, 0.72], [10, -5, 0.68], [0, 2, 0.96]] as const;
  ctx.fillStyle = '#1E293B';
  for (const [ox, oy, r] of lobes) { ctx.beginPath(); ctx.arc(ox, oy + 2, radius * r + 1.5, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#334155';
  for (const [ox, oy, r] of lobes) { ctx.beginPath(); ctx.arc(ox, oy, radius * r, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#475569';
  ctx.beginPath(); ctx.arc(-6, -7, radius * 0.45, 0, Math.PI * 2); ctx.fill();

  // Glowing electric lightning bolt core
  const pulse = Math.sin(clock * 14 + id) > -0.35;
  ctx.beginPath();
  ctx.moveTo(2, -9); ctx.lineTo(-6, 1); ctx.lineTo(1, 2); ctx.lineTo(-5, 16);
  ctx.strokeStyle = pulse ? '#FDE047' : '#F59E0B';
  ctx.lineWidth = 3.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  ctx.strokeStyle = '#FEF9C3'; ctx.lineWidth = 1.2; ctx.stroke();
}

function drawBrahminyHawk(ctx: CanvasRenderingContext2D, radius: number, clock: number, id: number, telegraphed: boolean): void {
  if (telegraphed) {
    ctx.beginPath(); ctx.arc(0, 0, radius + 11, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.6)'; ctx.lineWidth = 2.2; ctx.setLineDash([5, 4]); ctx.stroke();
    ctx.setLineDash([]);
    // Dive trail arrow
    ctx.beginPath(); ctx.moveTo(16, -2); ctx.lineTo(36, -6); ctx.moveTo(18, 5); ctx.lineTo(34, 8);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)'; ctx.lineWidth = 2; ctx.stroke();
  }

  const flap = Math.sin(clock * 16 + id) * 10;
  // Back far wing (darker chestnut)
  ctx.beginPath();
  ctx.moveTo(2, -2);
  ctx.quadraticCurveTo(10, -22 + flap * 0.8, 22, -16 + flap);
  ctx.lineTo(12, 1); ctx.closePath();
  ctx.fillStyle = '#7C2D12'; ctx.fill();

  // Fanned chestnut tail feathers
  ctx.beginPath();
  ctx.moveTo(10, 2); ctx.lineTo(27, -2); ctx.lineTo(26, 8); ctx.closePath();
  ctx.fillStyle = '#9A3412'; ctx.fill();

  // White head & chest (authentic Brahminy Kite Helang Merah)
  ctx.beginPath(); ctx.ellipse(-10, 1, 11, 7, -0.15, 0, Math.PI * 2);
  ctx.fillStyle = '#FAF7F0'; ctx.fill();
  ctx.strokeStyle = '#78350F'; ctx.lineWidth = 1.2; ctx.stroke();

  // Hooked golden beak & fierce eye
  ctx.beginPath(); ctx.moveTo(-19, -1); ctx.lineTo(-27, 2); ctx.lineTo(-19, 4); ctx.closePath();
  ctx.fillStyle = '#F59E0B'; ctx.fill();
  ctx.beginPath(); ctx.arc(-15, -1, 1.8, 0, Math.PI * 2);
  ctx.fillStyle = '#1C1917'; ctx.fill();

  // Front sweeping wing with feathered tips
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.quadraticCurveTo(4, -18 + flap, 18, -10 + flap);
  ctx.lineTo(24, -4 + flap * 0.6);
  ctx.lineTo(14, 6);
  ctx.lineTo(-2, 6);
  ctx.closePath();
  ctx.fillStyle = '#B45309'; ctx.fill();
  ctx.strokeStyle = '#451A03'; ctx.lineWidth = 1.5; ctx.stroke();
}

function drawBambooTrellis(ctx: CanvasRenderingContext2D, radius: number, clock: number): void {
  const r = radius;
  // Crossed lashed bamboo X-poles + horizontal crossbeam
  drawBambooJointedLine(ctx, -r * 0.72, r * 0.9, r * 0.72, -r * 0.9, '#D97706', 4.5, 2);
  drawBambooJointedLine(ctx, r * 0.72, r * 0.9, -r * 0.72, -r * 0.9, '#B45309', 4.5, 2);
  drawBambooJointedLine(ctx, -r * 0.85, 0, r * 0.85, 0, '#F59E0B', 3.5, 1);

  // Twining emerald leaves wrapped around poles
  for (const [lx, ly, ang] of [[-12, -10, -0.5], [10, 10, 0.6], [13, -11, 0.4], [-11, 9, -0.7]] as const) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#16A34A'; ctx.fill();
    ctx.strokeStyle = '#DCFCE7'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }

  // Fluttering red-gold warning pennant at apex
  const fl = Math.sin(clock * 12) * 3;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.45);
  ctx.lineTo(15, -r * 0.55 + fl);
  ctx.lineTo(0, -r * 0.2);
  ctx.closePath();
  ctx.fillStyle = '#DC2626'; ctx.fill();
  ctx.strokeStyle = '#FDE68A'; ctx.lineWidth = 1; ctx.stroke();
}

export function renderWauScene(ctx: CanvasRenderingContext2D, state: WauGameState, clock: number): void {
  const { width, height, distance } = state;
  const shake = state.trauma * state.trauma * 14;
  ctx.save();
  if (shake > 0.2) ctx.translate((Math.random() - 0.5) * 2 * shake, (Math.random() - 0.5) * 2 * shake);

  // 1. Dynamic Harvest Sky Gradient shifting across flight stages
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  if (distance < 500) {
    sky.addColorStop(0, '#7DD3FC'); sky.addColorStop(0.55, '#E0F2FE'); sky.addColorStop(1, '#FDE68A');
  } else if (distance < 1000) {
    sky.addColorStop(0, '#38BDF8'); sky.addColorStop(0.52, '#FEF3C7'); sky.addColorStop(1, '#FDBA74');
  } else {
    sky.addColorStop(0, '#0284C7'); sky.addColorStop(0.48, '#FDBA74'); sky.addColorStop(1, '#FDE047');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, width + 40, height + 40);

  // Warm sun + subtle atmospheric rays
  const sunX = width * 0.82, sunY = height * 0.19;
  const sun = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 130);
  sun.addColorStop(0, 'rgba(255,251,235,0.98)');
  sun.addColorStop(0.32, 'rgba(253,224,71,0.52)');
  sun.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 130, 0, Math.PI * 2); ctx.fill();

  const pan = state.phase === 'playing' ? distance * 4.5 : clock * 26;

  // 2. Shaded volumetric cumulus clouds
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 290 - pan * 0.28) % (width + 280) + (width + 280)) % (width + 280) - 140;
    const cy = 64 + (i % 3) * 58;
    // Cool belly
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    for (const [ox, oy, rx, ry] of [[-28, 4, 34, 13], [28, 4, 36, 14], [0, 7, 56, 16]] as const) {
      ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Cream sunlit crown
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    for (const [ox, oy, rx, ry] of [[-26, -3, 32, 14], [26, -5, 34, 15], [0, -8, 48, 20]] as const) {
      ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 3. Gunung Jerai distant limestone karst range
  const groundY = height - 92;
  ctx.fillStyle = '#94A3B8';
  ctx.beginPath();
  ctx.moveTo(-40, groundY);
  const rShift = (pan * 0.18) % 600;
  for (let px = -600; px <= width + 600; px += 600) {
    const rx = px - rShift;
    ctx.quadraticCurveTo(rx + 95, groundY - 82, rx + 190, groundY - 52);
    ctx.quadraticCurveTo(rx + 290, groundY - 134, rx + 390, groundY - 56);
    ctx.quadraticCurveTo(rx + 495, groundY - 94, rx + 600, groundY - 26);
  }
  ctx.lineTo(width + 40, groundY); ctx.closePath(); ctx.fill();

  // 4. Rolling emerald foothills + Kampung roofs & swaying coconut palms
  ctx.fillStyle = '#15803D';
  ctx.beginPath();
  ctx.moveTo(-40, groundY);
  const hShift = (pan * 0.45) % 320;
  for (let px = -320; px <= width + 320; px += 160) {
    const sx = px - hShift;
    ctx.quadraticCurveTo(sx + 80, groundY - (Math.abs(Math.round(px / 160)) % 2 === 0 ? 40 : 28), sx + 160, groundY - 8);
  }
  ctx.lineTo(width + 40, groundY); ctx.closePath(); ctx.fill();

  for (let px = -320; px <= width + 320; px += 320) {
    const vx = ((px - (pan * 0.55) % (width + 420)) % (width + 420) + (width + 420)) % (width + 420) - 80;
    const sway = Math.sin(clock * 2.2 + px * 0.01) * 3;
    drawKampungHouse(ctx, vx + 46, groundY - 10);
    drawPalmTree(ctx, vx, groundY - 8, 0.85, sway);
    drawPalmTree(ctx, vx + 84, groundY - 6, 0.72, -sway);
  }

  // 5. Terraced Kedah Bendang Paddy Fields + Sky Water Reflection + Swaying Panicles
  const paddy = ctx.createLinearGradient(0, groundY, 0, height);
  paddy.addColorStop(0, '#65A30D');
  paddy.addColorStop(0.28, '#84CC16');
  paddy.addColorStop(0.65, '#CA8A04');
  paddy.addColorStop(1, '#713F12');
  ctx.fillStyle = paddy;
  ctx.fillRect(-20, groundY, width + 40, height - groundY + 20);

  // Shimmering paddy irrigation channel catching sky gold
  ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
  ctx.fillRect(-20, groundY + 14, width + 40, 10);
  // Earthen bund line (batas sawah)
  ctx.fillStyle = '#57534E';
  ctx.fillRect(-20, groundY + 6, width + 40, 5);

  // Dense golden rice stalks with drooping panicle heads
  for (let i = 0; i * 22 < width + 44; i++) {
    const sx = ((i * 22 - pan * 1.35) % (width + 44) + (width + 44)) % (width + 44) - 22;
    const sway = Math.sin(clock * 3.4 + i * 0.85) * 8;
    const topY = groundY + 24 + (i % 3) * 9;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.55)' : 'rgba(217, 119, 6, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, height);
    ctx.quadraticCurveTo(sx + sway * 0.55, groundY + 56, sx + sway, topY);
    ctx.stroke();

    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.ellipse(sx + sway + 2, topY + 2, 2.2, 4.5, 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Kite Flyer on the Bund + Taut Teraju Cotton Line
  const isTitle = state.phase === 'title';
  const narrow = width < 768;
  const kiteY = isTitle ? (narrow ? Math.min(height * 0.79, groundY - 40) : height * 0.38) + Math.sin(clock * 2.1) * (narrow ? 8 : 14) : state.kiteY;
  const kiteX = isTitle ? (narrow ? width * 0.52 : width * 0.72) : state.kiteX;
  const kiteTilt = isTitle ? Math.sin(clock * 1.6) * 0.08 : state.kiteTilt;

  const anchorX = Math.max(48, kiteX - 205), anchorY = groundY + 9;
  ctx.beginPath();
  ctx.moveTo(anchorX + 6, anchorY - 12);
  ctx.quadraticCurveTo((anchorX + kiteX) * 0.5, (anchorY + kiteY) * 0.56 + 24, kiteX, kiteY + 5);
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.86)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Traditional kite flyer figure silhouette
  ctx.fillStyle = '#1C1917';
  ctx.fillRect(anchorX - 4, anchorY - 11, 8, 13);
  ctx.fillStyle = '#B45309'; // Kain samping
  ctx.fillRect(anchorX - 4.5, anchorY - 5, 9, 5);
  ctx.fillStyle = '#1C1917';
  ctx.beginPath(); ctx.arc(anchorX, anchorY - 15, 4.8, 0, Math.PI * 2); ctx.fill();
  // Songkok / traditional cap
  ctx.fillRect(anchorX - 4, anchorY - 21, 8, 3.5);
  // Bamboo string reel in hand
  ctx.strokeStyle = '#FDE68A'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(anchorX + 7, anchorY - 12, 4, 0, Math.PI * 2); ctx.stroke();

  // 7. Busur Acoustic Shockwave
  if (state.busurWaveTimer > 0) {
    const a = state.busurWaveTimer / 0.42;
    ctx.beginPath(); ctx.arc(state.kiteX, state.kiteY, state.busurWaveRadius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(217, 119, 6, ${a.toFixed(2)})`;
    ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.arc(state.kiteX, state.kiteY, Math.max(8, state.busurWaveRadius - 10), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(253, 224, 71, ${(a * 0.7).toFixed(2)})`;
    ctx.lineWidth = 2; ctx.stroke();
  }

  // 8. Pickups & Hazards
  for (const p of state.pickups) {
    if (!p.active) continue;
    ctx.save(); ctx.translate(p.x, p.y);
    if (p.kind === 'ring') drawWindRingPickup(ctx, p.radius, clock);
    else drawPadiPickup(ctx, p.radius, clock, p.bobPhase);
    ctx.restore();
  }

  for (const h of state.hazards) {
    if (!h.active) continue;
    ctx.save(); ctx.translate(h.x, h.y);
    if (h.kind === 'squall') drawSquallObstacle(ctx, h.radius, clock, h.id);
    else if (h.kind === 'hawk') drawBrahminyHawk(ctx, h.radius, clock, h.id, h.telegraphed);
    else drawBambooTrellis(ctx, h.radius, clock);
    ctx.restore();
  }

  // Showcase animated collectibles floating gently on title screen sky
  if (isTitle) {
    ctx.save();
    ctx.translate(kiteX - (narrow ? 105 : 110), kiteY + (narrow ? 28 : 62) + Math.sin(clock * 3) * 6);
    drawPadiPickup(ctx, narrow ? 15 : 17, clock, 0.5);
    ctx.restore();
    ctx.save();
    ctx.translate(kiteX + (narrow ? 105 : 108), kiteY - (narrow ? 8 : 46) + Math.cos(clock * 2.4) * 6);
    drawWindRingPickup(ctx, narrow ? 18 : 22, clock);
    ctx.restore();
  }

  // 9. Wind Streaks & Golden Petals
  for (const pt of state.particles) {
    if (!pt.active) continue;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    if (pt.kind === 'wind') {
      ctx.strokeStyle = pt.color; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(pt.x + 30, pt.y); ctx.stroke();
    } else if (pt.kind === 'petal') {
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // 10. Hero Wau Kangkang
  drawWauKangkang(
    ctx, kiteX, kiteY, kiteTilt, clock,
    state.hitFlashTimer > 0,
    state.invulnTimer > 0 && Math.floor(state.invulnTimer * 16) % 2 === 0,
    state.busurWaveTimer,
    isTitle ? (narrow ? 0.92 : 1.25) : 1.12,
  );
  ctx.restore();
}
