export class LabRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  render(room, equipmentList, staffList, hoveredItem) {
    const ctx = this.ctx;
    const { width, height } = this.canvas;

    ctx.fillStyle = '#131c2e';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (let y = 0; y < height; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 6;
    ctx.strokeRect(20, 20, width - 40, height - 40);

    for (const z of room.zones || []) {
      ctx.fillStyle = 'rgba(100, 116, 139, 0.22)';
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(z.x, z.y, z.w, z.h);
      ctx.setLineDash([]);

      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      const lines = z.label.split('\n');
      lines.forEach((line, idx) => {
        ctx.fillText(line, z.x + z.w / 2, z.y + z.h - 28 + idx * 14);
      });
    }

    for (const w of room.walls || []) {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = w.thickness || 6;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();
    }

    if (room.stairs) {
      const s = room.stairs;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x, s.y, s.w, s.h);
      for (let i = 1; i < 6; i++) {
        const sy = s.y + (s.h / 6) * i;
        ctx.beginPath(); ctx.moveTo(s.x, sy); ctx.lineTo(s.x + s.w, sy); ctx.stroke();
      }
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      s.label.split('\n').forEach((line, i) => {
        ctx.fillText(line, s.x + s.w / 2, s.y - 22 + i * 13);
      });

      ctx.fillStyle = '#64748b';
      ctx.font = '11px sans-serif';
      ctx.fillText('в†ђ РџСЂРѕС…РѕРґ РІ РјРµС…РјР°СЃС‚РµСЂСЃРєСѓСЋ', 120, 475);
    }

    for (const eq of equipmentList) {
      const isHovered = hoveredItem && hoveredItem.id === eq.id;
      ctx.fillStyle = eq.interactive ? eq.color : 'rgba(51, 65, 85, 0.75)';
      ctx.globalAlpha = eq.interactive ? (isHovered ? 1 : 0.85) : 0.7;
      this.roundRect(ctx, eq.x, eq.y, eq.w, eq.h, 8, true, false);
      ctx.globalAlpha = 1;

      ctx.strokeStyle = isHovered ? '#ffffff' : (eq.interactive ? '#e2e8f0' : '#475569');
      ctx.lineWidth = isHovered ? 3 : 1.5;
      this.roundRect(ctx, eq.x, eq.y, eq.w, eq.h, 8, false, true);

      if (eq.interactive) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(eq.x + eq.w - 12, eq.y + 12, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('в–¶', eq.x + eq.w - 11.5, eq.y + 15.5);
      }

      ctx.fillStyle = '#f8fafc';
      ctx.font = eq.interactive ? 'bold 12px sans-serif' : '11px sans-serif';
      ctx.textAlign = 'center';
      this.drawWrappedText(ctx, eq.name, eq.x + eq.w / 2, eq.y + eq.h / 2, eq.w - 10, 14);
    }

    for (const npc of staffList) {
      const isHovered = hoveredItem && hoveredItem.id === npc.id;
      ctx.beginPath();
      ctx.arc(npc.x, npc.y, isHovered ? 17 : 14, 0, Math.PI * 2);
      ctx.fillStyle = npc.color;
      ctx.fill();
      ctx.lineWidth = isHovered ? 3 : 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(npc.x - 42, npc.y - 33, 84, 16);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(npc.name, npc.x, npc.y - 22);
    }
  }

  roundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  drawWrappedText(ctx, text, cx, cy, maxWidth, lineHeight) {
    const words = text.split(' ');
    const lines = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    const startY = cy - ((lines.length - 1) * lineHeight) / 2 + 4;
    lines.forEach((line, idx) => ctx.fillText(line, cx, startY + idx * lineHeight));
  }
}