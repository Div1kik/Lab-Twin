export class LabRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.t = 0;
  }

  render(room, equipmentList, staffList, hoveredItem) {
    this.t += 0.05;
    const ctx = this.ctx;
    const { width, height } = this.canvas;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = room.id === 'core_opening' ? '#192438' : '#111a2b';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 20; x < width - 20; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x, height - 20); ctx.stroke();
    }
    for (let y = 20; y < height - 20; y += 40) {
      ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(width - 20, y); ctx.stroke();
    }

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 6;
    ctx.strokeRect(20, 20, width - 40, height - 40);

    for (const z of room.zones || []) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(z.x, z.y, z.w, z.h);
      ctx.clip();

      ctx.fillStyle = 'rgba(51, 65, 85, 0.45)';
      ctx.fillRect(z.x, z.y, z.w, z.h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 2;
      for (let i = -z.h; i < z.w + z.h; i += 16) {
        ctx.beginPath();
        ctx.moveTo(z.x + i, z.y);
        ctx.lineTo(z.x + i - z.h, z.y + z.h);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(z.x, z.y, z.w, z.h);
      ctx.setLineDash([]);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      z.label.split('
').forEach((line, idx) => {
        ctx.fillText(line, z.x + z.w / 2, z.y + z.h - 28 + idx * 14);
      });
    }

    if (room.id === 'press_hall') {
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(955, 90);
      ctx.lineTo(970, 90);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    for (const w of room.walls || []) {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = w.thickness || 6;
      ctx.lineCap = 'round';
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
      s.label.split('
').forEach((line, i) => {
        ctx.fillText(line, s.x + s.w / 2, s.y - 22 + i * 13);
      });

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('← Проход в мехмастерскую', 115, 476);
    }

    for (const eq of equipmentList) {
      const isHovered = hoveredItem && hoveredItem.id === eq.id;
      this.drawStand(ctx, eq, isHovered);
    }

    for (const npc of staffList) {
      const isHovered = hoveredItem && hoveredItem.id === npc.id;
      const bob = npc.moving ? Math.sin(this.t * 4.5) * 2.5 : 0;
      const ny = npc.y + bob;

      ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
      ctx.beginPath();
      ctx.ellipse(npc.x, npc.y + 15, 13, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = npc.color;
      ctx.beginPath();
      ctx.arc(npc.x, ny, isHovered ? 16 : 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = isHovered ? 3 : 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(npc.x - 4, ny - 4, 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = 'bold 10px sans-serif';
      const pad = 8;
      const tw = ctx.measureText(npc.name).width + pad * 2;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      this.roundRect(ctx, npc.x - tw / 2, ny - 35, tw, 17, 5, true, false);
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(npc.name, npc.x, ny - 23);
    }
  }

  drawStand(ctx, eq, isHovered) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
    this.roundRect(ctx, eq.x + 3, eq.y + 4, eq.w, eq.h, 8, true, false);

    ctx.fillStyle = eq.interactive ? eq.color : '#293548';
    ctx.globalAlpha = eq.interactive ? (isHovered ? 0.98 : 0.86) : 0.8;
    this.roundRect(ctx, eq.x, eq.y, eq.w, eq.h, 8, true, false);
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    this.roundRect(ctx, eq.x + 2, eq.y + 2, eq.w - 4, 10, 6, true, false);

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.28)';
    ctx.lineWidth = 1.6;

    if (eq.id.includes('press') || eq.id === 'txt_stand') {
      const colOffset = Math.min(18, eq.w * 0.16);
      ctx.beginPath();
      ctx.moveTo(eq.x + colOffset, eq.y + 12);
      ctx.lineTo(eq.x + colOffset, eq.y + eq.h - 12);
      ctx.moveTo(eq.x + eq.w - colOffset, eq.y + 12);
      ctx.lineTo(eq.x + eq.w - colOffset, eq.y + eq.h - 12);
      ctx.moveTo(eq.x + colOffset, eq.y + eq.h * 0.34);
      ctx.lineTo(eq.x + eq.w - colOffset, eq.y + eq.h * 0.34);
      ctx.stroke();
    } else if (eq.id === 'shear_device' || eq.id === 'vp_vs_stand') {
      ctx.beginPath();
      ctx.moveTo(eq.x + 12, eq.y + eq.h / 2);
      ctx.lineTo(eq.x + eq.w - 12, eq.y + eq.h / 2);
      ctx.stroke();
    } else if (eq.id.includes('core_boxes')) {
      for (let gx = eq.x + 30; gx < eq.x + eq.w - 18; gx += 34) {
        ctx.beginPath();
        ctx.moveTo(gx, eq.y + 10);
        ctx.lineTo(gx, eq.y + eq.h - 10);
        ctx.stroke();
      }
    } else if (eq.id.includes('rack')) {
      ctx.beginPath();
      ctx.moveTo(eq.x + 8, eq.y + eq.h / 2);
      ctx.lineTo(eq.x + eq.w - 8, eq.y + eq.h / 2);
      ctx.stroke();
    } else if (eq.id.includes('grinder') || eq.id.includes('saw')) {
      ctx.beginPath();
      ctx.arc(eq.x + eq.w - 18, eq.y + eq.h - 18, 8, 0, Math.PI * 2);
      ctx.stroke();
    } else if (eq.id === 'cryo_chamber') {
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('❄', eq.x + 8, eq.y + 18);
    } else if (eq.id.includes('drying_oven')) {
      ctx.fillStyle = '#ffedd5';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('t°', eq.x + 8, eq.y + 18);
    }

    if (isHovered) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 14;
    }
    ctx.strokeStyle = isHovered ? '#ffffff' : (eq.interactive ? '#f1f5f9' : '#475569');
    ctx.lineWidth = isHovered ? 3 : 1.5;
    this.roundRect(ctx, eq.x, eq.y, eq.w, eq.h, 8, false, true);
    ctx.shadowBlur = 0;

    if (eq.interactive) {
      const pulse = 0.85 + Math.sin(this.t * 2) * 0.15;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(eq.x + eq.w - 12, eq.y + 12, 8 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('▶', eq.x + eq.w - 11.5, eq.y + 15);
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = eq.interactive ? 'bold 12px sans-serif' : '11px sans-serif';
    ctx.textAlign = 'center';
    this.drawWrappedText(ctx, eq.name, eq.x + eq.w / 2, eq.y + eq.h / 2 + 3, eq.w - 14, 14);
    ctx.restore();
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