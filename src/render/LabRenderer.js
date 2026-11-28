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

    // Perspective floor gradient (subtle depth from top to bottom)
    const grad = ctx.createLinearGradient(0, 20, 0, height - 20);
    if (room.id === 'core_opening') {
      grad.addColorStop(0, '#182438');
      grad.addColorStop(1, '#22324d');
    } else {
      grad.addColorStop(0, '#101827');
      grad.addColorStop(1, '#182438');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle perspective grid lines converging slightly toward depth
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
    ctx.lineWidth = 1;
    const vanishX = width / 2;
    for (let x = 60; x < width - 40; x += 60) {
      const spread = (x - vanishX) * 0.05;
      ctx.beginPath();
      ctx.moveTo(x, 20);
      ctx.lineTo(x + spread, height - 20);
      ctx.stroke();
    }
    for (let y = 50; y < height - 20; y += 45) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(width - 20, y);
      ctx.stroke();
    }

    // Room floor & 2.5D wall lip
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, width - 40, height - 40);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, width - 32, height - 32);

    // Restricted / workshop zone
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

    // Hydraulic line TXT <-> Oil station
    if (room.id === 'press_hall') {
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(955, 90);
      ctx.lineTo(970, 90);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Internal 2.5D walls (shadow + body + top highlight)
    for (const w of room.walls || []) {
      const thick = w.thickness || 7;
      ctx.save();
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.55)';
      ctx.lineWidth = thick + 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w.x1 + 3, w.y1 + 5);
      ctx.lineTo(w.x2 + 3, w.y2 + 5);
      ctx.stroke();

      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = thick;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Stairs with step depth
    if (room.stairs) {
      const s = room.stairs;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
      ctx.fillRect(s.x + 4, s.y + 5, s.w, s.h);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x, s.y, s.w, s.h);
      for (let i = 1; i < 6; i++) {
        const sy = s.y + (s.h / 6) * i;
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(s.x + 2, sy - 6, s.w - 4, 5);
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

    // Sort drawables by Y for natural front-to-back overlap
    const drawables = [];
    for (const eq of equipmentList) {
      drawables.push({ kind: 'eq', ySort: eq.y + eq.h, data: eq });
    }
    for (const npc of staffList) {
      drawables.push({ kind: 'npc', ySort: npc.y + 12, data: npc });
    }
    drawables.sort((a, b) => a.ySort - b.ySort);

    for (const item of drawables) {
      const isHovered = hoveredItem && hoveredItem.id === item.data.id;
      if (item.kind === 'eq') {
        this.drawStand(ctx, item.data, isHovered);
      } else {
        this.drawHumanAvatar(ctx, item.data, isHovered);
      }
    }
  }

  drawStand(ctx, eq, isHovered) {
    ctx.save();

    // Depth shadow offset down-right
    ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
    this.roundRect(ctx, eq.x + 4, eq.y + 6, eq.w, eq.h, 8, true, false);

    // Lower volume lip
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    this.roundRect(ctx, eq.x, eq.y + 4, eq.w, eq.h - 4, 8, true, false);

    // Main stand body
    ctx.fillStyle = eq.interactive ? eq.color : '#293548';
    ctx.globalAlpha = eq.interactive ? (isHovered ? 0.98 : 0.88) : 0.82;
    this.roundRect(ctx, eq.x, eq.y, eq.w, eq.h - 3, 8, true, false);
    ctx.globalAlpha = 1;

    // Top highlight strip
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    this.roundRect(ctx, eq.x + 2, eq.y + 2, eq.w - 4, 9, 6, true, false);

    // Mechanical details
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.3)';
    ctx.lineWidth = 1.6;

    if (eq.id.includes('press') || eq.id === 'txt_stand') {
      const colOffset = Math.min(18, eq.w * 0.16);
      ctx.beginPath();
      ctx.moveTo(eq.x + colOffset, eq.y + 12);
      ctx.lineTo(eq.x + colOffset, eq.y + eq.h - 14);
      ctx.moveTo(eq.x + eq.w - colOffset, eq.y + 12);
      ctx.lineTo(eq.x + eq.w - colOffset, eq.y + eq.h - 14);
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
        ctx.lineTo(gx, eq.y + eq.h - 12);
        ctx.stroke();
      }
    } else if (eq.id.includes('rack')) {
      ctx.beginPath();
      ctx.moveTo(eq.x + 8, eq.y + eq.h / 2);
      ctx.lineTo(eq.x + eq.w - 8, eq.y + eq.h / 2);
      ctx.stroke();
    } else if (eq.id.includes('grinder') || eq.id.includes('saw')) {
      ctx.beginPath();
      ctx.arc(eq.x + eq.w - 18, eq.y + eq.h - 19, 8, 0, Math.PI * 2);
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
    this.roundRect(ctx, eq.x, eq.y, eq.w, eq.h - 3, 8, false, true);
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
    this.drawWrappedText(ctx, eq.name, eq.x + eq.w / 2, eq.y + eq.h / 2 + 2, eq.w - 14, 14);
    ctx.restore();
  }

  drawHumanAvatar(ctx, npc, isHovered) {
    const av = npc.avatar || { hair: '#334155', shirt: npc.color || '#38bdf8', skin: '#f1c29b', pants: '#1e293b' };
    const stride = npc.moving ? Math.sin(this.t * 6) : 0;
    const bob = npc.moving ? Math.abs(Math.cos(this.t * 6)) * -2.2 : 0;
    const x = npc.x;
    const y = npc.y + bob;

    ctx.save();
    if (isHovered) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 12;
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x, npc.y + 16, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs / stride
    ctx.strokeStyle = av.pants;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 3, y + 6);
    ctx.lineTo(x - 3 - stride * 4, y + 15);
    ctx.moveTo(x + 3, y + 6);
    ctx.lineTo(x + 3 + stride * 4, y + 15);
    ctx.stroke();

    // Torso / shoulders
    ctx.fillStyle = av.shirt;
    this.roundRect(ctx, x - 9, y - 3, 18, 11, 5, true, false);
    ctx.strokeStyle = isHovered ? '#ffffff' : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = isHovered ? 2.2 : 1.2;
    this.roundRect(ctx, x - 9, y - 3, 18, 11, 5, false, true);

    // Arms swing
    ctx.strokeStyle = av.shirt;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 1);
    ctx.lineTo(x - 11 + stride * 3.5, y + 7);
    ctx.moveTo(x + 9, y - 1);
    ctx.lineTo(x + 11 - stride * 3.5, y + 7);
    ctx.stroke();

    // Head
    ctx.fillStyle = av.skin;
    ctx.beginPath();
    ctx.arc(x, y - 10, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Hair cap
    ctx.fillStyle = av.hair;
    ctx.beginPath();
    ctx.arc(x, y - 11.5, 6.7, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();

    // Name tag above head
    ctx.shadowBlur = 0;
    ctx.font = 'bold 10px sans-serif';
    const pad = 7;
    const tw = ctx.measureText(npc.name).width + pad * 2;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    this.roundRect(ctx, x - tw / 2, y - 36, tw, 16, 5, true, false);
    ctx.strokeStyle = isHovered ? '#38bdf8' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    this.roundRect(ctx, x - tw / 2, y - 36, tw, 16, 5, false, true);

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(npc.name, x, y - 25);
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