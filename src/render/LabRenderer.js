export class LabRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.t = 0;
  }

  // Elevated angled 2.5D projection so stands, core trays and tall avatars read clearly
  project(x, y, z = 0, width = 1040, height = 560) {
    const cx = width * 0.5;
    const cy = height * 0.53;
    const dx = x - cx;
    const dy = y - cy;
    const depthScale = 0.85 + ((y - 20) / Math.max(1, height - 40)) * 0.22;
    const px = cx + dx * depthScale - z * 0.26;
    const py = cy + dy * 0.82 - z * 0.88;
    return { x: px, y: py, scale: depthScale };
  }

  render(room, equipmentList, staffList, hoveredItem) {
    this.t += 0.06;
    const ctx = this.ctx;
    const { width, height } = this.canvas;

    ctx.clearRect(0, 0, width, height);

    // Tiled gray lab wall backdrop around floor
    ctx.fillStyle = '#4b525c';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let tx = 0; tx < width; tx += 48) {
      ctx.beginPath(); ctx.moveTo(tx, 0); ctx.lineTo(tx, height); ctx.stroke();
    }
    for (let ty = 0; ty < height; ty += 48) {
      ctx.beginPath(); ctx.moveTo(0, ty); ctx.lineTo(width, ty); ctx.stroke();
    }

    // Angled room floor
    const tl = this.project(28, 34, 0, width, height);
    const tr = this.project(width - 28, 34, 0, width, height);
    const br = this.project(width - 28, height - 20, 0, width, height);
    const bl = this.project(28, height - 20, 0, width, height);

    const floorGrad = ctx.createLinearGradient(0, tl.y, 0, br.y);
    if (room.id === 'core_opening') {
      floorGrad.addColorStop(0, '#8e959f');
      floorGrad.addColorStop(1, '#b2b8c0');
    } else {
      floorGrad.addColorStop(0, '#96938a');
      floorGrad.addColorStop(1, '#bcb8ae');
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y); ctx.lineTo(tr.x, tr.y); ctx.lineTo(br.x, br.y); ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fillStyle = floorGrad;
    ctx.fill();
    ctx.clip();

    // Perspective floor grid
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.11)';
    ctx.lineWidth = 1;
    for (let gx = 60; gx < width - 40; gx += 60) {
      const p1 = this.project(gx, 34, 0, width, height);
      const p2 = this.project(gx, height - 20, 0, width, height);
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    }
    for (let gy = 64; gy < height - 20; gy += 48) {
      const p1 = this.project(28, gy, 0, width, height);
      const p2 = this.project(width - 28, gy, 0, width, height);
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    }

    // Open core trays with marking sheets in core_opening room
    if (room.id === 'core_opening') {
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const tx = 140 + col * 195;
          const ty = 155 + row * 95;
          const a = this.project(tx, ty, 4, width, height);
          const b = this.project(tx + 150, ty, 4, width, height);
          const c = this.project(tx + 150, ty + 46, 4, width, height);
          const d = this.project(tx, ty + 46, 4, width, height);
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.2; ctx.stroke();
          // Core log sheet on tray
          const s1 = this.project(tx + 24, ty + 8, 6, width, height);
          const s2 = this.project(tx + 72, ty + 28, 6, width, height);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.fillRect(s1.x, s1.y, Math.max(18, s2.x - s1.x), Math.max(10, s2.y - s1.y));
        }
      }
    }

    // Floor drainage trough in sample_prep
    if (room.id === 'sample_prep') {
      const d1 = this.project(70, 272, 0, width, height);
      const d2 = this.project(770, 272, 0, width, height);
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(d1.x, d1.y); ctx.lineTo(d2.x, d2.y); ctx.stroke();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(d1.x, d1.y); ctx.lineTo(d2.x, d2.y); ctx.stroke(); ctx.setLineDash([]);
    }

    // Restricted workshop area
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
      ctx.fillStyle = '#1e293b'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
      z.label.split('\n').forEach((line, idx) => ctx.fillText(line, (z1.x + z3.x) * 0.5, z3.y - 22 + idx * 13));
    }

    if (room.id === 'press_hall') {
      const h1 = this.project(955, 92, 6, width, height);
      const h2 = this.project(974, 92, 6, width, height);
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(h1.x, h1.y); ctx.lineTo(h2.x, h2.y); ctx.stroke();
    }

    ctx.restore();

    // Back & side wall height
    const wt1 = this.project(28, 34, 24, width, height);
    const wt2 = this.project(width - 28, 34, 24, width, height);
    ctx.fillStyle = '#64748b';
    ctx.beginPath(); ctx.moveTo(tl.x, tl.y); ctx.lineTo(tr.x, tr.y); ctx.lineTo(wt2.x, wt2.y); ctx.lineTo(wt1.x, wt1.y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(wt1.x, wt1.y); ctx.lineTo(wt2.x, wt2.y); ctx.stroke();

    // Internal 3D walls
    for (const w of room.walls || []) {
      const p1 = this.project(w.x1, w.y1, 0, width, height);
      const p2 = this.project(w.x2, w.y2, 0, width, height);
      const t1 = this.project(w.x1, w.y1, 20, width, height);
      const t2 = this.project(w.x2, w.y2, 20, width, height);
      ctx.fillStyle = '#475569';
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(t2.x, t2.y); ctx.lineTo(t1.x, t1.y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(t1.x, t1.y); ctx.lineTo(t2.x, t2.y); ctx.stroke();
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
        const a = this.project(s.x, sy, i * 2, width, height);
        const b = this.project(s.x + s.w, sy, i * 2, width, height);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
      s.label.split('\n').forEach((line, idx) => ctx.fillText(line, (sp1.x + sp2.x) * 0.5, sp1.y - 14 + idx * 12));
    }

    const drawables = [];
    for (const eq of equipmentList) drawables.push({ kind: 'eq', ySort: eq.y + eq.h, data: eq });
    for (const npc of staffList) drawables.push({ kind: 'npc', ySort: npc.y + 14, data: npc });
    drawables.sort((a, b) => a.ySort - b.ySort);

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

    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.beginPath();
    ctx.moveTo(p00.x + 5, p00.y + 5); ctx.lineTo(p10.x + 7, p10.y + 5);
    ctx.lineTo(p11.x + 7, p11.y + 7); ctx.lineTo(p01.x + 5, p01.y + 7);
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
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'; ctx.lineWidth = 1.2; ctx.stroke();

    return { p00, p10, p11, p01, t00, t10, t11, t01 };
  }

  drawEquipment3D(ctx, eq, isHovered, width, height) {
    ctx.save();
    const pal = this.getPalette(eq);
    const zH = eq.id.includes('press') || eq.id === 'txt_stand' ? 30 : (eq.id.includes('table') || eq.id.includes('rack') ? 12 : 18);

    if (isHovered) { ctx.shadowColor = pal.trim; ctx.shadowBlur = 14; }
    const box = this.drawBox3D(ctx, eq.x, eq.y, eq.w, eq.h, zH, pal, width, height);
    ctx.shadowBlur = 0;

    if (eq.id.includes('press') || eq.id === 'txt_stand') {
      const cL1 = this.project(eq.x + 14, eq.y + eq.h * 0.5, 4, width, height);
      const cL2 = this.project(eq.x + 14, eq.y + eq.h * 0.5, zH - 2, width, height);
      const cR1 = this.project(eq.x + eq.w - 14, eq.y + eq.h * 0.5, 4, width, height);
      const cR2 = this.project(eq.x + eq.w - 14, eq.y + eq.h * 0.5, zH - 2, width, height);
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(cL1.x, cL1.y); ctx.lineTo(cL2.x, cL2.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cR1.x, cR1.y); ctx.lineTo(cR2.x, cR2.y); ctx.stroke();
      const sBot = this.project(eq.x + eq.w * 0.5, eq.y + eq.h * 0.5, 8, width, height);
      const sTop = this.project(eq.x + eq.w * 0.5, eq.y + eq.h * 0.5, 18, width, height);
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(sBot.x, sBot.y); ctx.lineTo(sTop.x, sTop.y); ctx.stroke();
    } else if (eq.id === 'shear_device') {
      const sh1 = this.project(eq.x + 16, eq.y + eq.h * 0.5, zH + 2, width, height);
      const sh2 = this.project(eq.x + eq.w - 16, eq.y + eq.h * 0.5, zH + 2, width, height);
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(sh1.x, sh1.y); ctx.lineTo(sh2.x, sh2.y); ctx.stroke();
    } else if (eq.id.includes('saw')) {
      const disc = this.project(eq.x + eq.w * 0.5, eq.y + eq.h * 0.5, zH + 4, width, height);
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(disc.x, disc.y, 11, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2; ctx.stroke();
    } else if (eq.id.includes('grinder')) {
      const d1 = this.project(eq.x + eq.w * 0.35, eq.y + eq.h * 0.5, zH + 3, width, height);
      const d2 = this.project(eq.x + eq.w * 0.65, eq.y + eq.h * 0.5, zH + 3, width, height);
      ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(d1.x, d1.y, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(d2.x, d2.y, 7, 0, Math.PI * 2); ctx.stroke();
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
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(badge.x, badge.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 8.5px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('\u25b6', badge.x + 0.5, badge.y + 2.8);
    }

    const labelPt = this.project(eq.x + eq.w * 0.5, eq.y + eq.h * 0.5, zH + 11, width, height);
    ctx.font = eq.interactive ? 'bold 11px sans-serif' : '10px sans-serif';
    const tw = ctx.measureText(eq.name).width + 12;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    this.roundRect(ctx, labelPt.x - tw * 0.5, labelPt.y - 8, tw, 15, 4, true, false);
    ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center';
    ctx.fillText(eq.name, labelPt.x, labelPt.y + 3);
    ctx.restore();
  }

  // Larger, readable human avatar ready for profile & seasonal skin customization
  drawAvatar3D(ctx, npc, isHovered, width, height) {
    const av = npc.avatar || { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' };
    const s = 1.42;
    const stride = npc.moving ? Math.sin(this.t * 6) : 0;
    const bob = npc.moving ? Math.abs(Math.cos(this.t * 6)) * 3 : 0;
    const base = this.project(npc.x, npc.y, 0, width, height);
    const bodyPt = this.project(npc.x, npc.y, 12 * s + bob, width, height);
    const headPt = this.project(npc.x, npc.y, 29 * s + bob, width, height);
    const tagPt = this.project(npc.x, npc.y, 49 * s + bob, width, height);

    ctx.save();
    if (isHovered) { ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 14; }

    // Ground shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.beginPath(); ctx.ellipse(base.x + 4, base.y + 4, 18 * s * 0.7, 7 * s * 0.7, 0, 0, Math.PI * 2); ctx.fill();

    // Legs
    ctx.strokeStyle = av.pants; ctx.lineWidth = 5 * s * 0.75; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bodyPt.x - 4 * s * 0.75, bodyPt.y + 5 * s * 0.75); ctx.lineTo(base.x - 4 * s * 0.75 - stride * 5, base.y);
    ctx.moveTo(bodyPt.x + 4 * s * 0.75, bodyPt.y + 5 * s * 0.75); ctx.lineTo(base.x + 4 * s * 0.75 + stride * 5, base.y);
    ctx.stroke();

    // Torso & shoulders
    const twBody = 24 * s * 0.75;
    const thBody = 14 * s * 0.75;
    ctx.fillStyle = av.shirt;
    this.roundRect(ctx, bodyPt.x - twBody * 0.5, bodyPt.y - thBody * 0.5, twBody, thBody, 6, true, false);
    ctx.strokeStyle = isHovered ? '#ffffff' : 'rgba(255,255,255,0.82)';
    ctx.lineWidth = isHovered ? 2.4 : 1.4;
    this.roundRect(ctx, bodyPt.x - twBody * 0.5, bodyPt.y - thBody * 0.5, twBody, thBody, 6, false, true);

    // Arms with swing
    ctx.strokeStyle = av.shirt; ctx.lineWidth = 4 * s * 0.75;
    ctx.beginPath();
    ctx.moveTo(bodyPt.x - twBody * 0.5, bodyPt.y - 2); ctx.lineTo(bodyPt.x - twBody * 0.5 - 3 - stride * 4, bodyPt.y + 8);
    ctx.moveTo(bodyPt.x + twBody * 0.5, bodyPt.y - 2); ctx.lineTo(bodyPt.x + twBody * 0.5 + 3 + stride * 4, bodyPt.y + 8);
    ctx.stroke();

    // Head & hair
    const hr = 8.5 * s * 0.75;
    ctx.fillStyle = av.skin;
    ctx.beginPath(); ctx.arc(headPt.x, headPt.y, hr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)'; ctx.lineWidth = 1; ctx.stroke();

    ctx.fillStyle = av.hair;
    ctx.beginPath(); ctx.arc(headPt.x, headPt.y - 1.5, hr * 1.04, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();

    // Optional seasonal/profile skin accent hook
    if (av.skinId === 'festive') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(headPt.x - hr, headPt.y - 3); ctx.lineTo(headPt.x + hr, headPt.y - 3); ctx.lineTo(headPt.x, headPt.y - hr - 8); ctx.closePath(); ctx.fill();
    }

    // Name plate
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