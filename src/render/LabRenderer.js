export class LabRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.t = 0;
    this.prevPos = new Map();
    this.walkPhase = new Map();
  }

  render(room, equipmentList, staffList, hoveredItem) {
    this.t += 0.04;
    const ctx = this.ctx;
    const { width, height } = this.canvas;

    ctx.clearRect(0, 0, width, height);

    // Outer frame & laboratory floor
    ctx.fillStyle = '#252b34';
    ctx.fillRect(0, 0, width, height);

    const padX = 24;
    const padTop = 34;
    const padBottom = 18;
    const floorW = width - padX * 2;
    const floorH = height - padTop - padBottom;

    // Back wall strip
    ctx.fillStyle = '#4e5662';
    ctx.fillRect(padX, padTop - 16, floorW, 16);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, padTop - 16);
    ctx.lineTo(padX + floorW, padTop - 16);
    ctx.stroke();

    // Main floor
    const floorGrad = ctx.createLinearGradient(0, padTop, 0, padTop + floorH);
    if (room.id === 'core_opening') {
      floorGrad.addColorStop(0, '#8d95a0');
      floorGrad.addColorStop(1, '#b4bac2');
    } else {
      floorGrad.addColorStop(0, '#96938a');
      floorGrad.addColorStop(1, '#bdb9af');
    }
    ctx.fillStyle = floorGrad;
    ctx.fillRect(padX, padTop, floorW, floorH);

    // Subtle floor grid
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.09)';
    ctx.lineWidth = 1;
    for (let x = padX + 48; x < padX + floorW; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, padTop); ctx.lineTo(x, padTop + floorH); ctx.stroke();
    }
    for (let y = padTop + 48; y < padTop + floorH; y += 48) {
      ctx.beginPath(); ctx.moveTo(padX, y); ctx.lineTo(padX + floorW, y); ctx.stroke();
    }

    // Core opening trays & marking logs
    if (room.id === 'core_opening') {
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const tx = 150 + c * 195;
          const ty = 155 + r * 95;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
          ctx.fillRect(tx + 3, ty + 4, 148, 42);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(tx, ty, 148, 42);
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(tx, ty, 148, 42);

          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 2;
          for (let k = 0; k < 3; k++) {
            ctx.beginPath();
            ctx.moveTo(tx + 10, ty + 11 + k * 10);
            ctx.lineTo(tx + 136, ty + 11 + k * 10);
            ctx.stroke();
          }
        }
      }
    }

    // Floor drainage trough in sample_prep
    if (room.id === 'sample_prep') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(70, 268, 710, 10);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      for (let gx = 74; gx < 776; gx += 8) {
        ctx.beginPath(); ctx.moveTo(gx, 269); ctx.lineTo(gx, 277); ctx.stroke();
      }
    }

    // Restricted / workshop zones
    for (const z of room.zones || []) {
      ctx.save();
      ctx.beginPath(); ctx.rect(z.x, z.y, z.w, z.h); ctx.clip();
      ctx.fillStyle = 'rgba(51, 65, 85, 0.24)';
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.15)';
      ctx.lineWidth = 2;
      for (let i = -z.h; i < z.w + z.h; i += 16) {
        ctx.beginPath();
        ctx.moveTo(z.x + i, z.y);
        ctx.lineTo(z.x + i - z.h, z.y + z.h);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(z.x, z.y, z.w, z.h);
      ctx.setLineDash([]);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      z.label.split('\n').forEach((line, idx) => ctx.fillText(line, z.x + z.w / 2, z.y + z.h - 24 + idx * 13));
    }

    // Room perimeter border
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    ctx.strokeRect(padX, padTop, floorW, floorH);

    // Internal walls
    for (const w of room.walls || []) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.lineWidth = (w.thickness || 7) + 4;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(w.x1 + 3, w.y1 + 4); ctx.lineTo(w.x2 + 3, w.y2 + 4); ctx.stroke();

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = w.thickness || 7;
      ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke();
    }

    // Stairs
    if (room.stairs) {
      const s = room.stairs;
      ctx.fillStyle = '#334155';
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x, s.y, s.w, s.h);
      for (let i = 1; i < 6; i++) {
        const sy = s.y + (s.h / 6) * i;
        ctx.beginPath(); ctx.moveTo(s.x, sy); ctx.lineTo(s.x + s.w, sy); ctx.stroke();
      }
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      s.label.split('\n').forEach((line, idx) => ctx.fillText(line, s.x + s.w / 2, s.y - 16 + idx * 12));
    }

    // Smooth walk phase based on real movement distance
    for (const npc of staffList) {
      const prev = this.prevPos.get(npc.id);
      const dist = prev ? Math.hypot(npc.x - prev.x, npc.y - prev.y) : 0;
      this.prevPos.set(npc.id, { x: npc.x, y: npc.y });

      let phase = this.walkPhase.get(npc.id) || 0;
      if (dist > 0.08) {
        phase += Math.min(0.28, dist * 0.22);
        npc._walking = true;
      } else {
        phase *= 0.8;
        if (Math.abs(phase) < 0.03) phase = 0;
        npc._walking = phase > 0;
      }
      this.walkPhase.set(npc.id, phase);
      npc._phase = phase;
    }

    const drawables = [];
    for (const eq of equipmentList) drawables.push({ kind: 'eq', ySort: eq.y + eq.h, data: eq });
    for (const npc of staffList) drawables.push({ kind: 'npc', ySort: npc.y + 12, data: npc });
    drawables.sort((a, b) => a.ySort - b.ySort);

    for (const item of drawables) {
      const isHovered = hoveredItem && hoveredItem.id === item.data.id;
      if (item.kind === 'eq') this.drawStand25D(ctx, item.data, isHovered);
      else this.drawAvatar25D(ctx, item.data, isHovered);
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

  drawStand25D(ctx, eq, isHovered) {
    ctx.save();
    const { x, y, w, h } = eq;
    const pal = this.getPalette(eq);
    const lip = 8;

    // Shadow on floor
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    this.roundRect(ctx, x + 4, y + 5, w, h, 7, true, false);

    // Front 2.5D thickness lip
    ctx.fillStyle = pal.side;
    this.roundRect(ctx, x, y + h - lip, w, lip, 6, true, false);

    // Main stand surface
    ctx.fillStyle = pal.body;
    this.roundRect(ctx, x, y, w, h - lip * 0.5, 7, true, false);

    if (isHovered) {
      ctx.shadowColor = pal.trim;
      ctx.shadowBlur = 12;
    }
    ctx.strokeStyle = isHovered ? '#ffffff' : (eq.interactive ? pal.accent : '#475569');
    ctx.lineWidth = isHovered ? 2.6 : 1.7;
    this.roundRect(ctx, x, y, w, h - lip * 0.5, 7, false, true);
    ctx.shadowBlur = 0;

    const topH = h - lip * 0.5;

    // Instrument details
    if (eq.id.includes('press') || eq.id === 'txt_stand') {
      const colPad = Math.min(18, w * 0.16);
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + colPad, y + 8); ctx.lineTo(x + colPad, y + topH - 8);
      ctx.moveTo(x + w - colPad, y + 8); ctx.lineTo(x + w - colPad, y + topH - 8);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + colPad - 2, y + 8, w - colPad * 2 + 4, 5);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + w * 0.5 - 6, y + topH * 0.35, 12, 14);
    } else if (eq.id === 'shear_device' || eq.id === 'deform_press') {
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 12, y + topH * 0.5); ctx.lineTo(x + w - 12, y + topH * 0.5); ctx.stroke();
      ctx.fillStyle = pal.accent;
      ctx.fillRect(x + w * 0.5 - 8, y + topH * 0.5 - 6, 16, 12);
    } else if (eq.id.includes('saw')) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(x + w * 0.5, y + topH * 0.42, 10, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2; ctx.stroke();
    } else if (eq.id.includes('grinder')) {
      ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(x + w * 0.35, y + topH * 0.45, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + w * 0.65, y + topH * 0.45, 7, 0, Math.PI * 2); ctx.stroke();
    } else if (eq.id.includes('table') || eq.id.includes('rack')) {
      ctx.fillStyle = '#475569';
      for (let cx = x + 16; cx < x + w - 14; cx += 24) {
        ctx.beginPath(); ctx.arc(cx, y + topH * 0.42, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (eq.id.includes('core_boxes')) {
      ctx.fillStyle = '#1d4ed8';
      for (let cx = x + 16; cx < x + w - 18; cx += 28) {
        ctx.fillRect(cx, y + 8, 18, topH - 16);
      }
    } else if (eq.id === 'mixing_station') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x + w - 26, y + 8, 14, 18);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(x + 24, y + topH * 0.45, 7, 0, Math.PI * 2); ctx.fill();
    }

    if (eq.interactive) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(x + w - 11, y + 11, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 8.5px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('\u25b6', x + w - 10.5, y + 13.8);
    }

    // Label
    ctx.font = eq.interactive ? 'bold 11px sans-serif' : '10px sans-serif';
    const tw = ctx.measureText(eq.name).width + 12;
    const lx = x + w * 0.5;
    const ly = y + topH - 10;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    this.roundRect(ctx, lx - tw * 0.5, ly - 8, tw, 15, 4, true, false);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(eq.name, lx, ly + 3);

    ctx.restore();
  }

  drawAvatar25D(ctx, npc, isHovered) {
    const av = npc.avatar || { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' };
    const phase = npc._phase || 0;
    const stride = Math.sin(phase);
    const bob = npc._walking ? Math.abs(Math.cos(phase)) * 1.8 : 0;

    const footY = npc.y + 15;
    const hipY = npc.y + 5 - bob;
    const shY = npc.y - 5 - bob;
    const headY = npc.y - 14 - bob;

    ctx.save();
    if (isHovered) { ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 12; }

    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.beginPath(); ctx.ellipse(npc.x + 3, footY + 2, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = av.pants;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(npc.x - 3.5, hipY); ctx.lineTo(npc.x - 3.5 - stride * 4.5, footY);
    ctx.moveTo(npc.x + 3.5, hipY); ctx.lineTo(npc.x + 3.5 + stride * 4.5, footY);
    ctx.stroke();

    ctx.fillStyle = av.shirt;
    this.roundRect(ctx, npc.x - 9, shY - 2, 18, 11, 5, true, false);
    ctx.strokeStyle = isHovered ? '#ffffff' : 'rgba(255,255,255,0.8)';
    ctx.lineWidth = isHovered ? 2.2 : 1.3;
    this.roundRect(ctx, npc.x - 9, shY - 2, 18, 11, 5, false, true);

    ctx.strokeStyle = av.shirt;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(npc.x - 9, shY + 1); ctx.lineTo(npc.x - 11 + stride * 3.5, shY + 8);
    ctx.moveTo(npc.x + 9, shY + 1); ctx.lineTo(npc.x + 11 - stride * 3.5, shY + 8);
    ctx.stroke();

    ctx.fillStyle = av.skin;
    ctx.beginPath(); ctx.arc(npc.x, headY, 6.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = av.hair;
    ctx.beginPath(); ctx.arc(npc.x, headY - 1.4, 6.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();

    if (av.skinId === 'festive') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(npc.x - 6.5, headY - 3); ctx.lineTo(npc.x + 6.5, headY - 3); ctx.lineTo(npc.x, headY - 14); ctx.closePath(); ctx.fill();
    }

    ctx.shadowBlur = 0;
    ctx.font = 'bold 10.5px sans-serif';
    const tw = ctx.measureText(npc.name).width + 12;
    const tagY = headY - 17;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    this.roundRect(ctx, npc.x - tw * 0.5, tagY - 7, tw, 15, 4, true, false);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(npc.name, npc.x, tagY + 3.5);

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