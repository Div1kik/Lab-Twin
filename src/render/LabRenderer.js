export class LabRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.t = 0;
  }

  render(room, equipmentList, staffList, hoveredItem) {
    this.t += 0.06;
    const ctx = this.ctx;
    const { width, height } = this.canvas;

    ctx.clearRect(0, 0, width, height);

    const floorGrad = ctx.createLinearGradient(0, 20, 0, height - 20);
    floorGrad.addColorStop(0, room.id === 'core_opening' ? '#8d949e' : '#98958d');
    floorGrad.addColorStop(1, room.id === 'core_opening' ? '#a4aab2' : '#b3afa6');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(30, 41, 59, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 60; x < width - 20; x += 60) {
      ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x, height - 20); ctx.stroke();
    }
    for (let y = 50; y < height - 20; y += 50) {
      ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(width - 20, y); ctx.stroke();
    }

    // Floor drainage grate in sample_prep (seen in real prep & mixing room)
    if (room.id === 'sample_prep') {
      ctx.fillStyle = '#475569';
      ctx.fillRect(60, 268, 720, 12);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.2;
      for (let gx = 64; gx < 778; gx += 8) {
        ctx.beginPath(); ctx.moveTo(gx, 269); ctx.lineTo(gx, 279); ctx.stroke();
      }
    }

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, width - 40, height - 40);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, width - 32, height - 32);

    for (const z of room.zones || []) {
      ctx.save(); ctx.beginPath(); ctx.rect(z.x, z.y, z.w, z.h); ctx.clip();
      ctx.fillStyle = 'rgba(71, 85, 105, 0.34)'; ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)'; ctx.lineWidth = 2;
      for (let i = -z.h; i < z.w + z.h; i += 16) {
        ctx.beginPath(); ctx.moveTo(z.x + i, z.y); ctx.lineTo(z.x + i - z.h, z.y + z.h); ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.strokeRect(z.x, z.y, z.w, z.h); ctx.setLineDash([]);
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      z.label.split('\n').forEach((line, idx) => ctx.fillText(line, z.x + z.w / 2, z.y + z.h - 28 + idx * 14));
    }

    if (room.id === 'press_hall') {
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 3.5; ctx.setLineDash([6, 3]);
      ctx.beginPath(); ctx.moveTo(955, 95); ctx.lineTo(972, 95); ctx.stroke(); ctx.setLineDash([]);
    }

    for (const w of room.walls || []) {
      const thick = w.thickness || 7;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)'; ctx.lineWidth = thick + 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(w.x1 + 3, w.y1 + 5); ctx.lineTo(w.x2 + 3, w.y2 + 5); ctx.stroke();
      ctx.strokeStyle = '#334155'; ctx.lineWidth = thick;
      ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke();
    }

    if (room.stairs) {
      const s = room.stairs;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)'; ctx.fillRect(s.x + 4, s.y + 5, s.w, s.h);
      ctx.fillStyle = '#334155'; ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ctx.strokeRect(s.x, s.y, s.w, s.h);
      for (let i = 1; i < 6; i++) {
        const sy = s.y + (s.h / 6) * i;
        ctx.beginPath(); ctx.moveTo(s.x, sy); ctx.lineTo(s.x + s.w, sy); ctx.stroke();
      }
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      s.label.split('\n').forEach((line, i) => ctx.fillText(line, s.x + s.w / 2, s.y - 22 + i * 13));
    }

    const items = [];
    for (const eq of equipmentList) items.push({ kind: 'eq', ySort: eq.y + eq.h, data: eq });
    for (const npc of staffList) items.push({ kind: 'npc', ySort: npc.y + 12, data: npc });
    items.sort((a, b) => a.ySort - b.ySort);

    for (const it of items) {
      const isHovered = hoveredItem && hoveredItem.id === it.data.id;
      if (it.kind === 'eq') this.drawInstrument(ctx, it.data, isHovered);
      else this.drawAvatar(ctx, it.data, isHovered);
    }
  }

  drawInstrument(ctx, eq, isHovered) {
    ctx.save();
    const { x, y, w, h } = eq;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
    this.roundRect(ctx, x + 4, y + 6, w, h, 8, true, false);

    ctx.fillStyle = '#1e293b';
    this.roundRect(ctx, x, y, w, h - 2, 8, true, false);

    const accent = eq.interactive ? eq.color : '#64748b';

    if (eq.id.includes('press') || eq.id === 'txt_stand') {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
      this.roundRect(ctx, x + 8, y + 8, w - 16, h - 14, 5, true, false);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x + 14, y + 10, 6, h - 22);
      ctx.fillRect(x + w - 20, y + 10, 6, h - 22);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(x + 10, y + 9, w - 20, 7);
      ctx.fillRect(x + 10, y + h - 17, w - 20, 7);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + w / 2 - 6, y + h / 2 - 8, 12, 15);
    } else if (eq.id.includes('saw')) {
      // Stone saw PRIME style: rail frame, black blade guard & large cutting disc
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 10, y + 26, w - 20, 6);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(x + w / 2, y + 24, 15, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + w / 2 - 8, y + 17); ctx.lineTo(x + w / 2 + 8, y + 17); ctx.stroke();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x + w / 2, y + 26, 12, 0, Math.PI); ctx.stroke();
    } else if (eq.id.includes('grinder')) {
      // Twin-disc grinding station
      ctx.fillStyle = '#3b82f6'; ctx.globalAlpha = 0.25;
      this.roundRect(ctx, x + 6, y + 8, w - 12, h - 16, 6, true, false); ctx.globalAlpha = 1;
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(x + w * 0.34, y + 26, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + w * 0.66, y + 26, 9, 0, Math.PI * 2); ctx.stroke();
    } else if (eq.id.includes('crusher')) {
      // Jaw crusher with flywheel & motor
      ctx.fillStyle = '#0d9488'; ctx.globalAlpha = 0.3;
      this.roundRect(ctx, x + 8, y + 8, w - 16, h - 16, 5, true, false); ctx.globalAlpha = 1;
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x + w - 18, y + 24, 10, 0, Math.PI * 2); ctx.stroke();
    } else if (eq.id.includes('table') || eq.id.includes('rack')) {
      // Rack / table with sieves, blue core boxes & samples
      ctx.fillStyle = '#2563eb'; ctx.globalAlpha = 0.35;
      this.roundRect(ctx, x + 5, y + 7, w - 10, h - 12, 5, true, false); ctx.globalAlpha = 1;
      ctx.fillStyle = '#cbd5e1';
      for (let cx = x + 14; cx < x + w - 18; cx += 22) {
        ctx.beginPath(); ctx.arc(cx, y + h / 2 - 4, 5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (eq.id.includes('core_boxes')) {
      ctx.fillStyle = '#2563eb';
      for (let cx = x + 14; cx < x + w - 22; cx += 28) {
        this.roundRect(ctx, cx, y + 12, 20, h - 22, 4, true, false);
      }
    } else if (eq.id === 'cryo_chamber') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      this.roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 6, true, false);
    } else if (eq.id.includes('drying_oven')) {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
      this.roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 6, true, false);
    } else if (eq.id === 'mixing_station') {
      // Mixing station: digital scale, red organizer bins & planetary mixer
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x + 16, y + 22, 26, 20);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x + w - 34, y + 18, 20, 28);
      ctx.fillStyle = '#0d9488';
      ctx.beginPath(); ctx.arc(x + w / 2, y + 58, 12, 0, Math.PI * 2); ctx.fill();
    }

    if (isHovered) {
      ctx.shadowColor = '#2563eb';
      ctx.shadowBlur = 14;
    }
    ctx.strokeStyle = isHovered ? '#ffffff' : (eq.interactive ? accent : '#475569');
    ctx.lineWidth = isHovered ? 3 : 2;
    this.roundRect(ctx, x, y, w, h - 2, 8, false, true);
    ctx.shadowBlur = 0;

    if (eq.interactive) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(x + w - 12, y + 12, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('\u25b6', x + w - 11.5, y + 15);
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = eq.interactive ? 'bold 11.5px sans-serif' : '10.5px sans-serif';
    ctx.textAlign = 'center';
    this.drawWrappedText(ctx, eq.name, x + w / 2, y + h - 12, w - 14, 13);
    ctx.restore();
  }

  drawAvatar(ctx, npc, isHovered) {
    const av = npc.avatar || { hair: '#1e293b', shirt: '#1e293b', skin: '#f1c29b', pants: '#0f172a' };
    const stride = npc.moving ? Math.sin(this.t * 6) : 0;
    const bob = npc.moving ? Math.abs(Math.cos(this.t * 6)) * -2 : 0;
    const x = npc.x, y = npc.y + bob;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.beginPath(); ctx.ellipse(x, npc.y + 16, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = av.pants; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 3, y + 6); ctx.lineTo(x - 3 - stride * 4, y + 15);
    ctx.moveTo(x + 3, y + 6); ctx.lineTo(x + 3 + stride * 4, y + 15);
    ctx.stroke();
    ctx.fillStyle = av.shirt;
    this.roundRect(ctx, x - 9, y - 3, 18, 11, 5, true, false);
    ctx.strokeStyle = isHovered ? '#ffffff' : 'rgba(255,255,255,0.75)';
    ctx.lineWidth = isHovered ? 2.2 : 1.2;
    this.roundRect(ctx, x - 9, y - 3, 18, 11, 5, false, true);
    ctx.fillStyle = av.skin;
    ctx.beginPath(); ctx.arc(x, y - 10, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = av.hair;
    ctx.beginPath(); ctx.arc(x, y - 11.5, 6.7, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.font = 'bold 10px sans-serif';
    const tw = ctx.measureText(npc.name).width + 14;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    this.roundRect(ctx, x - tw / 2, y - 36, tw, 16, 5, true, false);
    ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center';
    ctx.fillText(npc.name, x, y - 25);
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (fill) ctx.fill(); if (stroke) ctx.stroke();
  }

  drawWrappedText(ctx, text, cx, cy, maxWidth, lineHeight) {
    const words = text.split(' '); const lines = []; let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (ctx.measureText(t).width > maxWidth && cur) { lines.push(cur); cur = w; } else cur = t;
    }
    if (cur) lines.push(cur);
    const sy = cy - ((lines.length - 1) * lineHeight) / 2 + 4;
    lines.forEach((l, i) => ctx.fillText(l, cx, sy + i * lineHeight));
  }
}