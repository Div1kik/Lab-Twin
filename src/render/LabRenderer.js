export class LabRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.t = 0;
    this.prevPos = new Map();
  }

  // Right-angled 2.5D game camera view (looking from the right side across the room)
  project(x, y, z = 0, width = 1040, height = 560) {
    const cx = width * 0.52;
    const cy = height * 0.54;
    const nx = (x - 520) / 520;
    const ny = (y - 280) / 280;

    // Skewed right-side tactical angle
    const isoX = (nx - ny * 0.34) * 435;
    const isoY = (ny * 0.72 + nx * 0.14) * 195;

    const px = cx + isoX - z * 0.34;
    const py = cy + isoY - z * 0.86;
    return { x: px, y: py, scale: 0.94 + ny * 0.08 };
  }

  render(room, equipmentList, staffList, hoveredItem) {
    this.t += 0.08;
    const ctx = this.ctx;
    const { width, height } = this.canvas;

    ctx.clearRect(0, 0, width, height);

    // Dark architectural outer frame
    ctx.fillStyle = '#252b34';
    ctx.fillRect(0, 0, width, height);

    const x0 = 36, x1 = width - 36;
    const y0 = 32, y1 = height - 24;

    const p00 = this.project(x0, y0, 0, width, height);
    const p10 = this.project(x1, y0, 0, width, height);
    const p11 = this.project(x1, y1, 0, width, height);
    const p01 = this.project(x0, y1, 0, width, height);

    // Tall back wall (top edge) & right-side wall (right edge)
    const wallH = 44;
    const t00 = this.project(x0, y0, wallH, width, height);
    const t10 = this.project(x1, y0, wallH, width, height);
    const t11 = this.project(x1, y1, wallH, width, height);

    // Back wall
    ctx.fillStyle = '#525b66';
    ctx.beginPath();
    ctx.moveTo(p00.x, p00.y);
    ctx.lineTo(p10.x, p10.y);
    ctx.lineTo(t10.x, t10.y);
    ctx.lineTo(t00.x, t00.y);
    ctx.closePath();
    ctx.fill();

    // Tile lines on back wall
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1;
    for (let wx = x0 + 60; wx < x1; wx += 60) {
      const b = this.project(wx, y0, 0, width, height);
      const u = this.project(wx, y0, wallH, width, height);
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(u.x, u.y); ctx.stroke();
    }

    // Right wall
    ctx.fillStyle = '#434b55';
    ctx.beginPath();
    ctx.moveTo(p10.x, p10.y);
    ctx.lineTo(p11.x, p11.y);
    ctx.lineTo(t11.x, t11.y);
    ctx.lineTo(t10.x, t10.y);
    ctx.closePath();
    ctx.fill();

    // Wall top cap
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(t00.x, t00.y);
    ctx.lineTo(t10.x, t10.y);
    ctx.lineTo(t11.x, t11.y);
    ctx.stroke();

    // Floor polygon
    const floorGrad = ctx.createLinearGradient(p10.x, p10.y, p01.x, p01.y);
    if (room.id === 'core_opening') {
      floorGrad.addColorStop(0, '#88909b');
      floorGrad.addColorStop(1, '#b4bac2');
    } else {
      floorGrad.addColorStop(0, '#8f8c83');
      floorGrad.addColorStop(1, '#bdb9af');
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p00.x, p00.y);
    ctx.lineTo(p10.x, p10.y);
    ctx.lineTo(p11.x, p11.y);
    ctx.lineTo(p01.x, p01.y);
    ctx.closePath();
    ctx.fillStyle = floorGrad;
    ctx.fill();
    ctx.clip();

    // Angled floor tiles
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
    ctx.lineWidth = 1;
    for (let gx = x0 + 50; gx < x1; gx += 50) {
      const a = this.project(gx, y0, 0, width, height);
      const b = this.project(gx, y1, 0, width, height);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let gy = y0 + 45; gy < y1; gy += 45) {
      const a = this.project(x0, gy, 0, width, height);
      const b = this.project(x1, gy, 0, width, height);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    // Core opening trays & marking logs
    if (room.id === 'core_opening') {
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const tx = 150 + c * 195;
          const ty = 150 + r * 95;
          const a = this.project(tx, ty, 3, width, height);
          const b = this.project(tx + 145, ty, 3, width, height);
          const d = this.project(tx + 145, ty + 42, 3, width, height);
          const e = this.project(tx, ty + 42, 3, width, height);
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.lineTo(e.x, e.y); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.2; ctx.stroke();

          // Core cylinders inside tray
          ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2;
          for (let k = 0; k < 3; k++) {
            const k1 = this.project(tx + 10, ty + 11 + k * 10, 5, width, height);
            const k2 = this.project(tx + 135, ty + 11 + k * 10, 5, width, height);
            ctx.beginPath(); ctx.moveTo(k1.x, k1.y); ctx.lineTo(k2.x, k2.y); ctx.stroke();
          }
        }
      }
    }

    // Floor drainage trough in sample_prep
    if (room.id === 'sample_prep') {
      const d1 = this.project(80, 270, 0, width, height);
      const d2 = this.project(780, 270, 0, width, height);
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(d1.x, d1.y); ctx.lineTo(d2.x, d2.y); ctx.stroke();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(d1.x, d1.y); ctx.lineTo(d2.x, d2.y); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Restricted zones
    for (const z of room.zones || []) {
      const z1 = this.project(z.x, z.y, 0, width, height);
      const z2 = this.project(z.x + z.w, z.y, 0, width, height);
      const z3 = this.project(z.x + z.w, z.y + z.h, 0, width, height);
      const z4 = this.project(z.x, z.y + z.h, 0, width, height);
      ctx.beginPath();
      ctx.moveTo(z1.x, z1.y); ctx.lineTo(z2.x, z2.y); ctx.lineTo(z3.x, z3.y); ctx.lineTo(z4.x, z4.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(51, 65, 85, 0.28)'; ctx.fill();
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.55)'; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
      z.label.split('\n').forEach((line, idx) => ctx.fillText(line, (z1.x + z3.x) * 0.5, z3.y - 18 + idx * 13));
    }

    ctx.restore();

    // Tall internal 2.5D walls
    for (const w of room.walls || []) {
      const hWall = 34;
      const a0 = this.project(w.x1, w.y1, 0, width, height);
      const b0 = this.project(w.x2, w.y2, 0, width, height);
      const a1 = this.project(w.x1, w.y1, hWall, width, height);
      const b1 = this.project(w.x2, w.y2, hWall, width, height);

      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(a0.x, a0.y); ctx.lineTo(b0.x, b0.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(a1.x, a1.y);
      ctx.closePath(); ctx.fill();

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(b1.x, b1.y); ctx.stroke();
    }

    // Stairs in 2.5D
    if (room.stairs) {
      const s = room.stairs;
      const sp1 = this.project(s.x, s.y, 0, width, height);
      const sp2 = this.project(s.x + s.w, s.y, 0, width, height);
      const sp3 = this.project(s.x + s.w, s.y + s.h, 0, width, height);
      const sp4 = this.project(s.x, s.y + s.h, 0, width, height);
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.moveTo(sp1.x, sp1.y); ctx.lineTo(sp2.x, sp2.y); ctx.lineTo(sp3.x, sp3.y); ctx.lineTo(sp4.x, sp4.y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.5; ctx.stroke();
      for (let i = 1; i < 6; i++) {
        const sy = s.y + (s.h / 6) * i;
        const a = this.project(s.x, sy, i * 2.5, width, height);
        const b = this.project(s.x + s.w, sy, i * 2.5, width, height);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
      s.label.split('\n').forEach((line, idx) => ctx.fillText(line, (sp1.x + sp2.x) * 0.5, sp1.y - 14 + idx * 12));
    }

    // Sort drawables back-to-front by (x + y) for right-side camera
    const drawables = [];
    for (const eq of equipmentList) {
      drawables.push({ kind: 'eq', depth: eq.x * 0.35 + (eq.y + eq.h) * 1.15, data: eq });
    }
    for (const npc of staffList) {
      const prev = this.prevPos.get(npc.id);
      const moved = prev ? (Math.hypot(npc.x - prev.x, npc.y - prev.y) > 0.15) : false;
      this.prevPos.set(npc.id, { x: npc.x, y: npc.y });
      npc._isWalking = Boolean(npc.moving || moved);
      drawables.push({ kind: 'npc', depth: npc.x * 0.35 + npc.y * 1.15, data: npc });
    }
    drawables.sort((a, b) => a.depth - b.depth);

    for (const item of drawables) {
      const isHovered = hoveredItem && hoveredItem.id === item.data.id;
      if (item.kind === 'eq') this.drawEquipment3D(ctx, item.data, isHovered, width, height);
      else this.drawAvatar3D(ctx, item.data, isHovered, width, height);
    }
  }

  getPalette(eq) {
    if (eq.id === 'italian_press' || eq.id === 'shear_device') {
      return { body: '#e2e8f0', side: '#94a3b8', accent: '#0284c7', trim: '#38bdf8' };
    }
    if (eq.id === 'russian_press') {
      return { body: '#64748b', side: '#475569', accent: '#94a3b8', trim: '#cbd5e1' };
    }
    if (eq.id === 'chinese_press' || eq.id === 'txt_stand' || eq.id === 'deform_press') {
      return { body: '#d6cbb8', side: '#b5a892', accent: '#16a34a', trim: '#4ade80' };
    }
    if (eq.id.includes('saw')) {
      return { body: '#cbd5e1', side: '#64748b', accent: '#1e293b', trim: '#ef4444' };
    }
    if (eq.id.includes('grinder')) {
      return { body: '#dbeafe', side: '#93c5fd', accent: '#2563eb', trim: '#60a5fa' };
    }
    if (eq.id.includes('core_boxes')) {
      return { body: '#bfdbfe', side: '#60a5fa', accent: '#1d4ed8', trim: '#93c5fd' };
    }
    if (eq.id === 'mixing_station') {
      return { body: '#e2e8f0', side: '#94a3b8', accent: '#dc2626', trim: '#0d9488' };
    }
    return { body: '#cbd5e1', side: '#64748b', accent: '#475569', trim: '#94a3b8' };
  }

  drawBox3D(ctx, x, y, w, h, zH, pal, width, height) {
    const p00 = this.project(x, y, 0, width, height);
    const p10 = this.project(x + w, y, 0, width, height);
    const p11 = this.project(x + w, y + h, 0, width, height);
    const p01 = this.project(x, y + h, 0, width, height);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
    ctx.beginPath();
    ctx.moveTo(p00.x + 6, p00.y + 5); ctx.lineTo(p10.x + 8, p10.y + 5);
    ctx.lineTo(p11.x + 8, p11.y + 7); ctx.lineTo(p01.x + 6, p01.y + 7);
    ctx.closePath(); ctx.fill();

    const t00 = this.project(x, y, zH, width, height);
    const t10 = this.project(x + w, y, zH, width, height);
    const t11 = this.project(x + w, y + h, zH, width, height);
    const t01 = this.project(x, y + h, zH, width, height);

    ctx.fillStyle = pal.side;
    ctx.beginPath(); ctx.moveTo(p10.x, p10.y); ctx.lineTo(p11.x, p11.y); ctx.lineTo(t11.x, t11.y); ctx.lineTo(t10.x, t10.y); ctx.closePath(); ctx.fill();

    ctx.fillStyle = pal.body;
    ctx.beginPath(); ctx.moveTo(p01.x, p01.y); ctx.lineTo(p11.x, p11.y); ctx.lineTo(t11.x, t11.y); ctx.lineTo(t01.x, t01.y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)'; ctx.lineWidth = 1; ctx.stroke();

    ctx.fillStyle = pal.body;
    ctx.beginPath(); ctx.moveTo(t00.x, t00.y); ctx.lineTo(t10.x, t10.y); ctx.lineTo(t11.x, t11.y); ctx.lineTo(t01.x, t01.y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)'; ctx.lineWidth = 1.2; ctx.stroke();

    return { p00, p10, p11, p01, t00, t10, t11, t01 };
  }

  drawEquipment3D(ctx, eq, isHovered, width, height) {
    ctx.save();
    const pal = this.getPalette(eq);
    const zH = eq.id.includes('press') || eq.id === 'txt_stand' ? 34 : (eq.id.includes('table') || eq.id.includes('rack') ? 13 : 20);

    if (isHovered) { ctx.shadowColor = pal.trim; ctx.shadowBlur = 14; }
    const box = this.drawBox3D(ctx, eq.x, eq.y, eq.w, eq.h, zH, pal, width, height);
    ctx.shadowBlur = 0;

    if (eq.id.includes('press') || eq.id === 'txt_stand') {
      // Twin guide columns + upper/lower platen + rock specimen + side controller
      const cL1 = this.project(eq.x + 14, eq.y + eq.h * 0.5, 5, width, height);
      const cL2 = this.project(eq.x + 14, eq.y + eq.h * 0.5, zH - 2, width, height);
      const cR1 = this.project(eq.x + eq.w - 14, eq.y + eq.h * 0.5, 5, width, height);
      const cR2 = this.project(eq.x + eq.w - 14, eq.y + eq.h * 0.5, zH - 2, width, height);
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cL1.x, cL1.y); ctx.lineTo(cL2.x, cL2.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cR1.x, cR1.y); ctx.lineTo(cR2.x, cR2.y); ctx.stroke();

      const pTopA = this.project(eq.x + 10, eq.y + eq.h * 0.5, zH - 6, width, height);
      const pTopB = this.project(eq.x + eq.w - 10, eq.y + eq.h * 0.5, zH - 6, width, height);
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(pTopA.x, pTopA.y); ctx.lineTo(pTopB.x, pTopB.y); ctx.stroke();

      const sBot = this.project(eq.x + eq.w * 0.5, eq.y + eq.h * 0.5, 8, width, height);
      const sTop = this.project(eq.x + eq.w * 0.5, eq.y + eq.h * 0.5, 20, width, height);
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(sBot.x, sBot.y); ctx.lineTo(sTop.x, sTop.y); ctx.stroke();

      // Control monitor next to press
      const m1 = this.project(eq.x + eq.w + 8, eq.y + eq.h * 0.4, 10, width, height);
      const m2 = this.project(eq.x + eq.w + 8, eq.y + eq.h * 0.4, 24, width, height);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(m1.x, m1.y); ctx.lineTo(m2.x, m2.y); ctx.stroke();
    } else if (eq.id === 'shear_device') {
      const sh1 = this.project(eq.x + 14, eq.y + eq.h * 0.5, zH + 3, width, height);
      const sh2 = this.project(eq.x + eq.w - 14, eq.y + eq.h * 0.5, zH + 3, width, height);
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(sh1.x, sh1.y); ctx.lineTo(sh2.x, sh2.y); ctx.stroke();
      const car = this.project(eq.x + eq.w * 0.5, eq.y + eq.h * 0.5, zH + 5, width, height);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(car.x - 9, car.y - 5, 18, 10);
    } else if (eq.id.includes('saw')) {
      const disc = this.project(eq.x + eq.w * 0.5, eq.y + eq.h * 0.5, zH + 5, width, height);
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(disc.x, disc.y, 12, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.2; ctx.stroke();
    } else if (eq.id.includes('grinder')) {
      const d1 = this.project(eq.x + eq.w * 0.34, eq.y + eq.h * 0.5, zH + 3, width, height);
      const d2 = this.project(eq.x + eq.w * 0.66, eq.y + eq.h * 0.5, zH + 3, width, height);
      ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(d1.x, d1.y, 7.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(d2.x, d2.y, 7.5, 0, Math.PI * 2); ctx.stroke();
    } else if (eq.id.includes('table') || eq.id.includes('rack')) {
      for (let cx = eq.x + 16; cx < eq.x + eq.w - 14; cx += 24) {
        const b = this.project(cx, eq.y + eq.h * 0.5, zH + 3, width, height);
        ctx.fillStyle = '#475569';
        ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (eq.id.includes('core_boxes')) {
      for (let cx = eq.x + 18; cx < eq.x + eq.w - 18; cx += 30) {
        const b = this.project(cx, eq.y + eq.h * 0.5, zH + 3, width, height);
        ctx.fillStyle = '#1d4ed8'; ctx.fillRect(b.x - 9, b.y - 5, 18, 10);
      }
    } else if (eq.id === 'mixing_station') {
      const m = this.project(eq.x + eq.w * 0.5, eq.y + eq.h * 0.5, zH + 4, width, height);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(m.x + 12, m.y - 8, 12, 16);
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(m.x - 10, m.y + 2, 7, 0, Math.PI * 2); ctx.fill();
    }

    if (eq.interactive) {
      ctx.strokeStyle = isHovered ? '#ffffff' : pal.accent;
      ctx.lineWidth = isHovered ? 2.5 : 1.6;
      ctx.beginPath();
      ctx.moveTo(box.t00.x, box.t00.y); ctx.lineTo(box.t10.x, box.t10.y); ctx.lineTo(box.t11.x, box.t11.y); ctx.lineTo(box.t01.x, box.t01.y);
      ctx.closePath(); ctx.stroke();

      const badge = this.project(eq.x + eq.w - 10, eq.y + 10, zH + 4, width, height);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(badge.x, badge.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 8.5px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('\u25b6', badge.x + 0.5, badge.y + 2.8);
    }

    const labelPt = this.project(eq.x + eq.w * 0.5, eq.y + eq.h * 0.5, zH + 12, width, height);
    ctx.font = eq.interactive ? 'bold 11px sans-serif' : '10px sans-serif';
    const tw = ctx.measureText(eq.name).width + 12;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    this.roundRect(ctx, labelPt.x - tw * 0.5, labelPt.y - 8, tw, 15, 4, true, false);
    ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center';
    ctx.fillText(eq.name, labelPt.x, labelPt.y + 3);
    ctx.restore();
  }

  drawAvatar3D(ctx, npc, isHovered, width, height) {
    const av = npc.avatar || { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' };
    const s = 1.5;
    const walking = Boolean(npc._isWalking);
    const swing = walking ? Math.sin(this.t * 8) : 0;
    const bob = walking ? Math.abs(Math.cos(this.t * 8)) * 3.5 : 0;

    const base = this.project(npc.x, npc.y, 0, width, height);
    const hipPt = this.project(npc.x, npc.y, 11 * s + bob, width, height);
    const shoulderPt = this.project(npc.x, npc.y, 21 * s + bob, width, height);
    const headPt = this.project(npc.x, npc.y, 31 * s + bob, width, height);
    const tagPt = this.project(npc.x, npc.y, 50 * s + bob, width, height);

    ctx.save();
    if (isHovered) { ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 14; }

    // Ground shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.beginPath(); ctx.ellipse(base.x + 5, base.y + 4, 14, 5.5, 0, 0, Math.PI * 2); ctx.fill();

    // Animated legs
    ctx.strokeStyle = av.pants;
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hipPt.x - 4, hipPt.y);
    ctx.lineTo(base.x - 4 - swing * 7, base.y);
    ctx.moveTo(hipPt.x + 4, hipPt.y);
    ctx.lineTo(base.x + 4 + swing * 7, base.y);
    ctx.stroke();

    // Torso
    ctx.fillStyle = av.shirt;
    this.roundRect(ctx, shoulderPt.x - 9.5, shoulderPt.y - 2, 19, 13, 5, true, false);
    ctx.strokeStyle = isHovered ? '#ffffff' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = isHovered ? 2.4 : 1.4;
    this.roundRect(ctx, shoulderPt.x - 9.5, shoulderPt.y - 2, 19, 13, 5, false, true);

    // Animated arms (opposite swing to legs)
    ctx.strokeStyle = av.shirt;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(shoulderPt.x - 9.5, shoulderPt.y + 1);
    ctx.lineTo(shoulderPt.x - 12 + swing * 7, shoulderPt.y + 10);
    ctx.moveTo(shoulderPt.x + 9.5, shoulderPt.y + 1);
    ctx.lineTo(shoulderPt.x + 12 - swing * 7, shoulderPt.y + 10);
    ctx.stroke();

    // Head & hair
    ctx.fillStyle = av.skin;
    ctx.beginPath(); ctx.arc(headPt.x, headPt.y, 6.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)'; ctx.lineWidth = 1; ctx.stroke();

    ctx.fillStyle = av.hair;
    ctx.beginPath(); ctx.arc(headPt.x, headPt.y - 1.5, 7.1, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();

    if (av.skinId === 'festive') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(headPt.x - 7, headPt.y - 3); ctx.lineTo(headPt.x + 7, headPt.y - 3); ctx.lineTo(headPt.x, headPt.y - 15); ctx.closePath(); ctx.fill();
    }

    ctx.shadowBlur = 0;
    ctx.font = 'bold 11px sans-serif';
    const tw = ctx.measureText(npc.name).width + 14;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    this.roundRect(ctx, tagPt.x - tw * 0.5, tagPt.y - 9, tw, 16, 5, true, false);
    ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center';
    ctx.fillText(npc.name, tagPt.x, tagPt.y + 3);

    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (fill) ctx.fill(); if (stroke) ctx.stroke();
  }
}