export class LabRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.t = 0;
    this.prevPos = new Map();
    this.walkPhase = new Map();

    // Free camera state (pan in world/screen px, zoom, plus camera angle lift & left rotation)
    this.cam = {
      panX: -24,
      panY: -12,
      zoom: 1.0,
      liftNear: 34,
      yawLeft: -0.14
    };
    this._dragging = false;
    this._dragStart = { x: 0, y: 0 };
    this._panStart = { x: 0, y: 0 };
    this._spaceDown = false;
    this._bindCameraControls();
  }

  _bindCameraControls() {
    if (!this.canvas || this._camBound) return;
    this._camBound = true;

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') this._spaceDown = true;
      if (e.key === 'r' || e.key === 'R' || e.key === 'к' || e.key === 'К') {
        this.resetCamera();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') this._spaceDown = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('mousedown', (e) => {
      // Right-click or Space+Left-click pans free camera without blocking normal stand/NPC clicks
      if (e.button === 2 || (e.button === 0 && this._spaceDown)) {
        this._dragging = true;
        this._dragStart = { x: e.clientX, y: e.clientY };
        this._panStart = { x: this.cam.panX, y: this.cam.panY };
        e.preventDefault();
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!this._dragging) return;
      this.cam.panX = this._panStart.x + (e.clientX - this._dragStart.x);
      this.cam.panY = this._panStart.y + (e.clientY - this._dragStart.y);
    });

    window.addEventListener('mouseup', () => {
      this._dragging = false;
    });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      this.cam.zoom = Math.max(0.65, Math.min(1.85, this.cam.zoom * factor));
    }, { passive: false });

    this.canvas.addEventListener('dblclick', () => {
      this.resetCamera();
    });
  }

  resetCamera() {
    this.cam.panX = -24;
    this.cam.panY = -12;
    this.cam.zoom = 1.0;
  }

  // Projects world coordinates (x, y, z) with raised near edge, leftward angle and free camera pan/zoom
  project(x, y, z = 0, width = 1040, height = 560) {
    const cx = width * 0.5;
    const cy = height * 0.51;
    const normY = Math.max(0, Math.min(1, (y - 30) / Math.max(1, height - 50)));

    // Lift near (bottom) edge upward and tilt slightly left
    const nearLift = Math.pow(normY, 1.25) * this.cam.liftNear;
    const dx = x - cx;
    const dy = y - cy;

    const cosA = Math.cos(this.cam.yawLeft);
    const sinA = Math.sin(this.cam.yawLeft);
    const rx = dx * cosA - dy * sinA;
    const ry = dx * sinA + dy * cosA;

    const sx = cx + rx - z * 0.18;
    const sy = cy + ry * 0.9 - nearLift - z * 0.74;

    return {
      x: cx + (sx - cx) * this.cam.zoom + this.cam.panX,
      y: cy + (sy - cy) * this.cam.zoom + this.cam.panY
    };
  }

  render(room, equipmentList, staffList, hoveredItem) {
    this.t += 0.04;
    const ctx = this.ctx;
    const { width, height } = this.canvas;

    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = '#252b34';
    ctx.fillRect(0, 0, width, height);

    const x0 = 32, x1 = width - 32;
    const y0 = 36, y1 = height - 22;

    const p00 = this.project(x0, y0, 0, width, height);
    const p10 = this.project(x1, y0, 0, width, height);
    const p11 = this.project(x1, y1, 0, width, height);
    const p01 = this.project(x0, y1, 0, width, height);

    const t00 = this.project(x0, y0, 22, width, height);
    const t10 = this.project(x1, y0, 22, width, height);

    // Back wall face
    ctx.fillStyle = '#525b66';
    ctx.beginPath();
    ctx.moveTo(p00.x, p00.y);
    ctx.lineTo(p10.x, p10.y);
    ctx.lineTo(t10.x, t10.y);
    ctx.lineTo(t00.x, t00.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(t00.x, t00.y);
    ctx.lineTo(t10.x, t10.y);
    ctx.stroke();

    // Floor polygon
    const floorGrad = ctx.createLinearGradient(0, p00.y, 0, p01.y);
    if (room.id === 'core_opening') {
      floorGrad.addColorStop(0, '#8e959f');
      floorGrad.addColorStop(1, '#b4bac2');
    } else {
      floorGrad.addColorStop(0, '#96938a');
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

    // Floor grid
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.1)';
    ctx.lineWidth = 1;
    for (let gx = x0 + 40; gx < x1; gx += 40) {
      const a = this.project(gx, y0, 0, width, height);
      const b = this.project(gx, y1, 0, width, height);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let gy = y0 + 40; gy < y1; gy += 40) {
      const a = this.project(x0, gy, 0, width, height);
      const b = this.project(x1, gy, 0, width, height);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    // Core opening trays & cylinders
    if (room.id === 'core_opening') {
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const tx = 150 + c * 195;
          const ty = 155 + r * 95;
          const a = this.project(tx, ty, 3, width, height);
          const b = this.project(tx + 148, ty, 3, width, height);
          const d = this.project(tx + 148, ty + 42, 3, width, height);
          const e = this.project(tx, ty + 42, 3, width, height);
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.lineTo(e.x, e.y); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.2; ctx.stroke();

          ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2;
          for (let k = 0; k < 3; k++) {
            const k1 = this.project(tx + 10, ty + 11 + k * 10, 5, width, height);
            const k2 = this.project(tx + 136, ty + 11 + k * 10, 5, width, height);
            ctx.beginPath(); ctx.moveTo(k1.x, k1.y); ctx.lineTo(k2.x, k2.y); ctx.stroke();
          }
        }
      }
    }

    // Floor drainage trough in sample_prep
    if (room.id === 'sample_prep') {
      const d1 = this.project(70, 268, 0, width, height);
      const d2 = this.project(780, 268, 0, width, height);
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
      ctx.fillStyle = 'rgba(51, 65, 85, 0.26)'; ctx.fill();
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.8; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      z.label.split('\n').forEach((line, idx) => ctx.fillText(line, (z1.x + z3.x) * 0.5, z3.y - 22 + idx * 13));
    }

    ctx.restore();

    // Room perimeter frame
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(p00.x, p00.y); ctx.lineTo(p10.x, p10.y); ctx.lineTo(p11.x, p11.y); ctx.lineTo(p01.x, p01.y);
    ctx.closePath(); ctx.stroke();

    // Internal 2.5D walls
    for (const w of room.walls || []) {
      const a0 = this.project(w.x1, w.y1, 0, width, height);
      const b0 = this.project(w.x2, w.y2, 0, width, height);
      const a1 = this.project(w.x1, w.y1, 18, width, height);
      const b1 = this.project(w.x2, w.y2, 18, width, height);

      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(a0.x, a0.y); ctx.lineTo(b0.x, b0.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(a1.x, a1.y);
      ctx.closePath(); ctx.fill();

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(b1.x, b1.y); ctx.stroke();
    }

    // Stairs
    if (room.stairs) {
      const s = room.stairs;
      const sp1 = this.project(s.x, s.y, 0, width, height);
      const sp2 = this.project(s.x + s.w, s.y, 0, width, height);
      const sp3 = this.project(s.x + s.w, s.y + s.h, 0, width, height);
      const sp4 = this.project(s.x, s.y + s.h, 0, width, height);
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.moveTo(sp1.x, sp1.y); ctx.lineTo(sp2.x, sp2.y); ctx.lineTo(sp3.x, sp3.y); ctx.lineTo(sp4.x, sp4.y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ctx.stroke();
      for (let i = 1; i < 6; i++) {
        const sy = s.y + (s.h / 6) * i;
        const a = this.project(s.x, sy, i * 2, width, height);
        const b = this.project(s.x + s.w, sy, i * 2, width, height);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      s.label.split('\n').forEach((line, idx) => ctx.fillText(line, (sp1.x + sp2.x) * 0.5, sp1.y - 14 + idx * 12));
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
      if (item.kind === 'eq') this.drawEquipment25D(ctx, item.data, isHovered, width, height);
      else this.drawAvatar25D(ctx, item.data, isHovered, width, height);
    }

    // Free camera hint badge in corner
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    this.roundRect(ctx, 14, height - 30, 290, 20, 5, true, false);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '10.5px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ПКМ / Space+ЛКМ — двигать · Колёсико — зум · R / 2xКлик — сброс', 22, height - 16);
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

  drawEquipment25D(ctx, eq, isHovered, width, height) {
    ctx.save();
    const pal = this.getPalette(eq);
    const zH = eq.id.includes('press') || eq.id === 'txt_stand' ? 18 : (eq.id.includes('table') || eq.id.includes('rack') ? 8 : 12);

    const p00 = this.project(eq.x, eq.y, 0, width, height);
    const p10 = this.project(eq.x + eq.w, eq.y, 0, width, height);
    const p11 = this.project(eq.x + eq.w, eq.y + eq.h, 0, width, height);
    const p01 = this.project(eq.x, eq.y + eq.h, 0, width, height);

    const t00 = this.project(eq.x, eq.y, zH, width, height);
    const t10 = this.project(eq.x + eq.w, eq.y, zH, width, height);
    const t11 = this.project(eq.x + eq.w, eq.y + eq.h, zH, width, height);
    const t01 = this.project(eq.x, eq.y + eq.h, zH, width, height);

    // Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath();
    ctx.moveTo(p00.x + 5, p00.y + 5); ctx.lineTo(p10.x + 6, p10.y + 5);
    ctx.lineTo(p11.x + 6, p11.y + 6); ctx.lineTo(p01.x + 5, p01.y + 6);
    ctx.closePath(); ctx.fill();

    // Front face
    ctx.fillStyle = pal.side;
    ctx.beginPath();
    ctx.moveTo(p01.x, p01.y); ctx.lineTo(p11.x, p11.y); ctx.lineTo(t11.x, t11.y); ctx.lineTo(t01.x, t01.y);
    ctx.closePath(); ctx.fill();

    // Top deck
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.moveTo(t00.x, t00.y); ctx.lineTo(t10.x, t10.y); ctx.lineTo(t11.x, t11.y); ctx.lineTo(t01.x, t01.y);
    ctx.closePath(); ctx.fill();

    if (isHovered) { ctx.shadowColor = pal.trim; ctx.shadowBlur = 12; }
    ctx.strokeStyle = isHovered ? '#ffffff' : (eq.interactive ? pal.accent : '#475569');
    ctx.lineWidth = isHovered ? 2.6 : 1.7;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Mechanical details on top
    const mid = this.project(eq.x + eq.w * 0.5, eq.y + eq.h * 0.5, zH + 1, width, height);
    if (eq.id.includes('press') || eq.id === 'txt_stand') {
      const cL = this.project(eq.x + 14, eq.y + eq.h * 0.5, zH + 2, width, height);
      const cR = this.project(eq.x + eq.w - 14, eq.y + eq.h * 0.5, zH + 2, width, height);
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cL.x, cL.y - 6); ctx.lineTo(cL.x, cL.y + 6); ctx.moveTo(cR.x, cR.y - 6); ctx.lineTo(cR.x, cR.y + 6); ctx.stroke();
      ctx.fillStyle = '#334155'; ctx.fillRect(mid.x - 5, mid.y - 6, 10, 12);
    } else if (eq.id === 'shear_device' || eq.id === 'deform_press') {
      ctx.fillStyle = pal.accent; ctx.fillRect(mid.x - 8, mid.y - 5, 16, 10);
    } else if (eq.id.includes('saw')) {
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(mid.x, mid.y, 9, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2; ctx.stroke();
    } else if (eq.id.includes('grinder')) {
      ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(mid.x - 8, mid.y, 6, 0, Math.PI * 2); ctx.arc(mid.x + 8, mid.y, 6, 0, Math.PI * 2); ctx.stroke();
    }

    if (eq.interactive) {
      const badge = this.project(eq.x + eq.w - 10, eq.y + 10, zH + 2, width, height);
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(badge.x, badge.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 8.5px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('\u25b6', badge.x + 0.5, badge.y + 2.8);
    }

    ctx.font = eq.interactive ? 'bold 11px sans-serif' : '10px sans-serif';
    const tw = ctx.measureText(eq.name).width + 12;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    this.roundRect(ctx, mid.x - tw * 0.5, mid.y - 7, tw, 15, 4, true, false);
    ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center';
    ctx.fillText(eq.name, mid.x, mid.y + 4);

    ctx.restore();
  }

  drawAvatar25D(ctx, npc, isHovered, width, height) {
    const av = npc.avatar || { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' };
    const phase = npc._phase || 0;
    const stride = Math.sin(phase);
    const bob = npc._walking ? Math.abs(Math.cos(phase)) * 1.8 : 0;

    const foot = this.project(npc.x, npc.y + 15, 0, width, height);
    const hip = this.project(npc.x, npc.y + 5, 4 + bob, width, height);
    const sh = this.project(npc.x, npc.y - 5, 11 + bob, width, height);
    const head = this.project(npc.x, npc.y - 14, 18 + bob, width, height);

    ctx.save();
    if (isHovered) { ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 12; }

    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.beginPath(); ctx.ellipse(foot.x + 3, foot.y + 2, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = av.pants; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hip.x - 3.5, hip.y); ctx.lineTo(foot.x - 3.5 - stride * 4.5, foot.y);
    ctx.moveTo(hip.x + 3.5, hip.y); ctx.lineTo(foot.x + 3.5 + stride * 4.5, foot.y);
    ctx.stroke();

    ctx.fillStyle = av.shirt;
    this.roundRect(ctx, sh.x - 9, sh.y - 2, 18, 11, 5, true, false);
    ctx.strokeStyle = isHovered ? '#ffffff' : 'rgba(255,255,255,0.8)';
    ctx.lineWidth = isHovered ? 2.2 : 1.3;
    this.roundRect(ctx, sh.x - 9, sh.y - 2, 18, 11, 5, false, true);

    ctx.strokeStyle = av.shirt; ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(sh.x - 9, sh.y + 1); ctx.lineTo(sh.x - 11 + stride * 3.5, sh.y + 8);
    ctx.moveTo(sh.x + 9, sh.y + 1); ctx.lineTo(sh.x + 11 - stride * 3.5, sh.y + 8);
    ctx.stroke();

    ctx.fillStyle = av.skin;
    ctx.beginPath(); ctx.arc(head.x, head.y, 6.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = av.hair;
    ctx.beginPath(); ctx.arc(head.x, head.y - 1.4, 6.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();

    if (av.skinId === 'festive') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(head.x - 6.5, head.y - 3); ctx.lineTo(head.x + 6.5, head.y - 3); ctx.lineTo(head.x, head.y - 14); ctx.closePath(); ctx.fill();
    }

    ctx.shadowBlur = 0;
    ctx.font = 'bold 10.5px sans-serif';
    const tw = ctx.measureText(npc.name).width + 12;
    const tagY = head.y - 17;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    this.roundRect(ctx, head.x - tw * 0.5, tagY - 7, tw, 15, 4, true, false);
    ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center';
    ctx.fillText(npc.name, head.x, tagY + 3.5);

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