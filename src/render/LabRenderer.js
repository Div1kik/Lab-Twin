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
    const grad = ctx.createLinearGradient(0, 20, 0, height - 20);
    grad.addColorStop(0, room.id === 'core_opening' ? '#182438' : '#101827');
    grad.addColorStop(1, room.id === 'core_opening' ? '#22324d' : '#182438');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 40; x < width - 20; x += 40) { ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x, height - 20); ctx.stroke(); }
    for (let y = 40; y < height - 20; y += 40) { ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(width - 20, y); ctx.stroke(); }
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 10; ctx.strokeRect(20, 20, width - 40, height - 40);
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.strokeRect(16, 16, width - 32, height - 32);
    for (const z of room.zones || []) {
      ctx.save(); ctx.beginPath(); ctx.rect(z.x, z.y, z.w, z.h); ctx.clip();
      ctx.fillStyle = 'rgba(51, 65, 85, 0.45)'; ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)'; ctx.lineWidth = 2;
      for (let i = -z.h; i < z.w + z.h; i += 16) { ctx.beginPath(); ctx.moveTo(z.x + i, z.y); ctx.lineTo(z.x + i - z.h, z.y + z.h); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.strokeRect(z.x, z.y, z.w, z.h); ctx.setLineDash([]);
      ctx.fillStyle = '#cbd5e1'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      z.label.split('\n').forEach((line, idx) => ctx.fillText(line, z.x + z.w / 2, z.y + z.h - 28 + idx * 14));
    }
    if (room.id === 'press_hall') { ctx.strokeStyle = '#f87171'; ctx.lineWidth = 4; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(955, 90); ctx.lineTo(970, 90); ctx.stroke(); ctx.setLineDash([]); }
    for (const w of room.walls || []) {
      const thick = w.thickness || 7;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.55)'; ctx.lineWidth = thick + 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(w.x1 + 3, w.y1 + 5); ctx.lineTo(w.x2 + 3, w.y2 + 5); ctx.stroke();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = thick; ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke();
    }
    if (room.stairs) {
      const s = room.stairs;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.5)'; ctx.fillRect(s.x + 4, s.y + 5, s.w, s.h);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.strokeRect(s.x, s.y, s.w, s.h);
      for (let i = 1; i < 6; i++) { const sy = s.y + (s.h / 6) * i; ctx.beginPath(); ctx.moveTo(s.x, sy); ctx.lineTo(s.x + s.w, sy); ctx.stroke(); }
      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      s.label.split('\n').forEach((line, i) => ctx.fillText(line, s.x + s.w / 2, s.y - 22 + i * 13));
    }
    const items = [];
    for (const eq of equipmentList) items.push({ kind: 'eq', ySort: eq.y + eq.h, data: eq });
    for (const npc of staffList) items.push({ kind: 'npc', ySort: npc.y + 12, data: npc });
    items.sort((a, b) => a.ySort - b.ySort);
    for (const it of items) {
      const isHovered = hoveredItem && hoveredItem.id === it.data.id;
      if (it.kind === 'eq') this.drawStand(ctx, it.data, isHovered);
      else this.drawAvatar(ctx, it.data, isHovered);
    }
  }
  drawStand(ctx, eq, isHovered) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.52)'; this.roundRect(ctx, eq.x + 4, eq.y + 6, eq.w, eq.h, 8, true, false);
    ctx.fillStyle = eq.interactive ? eq.color : '#293548';
    ctx.globalAlpha = eq.interactive ? (isHovered ? 0.98 : 0.88) : 0.82;
    this.roundRect(ctx, eq.x, eq.y, eq.w, eq.h - 3, 8, true, false);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)'; this.roundRect(ctx, eq.x + 2, eq.y + 2, eq.w - 4, 8, 6, true, false);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.3)'; ctx.lineWidth = 1.6;
    if (eq.id.includes('press') || eq.id === 'txt_stand') {
      const pad = Math.min(18, eq.w * 0.16);
      ctx.beginPath(); ctx.moveTo(eq.x + pad, eq.y + 12); ctx.lineTo(eq.x + pad, eq.y + eq.h - 14); ctx.moveTo(eq.x + eq.w - pad, eq.y + 12); ctx.lineTo(eq.x + eq.w - pad, eq.y + eq.h - 14); ctx.stroke();
    } else if (eq.id.includes('core_boxes')) {
      for (let gx = eq.x + 30; gx < eq.x + eq.w - 18; gx += 34) { ctx.beginPath(); ctx.moveTo(gx, eq.y + 10); ctx.lineTo(gx, eq.y + eq.h - 12); ctx.stroke(); }
    }
    if (isHovered) { ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 14; }
    ctx.strokeStyle = isHovered ? '#ffffff' : (eq.interactive ? '#f1f5f9' : '#475569');
    ctx.lineWidth = isHovered ? 3 : 1.5;
    this.roundRect(ctx, eq.x, eq.y, eq.w, eq.h - 3, 8, false, true); ctx.shadowBlur = 0;
    if (eq.interactive) {
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(eq.x + eq.w - 12, eq.y + 12, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('\u25b6', eq.x + eq.w - 11.5, eq.y + 15);
    }
    ctx.fillStyle = '#f8fafc'; ctx.font = eq.interactive ? 'bold 12px sans-serif' : '11px sans-serif'; ctx.textAlign = 'center';
    this.drawWrappedText(ctx, eq.name, eq.x + eq.w / 2, eq.y + eq.h / 2 + 2, eq.w - 14, 14);
    ctx.restore();
  }
  drawAvatar(ctx, npc, isHovered) {
    const av = npc.avatar || { hair: '#334155', shirt: npc.color || '#38bdf8', skin: '#f1c29b', pants: '#1e293b' };
    const stride = npc.moving ? Math.sin(this.t * 6) : 0;
    const bob = npc.moving ? Math.abs(Math.cos(this.t * 6)) * -2 : 0;
    const x = npc.x, y = npc.y + bob;
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.55)'; ctx.beginPath(); ctx.ellipse(x, npc.y + 16, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = av.pants; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 3, y + 6); ctx.lineTo(x - 3 - stride * 4, y + 15); ctx.moveTo(x + 3, y + 6); ctx.lineTo(x + 3 + stride * 4, y + 15); ctx.stroke();
    ctx.fillStyle = av.shirt; this.roundRect(ctx, x - 9, y - 3, 18, 11, 5, true, false);
    ctx.strokeStyle = isHovered ? '#ffffff' : 'rgba(255,255,255,0.55)'; ctx.lineWidth = isHovered ? 2.2 : 1.2; this.roundRect(ctx, x - 9, y - 3, 18, 11, 5, false, true);
    ctx.fillStyle = av.skin; ctx.beginPath(); ctx.arc(x, y - 10, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = av.hair; ctx.beginPath(); ctx.arc(x, y - 11.5, 6.7, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.font = 'bold 10px sans-serif';
    const tw = ctx.measureText(npc.name).width + 14;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)'; this.roundRect(ctx, x - tw / 2, y - 36, tw, 16, 5, true, false);
    ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center'; ctx.fillText(npc.name, x, y - 25);
    ctx.restore();
  }
  roundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (fill) ctx.fill(); if (stroke) ctx.stroke();
  }
  drawWrappedText(ctx, text, cx, cy, maxWidth, lineHeight) {
    const words = text.split(' '); const lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxWidth && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    const sy = cy - ((lines.length - 1) * lineHeight) / 2 + 4;
    lines.forEach((l, i) => ctx.fillText(l, cx, sy + i * lineHeight));
  }
}