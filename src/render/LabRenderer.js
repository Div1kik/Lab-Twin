export class LabRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.t = 0;
    this.prevPos = new Map();
    this.walkPhase = new Map();

    this.cam = {
      panX: 0,
      panY: -10,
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
    this.cam.panX = 0;
    this.cam.panY = -10;
    this.cam.zoom = 1.0;
  }

  project(x, y, z = 0, width = 1040, height = 560) {
    const cx = width * 0.5;
    const cy = height * 0.51;
    const normY = Math.max(0, Math.min(1, (y - 30) / Math.max(1, height - 50)));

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

  // Compact realistic instrument footprint relative to room & avatars
  getCompactRect(eq) {
    const cx = eq.x + eq.w * 0.5;
    const cy = eq.y + eq.h * 0.5;

    let scaleW = 0.62;
    let scaleH = 0.58;

    if (eq.id.includes('press') || eq.id === 'txt_stand') {
      scaleW = 0.52;
      scaleH = 0.64;
    } else if (eq.id === 'shear_device' || eq.id === 'deform_press') {
      scaleW = 0.62;
      scaleH = 0.52;
    } else if (eq.id.includes('table') || eq.id.includes('rack')) {
      scaleW = 0.68;
      scaleH = 0.48;
    } else if (eq.id.includes('core_boxes')) {
      scaleW = 0.72;
      scaleH = 0.46;
    } else if (eq.id.includes('saw') || eq.id.includes('grinder')) {
      scaleW = 0.56;
      scaleH = 0.56;
    }

    const w = Math.max(46, eq.w * scaleW);
    const h = Math.max(30, eq.h * scaleH);
    return {
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w,
      h
    };
  }

  render(room, equipmentList, staffList, hoveredItem) {
    this.t += 0.04;
    const ctx = this.ctx;
    const { width, height } = this.canvas;

    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = '#252b34';
    ctx.fillRect(0, 0, width, height);

    // Narrower displayed room width centered on canvas
    const roomW = Math.min(820, width - 220);
    const x0 = Math.round((width - roomW) * 0.5);
    const x1 = x0 + roomW;
    const y0 = 38;
    const y1 = height - 24;

    const p00 = this.project(x0, y0, 0, width, height);
    const p10 = this.project(x1, y0, 0, width, height);
    const p11 = this.project(x1, y1, 0, width, height);
    const p01 = this.project(x0, y1, 0, width, height);

    const t00 = this.project(x0, y0, 24, width, height);
    const t10 = this.project(x1, y0, 24, width, height);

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

    if (room.id === 'core_opening') {
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const tx = x0 + 65 + c * 150;
          const ty = 155 + r * 95;
          const a = this.project(tx, ty, 3, width, height);
          const b = this.project(tx + 115, ty, 3, width, height);
          const d = this.project(tx + 115, ty + 36, 3, width, height);
          const e = this.project(tx, ty + 36, 3, width, height);
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.lineTo(e.x, e.y); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.2; ctx.stroke();

          ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.8;
          for (let k = 0; k < 3; k++) {
            const k1 = this.project(tx + 8, ty + 9 + k * 9, 5, width, height);
            const k2 = this.project(tx + 106, ty + 9 + k * 9, 5, width, height);
            ctx.beginPath(); ctx.moveTo(k1.x, k1.y); ctx.lineTo(k2.x, k2.y); ctx.stroke();
          }
        }
      }
    }

    if (room.id === 'sample_prep') {
      const d1 = this.project(x0 + 30, 268, 0, width, height);
      const d2 = this.project(x1 - 30, 268, 0, width, height);
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(d1.x, d1.y); ctx.lineTo(d2.x, d2.y); ctx.stroke();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.1; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(d1.x, d1.y); ctx.lineTo(d2.x, d2.y); ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(p00.x, p00.y); ctx.lineTo(p10.x, p10.y); ctx.lineTo(p11.x, p11.y); ctx.lineTo(p01.x, p01.y);
    ctx.closePath(); ctx.stroke();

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
    const rect = this.getCompactRect(eq);
    const pal = this.getPalette(eq);
    const zH = eq.id.includes('press') || eq.id === 'txt_stand' ? 16 : (eq.id.includes('table') || eq.id.includes('rack') ? 7 : 10);

    const p00 = this.project(rect.x, rect.y, 0, width, height);
    const p10 = this.project(rect.x + rect.w, rect.y, 0, width, height);
    const p11 = this.project(rect.x + rect.w, rect.y + rect.h, 0, width, height);
    const p01 = this.project(rect.x, rect.y + rect.h, 0, width, height);

    const t00 = this.project(rect.x, rect.y, zH, width, height);
    const t10 = this.project(rect.x + rect.w, rect.y, zH, width, height);
    const t11 = this.project(rect.x + rect.w, rect.y + rect.h, zH, width, height);
    const t01 = this.project(rect.x, rect.y + rect.h, zH, width, height);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.moveTo(p00.x + 4, p00.y + 4); ctx.lineTo(p10.x + 5, p10.y + 4);
    ctx.lineTo(p11.x + 5, p11.y + 5); ctx.lineTo(p01.x + 4, p01.y + 5);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = pal.side;
    ctx.beginPath();
    ctx.moveTo(p01.x, p01.y); ctx.lineTo(p11.x, p11.y); ctx.lineTo(t11.x, t11.y); ctx.lineTo(t01.x, t01.y);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.moveTo(t00.x, t00.y); ctx.lineTo(t10.x, t10.y); ctx.lineTo(t11.x, t11.y); ctx.lineTo(t01.x, t01.y);
    ctx.closePath(); ctx.fill();

    if (isHovered) { ctx.shadowColor = pal.trim; ctx.shadowBlur = 12; }
    ctx.strokeStyle = isHovered ? '#ffffff' : (eq.interactive ? pal.accent : '#475569');
    ctx.lineWidth = isHovered ? 2.4 : 1.6;
    ctx.stroke();
    ctx.shadowBlur = 0;

    const mid = this.project(rect.x + rect.w * 0.5, rect.y + rect.h * 0.5, zH + 1, width, height);
    if (eq.id.includes('press') || eq.id === 'txt_stand') {
      const cL = this.project(rect.x + 10, rect.y + rect.h * 0.5, zH + 2, width, height);
      const cR = this.project(rect.x + rect.w - 10, rect.y + rect.h * 0.5, zH + 2, width, height);
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(cL.x, cL.y - 5); ctx.lineTo(cL.x, cL.y + 5); ctx.moveTo(cR.x, cR.y - 5); ctx.lineTo(cR.x, cR.y + 5); ctx.stroke();
      ctx.fillStyle = '#334155'; ctx.fillRect(mid.x - 4, mid.y - 5, 8, 10);
    } else if (eq.id === 'shear_device' || eq.id === 'deform_press') {
      ctx.fillStyle = pal.accent; ctx.fillRect(mid.x - 7, mid.y - 4, 14, 8);
    } else if (eq.id.includes('saw')) {
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(mid.x, mid.y, 8, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.8; ctx.stroke();
    } else if (eq.id.includes('grinder')) {
      ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(mid.x - 6, mid.y, 5, 0, Math.PI * 2); ctx.arc(mid.x + 6, mid.y, 5, 0, Math.PI * 2); ctx.stroke();
    }

    if (eq.interactive) {
      const badge = this.project(rect.x + rect.w - 8, rect.y + 8, zH + 2, width, height);
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(badge.x, badge.y, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('\u25b6', badge.x + 0.5, badge.y + 2.6);
    }

    ctx.font = eq.interactive ? 'bold 10.5px sans-serif' : '9.5px sans-serif';
    const tw = ctx.measureText(eq.name).width + 10;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    this.roundRect(ctx, mid.x - tw * 0.5, mid.y - 7, tw, 14, 4, true, false);
    ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center';
    ctx.fillText(eq.name, mid.x, mid.y + 3.5);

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