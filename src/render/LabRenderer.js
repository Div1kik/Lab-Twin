export class LabRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.t = 0;
    this.prevPos = new Map();
    this.walkPhase = new Map();

    this.cam = {
      x: 0,
      y: 0,
      zoom: 1.0
    };
    this._dragging = false;
    this._dragStart = { x: 0, y: 0 };
    this._camStart = { x: 0, y: 0 };
    this._spaceDown = false;
    this._bindCamera();
  }

  _bindCamera() {
    if (!this.canvas || this._bound) return;
    this._bound = true;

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
      if (e.button === 2 || e.button === 1 || (e.button === 0 && this._spaceDown)) {
        this._dragging = true;
        this._dragStart = { x: e.clientX, y: e.clientY };
        this._camStart = { x: this.cam.x, y: this.cam.y };
        this.canvas.style.cursor = 'grabbing';
        e.preventDefault();
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!this._dragging) return;
      this.cam.x = this._camStart.x + (e.clientX - this._dragStart.x);
      this.cam.y = this._camStart.y + (e.clientY - this._dragStart.y);
    });

    window.addEventListener('mouseup', () => {
      if (this._dragging) {
        this._dragging = false;
        this.canvas.style.cursor = 'default';
      }
    });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.09 : 0.91;
      this.cam.zoom = Math.max(0.6, Math.min(2.2, this.cam.zoom * factor));
    }, { passive: false });

    this.canvas.addEventListener('dblclick', () => {
      this.resetCamera();
    });
  }

  resetCamera() {
    this.cam.x = 0;
    this.cam.y = 0;
    this.cam.zoom = 1.0;
  }

  render(room, equipmentList, staffList, hoveredItem) {
    this.t += 0.04;
    const ctx = this.ctx;
    const { width, height } = this.canvas;

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = '#252b34';
    ctx.fillRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.5;
    ctx.translate(cx + this.cam.x, cy + this.cam.y);
    ctx.scale(this.cam.zoom, this.cam.zoom);
    ctx.translate(-cx, -cy);

    const padX = 28;
    const padTop = 36;
    const padBottom = 20;
    const floorW = width - padX * 2;
    const floorH = height - padTop - padBottom;

    // Back wall with tile joints & baseboard
    ctx.fillStyle = '#4f5763';
    ctx.fillRect(padX, padTop - 18, floorW, 18);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    for (let tx = padX + 48; tx < padX + floorW; tx += 48) {
      ctx.beginPath(); ctx.moveTo(tx, padTop - 18); ctx.lineTo(tx, padTop); ctx.stroke();
    }
    ctx.fillStyle = '#334155';
    ctx.fillRect(padX, padTop - 4, floorW, 4);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(padX, padTop - 18); ctx.lineTo(padX + floorW, padTop - 18); ctx.stroke();

    // Lab floor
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

    // Subtle tile grid
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.085)';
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
          ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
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
      ctx.fillStyle = 'rgba(51, 65, 85, 0.22)';
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.lineWidth = 2;
      for (let i = -z.h; i < z.w + z.h; i += 16) {
        ctx.beginPath(); ctx.moveTo(z.x + i, z.y); ctx.lineTo(z.x + i - z.h, z.y + z.h); ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.8; ctx.setLineDash([6, 4]);
      ctx.strokeRect(z.x, z.y, z.w, z.h); ctx.setLineDash([]);
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      z.label.split('\n').forEach((line, idx) => ctx.fillText(line, z.x + z.w / 2, z.y + z.h - 24 + idx * 13));
    }

    // Perimeter border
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
      ctx.fillStyle = '#334155'; ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ctx.strokeRect(s.x, s.y, s.w, s.h);
      for (let i = 1; i < 6; i++) {
        const sy = s.y + (s.h / 6) * i;
        ctx.beginPath(); ctx.moveTo(s.x, sy); ctx.lineTo(s.x + s.w, sy); ctx.stroke();
      }
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      s.label.split('\n').forEach((line, idx) => ctx.fillText(line, s.x + s.w / 2, s.y - 16 + idx * 12));
    }

    // Smooth walk phase based on actual movement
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
      if (item.kind === 'eq') this.drawInstrumentByType(ctx, item.data, isHovered);
      else this.drawAvatar(ctx, item.data, isHovered);
    }

    ctx.restore();

    // Compact non-overlapping camera HUD in bottom-left corner
    const zoomPct = Math.round(this.cam.zoom * 100);
    const hudText = `Камера ${zoomPct}% · ПКМ / Wheel / R`;
    ctx.font = '10px sans-serif';
    const hudW = ctx.measureText(hudText).width + 14;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    this.roundRect(ctx, 12, height - 26, hudW, 18, 4, true, false);
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.fillText(hudText, 19, height - 14);
  }

  getInstrumentTheme(eq) {
    if (eq.id === 'italian_press' || eq.id === 'shear_device') {
      return { shell: '#f1f5f9', frame: '#0284c7', accent: '#38bdf8', dark: '#1e293b' };
    }
    if (eq.id === 'russian_press') {
      return { shell: '#86909c', frame: '#475569', accent: '#cbd5e1', dark: '#1e293b' };
    }
    if (eq.id === 'chinese_press' || eq.id === 'txt_stand' || eq.id === 'deform_press') {
      return { shell: '#dfd4c1', frame: '#15803d', accent: '#4ade80', dark: '#292524' };
    }
    if (eq.id.includes('saw')) {
      return { shell: '#cbd5e1', frame: '#334155', accent: '#ef4444', dark: '#0f172a' };
    }
    if (eq.id.includes('drill')) {
      return { shell: '#cbd5e1', frame: '#334155', accent: '#38bdf8', dark: '#0f172a' };
    }
    if (eq.id.includes('grinder')) {
      return { shell: '#dbeafe', frame: '#1d4ed8', accent: '#60a5fa', dark: '#0f172a' };
    }
    if (eq.id.includes('core_boxes')) {
      return { shell: '#bfdbfe', frame: '#1d4ed8', accent: '#93c5fd', dark: '#1e3a8a' };
    }
    if (eq.id === 'mixing_station') {
      return { shell: '#e2e8f0', frame: '#475569', accent: '#dc2626', dark: '#0f172a' };
    }
    return { shell: '#cbd5e1', frame: '#475569', accent: '#94a3b8', dark: '#1e293b' };
  }

  drawInstrumentByType(ctx, eq, isHovered) {
    ctx.save();
    const { x, y, w, h } = eq;
    const th = this.getInstrumentTheme(eq);

    // Floor contact shadow & bolted baseplate
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    this.roundRect(ctx, x + 3, y + 4, w + 2, h + 2, 6, true, false);

    ctx.fillStyle = '#334155';
    this.roundRect(ctx, x - 2, y + h - 7, w + 4, 8, 3, true, false);
    ctx.fillStyle = '#cbd5e1';
    for (const bx of [x + 4, x + w - 4]) {
      ctx.beginPath(); ctx.arc(bx, y + h - 3, 2, 0, Math.PI * 2); ctx.fill();
    }

    const bh = h - 4;
    const midX = x + w * 0.5;
    const midY = y + bh * 0.42;

    if (eq.id.includes('drill')) {
      // Drill press: compact base + vertical column + spindle head + round chuck table
      ctx.fillStyle = th.shell;
      this.roundRect(ctx, x + 4, y + 4, w - 8, bh - 4, 5, true, false);
      ctx.strokeStyle = th.frame;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x + 18, y + 8); ctx.lineTo(x + 18, y + bh - 8); ctx.stroke();
      ctx.fillStyle = th.frame;
      this.roundRect(ctx, x + 12, y + 8, w - 24, 9, 3, true, false);
      ctx.fillStyle = th.dark;
      ctx.fillRect(midX + 4, y + 17, 6, 7);
      ctx.fillStyle = '#64748b';
      ctx.beginPath(); ctx.ellipse(midX + 7, midY + 7, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = th.accent; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (eq.id === 'shear_device') {
      // Direct shear unit: wide carriage rails + movable shear box
      ctx.fillStyle = th.shell;
      this.roundRect(ctx, x, y, w, bh, 6, true, false);
      ctx.strokeStyle = th.frame; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 8, midY - 5); ctx.lineTo(x + w - 8, midY - 5);
      ctx.moveTo(x + 8, midY + 5); ctx.lineTo(x + w - 8, midY + 5);
      ctx.stroke();
      ctx.fillStyle = th.frame;
      this.roundRect(ctx, midX - 13, midY - 8, 20, 16, 3, true, false);
      ctx.fillStyle = th.accent;
      ctx.fillRect(midX + 8, midY - 4, 10, 8);
    } else if (eq.id === 'vp_vs_stand') {
      // Ultrasonic Vp/Vs bench: left/right transducers + rock cylinder + waveform
      ctx.fillStyle = th.shell;
      this.roundRect(ctx, x, y, w, bh, 6, true, false);
      ctx.fillStyle = th.frame;
      ctx.fillRect(x + 10, midY - 8, 10, 16);
      ctx.fillRect(x + w - 20, midY - 8, 10, 16);
      ctx.fillStyle = '#475569';
      this.roundRect(ctx, midX - 8, midY - 6, 16, 12, 2, true, false);
      ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x + 22, midY); ctx.lineTo(midX - 10, midY);
      ctx.moveTo(midX + 10, midY); ctx.lineTo(x + w - 22, midY);
      ctx.stroke();
    } else if (eq.id.includes('press') || eq.id === 'txt_stand' || eq.id === 'deform_press') {
      // Presses & TXT: frame, twin columns, crosshead, sample cylinder & sensor gauge
      ctx.fillStyle = th.shell;
      this.roundRect(ctx, x, y, w, bh, 6, true, false);
      const colL = x + Math.min(18, w * 0.16);
      const colR = x + w - Math.min(18, w * 0.16);
      ctx.strokeStyle = th.frame; ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(colL, y + 7); ctx.lineTo(colL, y + bh - 7);
      ctx.moveTo(colR, y + 7); ctx.lineTo(colR, y + bh - 7);
      ctx.stroke();
      ctx.fillStyle = th.frame;
      ctx.fillRect(colL - 3, y + 7, (colR - colL) + 6, 5);
      ctx.fillRect(colL - 3, y + bh - 12, (colR - colL) + 6, 4);
      ctx.fillStyle = '#475569';
      this.roundRect(ctx, midX - 6, midY - 7, 12, 14, 2, true, false);
      ctx.strokeStyle = th.accent; ctx.lineWidth = 1.2;
      ctx.strokeRect(midX - 6, midY - 7, 12, 14);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(colR - 7, y + 16, 3.8, 0, Math.PI * 2); ctx.fill();
    } else if (eq.id.includes('saw')) {
      ctx.fillStyle = th.shell;
      this.roundRect(ctx, x, y, w, bh, 6, true, false);
      ctx.fillStyle = '#334155'; ctx.fillRect(x + 10, midY + 5, w - 20, 4);
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(midX, midY + 3, 11, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(midX, midY + 3, 11, Math.PI, 0); ctx.stroke();
    } else if (eq.id.includes('grinder')) {
      ctx.fillStyle = th.shell;
      this.roundRect(ctx, x, y, w, bh, 6, true, false);
      ctx.strokeStyle = th.frame; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(x + w * 0.34, midY, 7.5, 0, Math.PI * 2);
      ctx.arc(x + w * 0.66, midY, 7.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (eq.id.includes('table') || eq.id.includes('rack')) {
      ctx.fillStyle = th.shell;
      this.roundRect(ctx, x, y, w, bh, 6, true, false);
      ctx.fillStyle = '#475569';
      for (let cx = x + 14; cx < x + w - 12; cx += 20) {
        ctx.beginPath(); ctx.arc(cx, midY - 3, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx, midY + 6, 4.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (eq.id.includes('core_boxes')) {
      ctx.fillStyle = th.shell;
      this.roundRect(ctx, x, y, w, bh, 6, true, false);
      ctx.fillStyle = th.frame;
      for (let cx = x + 14; cx < x + w - 16; cx += 26) {
        this.roundRect(ctx, cx, y + 7, 18, bh - 15, 2, true, false);
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(cx + 3, y + 11, 12, 3);
        ctx.fillStyle = th.frame;
      }
    } else if (eq.id === 'mixing_station') {
      ctx.fillStyle = th.shell;
      this.roundRect(ctx, x, y, w, bh, 6, true, false);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 12, y + 8, 18, 12);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(x + w - 24, y + 7, 13, 16);
      ctx.fillStyle = th.dark; ctx.beginPath(); ctx.arc(midX, midY + 3, 7, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = th.shell;
      this.roundRect(ctx, x, y, w, bh, 6, true, false);
      ctx.fillStyle = th.dark; ctx.fillRect(x + 8, y + 7, w - 16, Math.max(8, bh - 18));
      ctx.fillStyle = th.accent; ctx.fillRect(x + 11, y + 10, Math.max(6, w - 22), Math.max(4, bh - 24));
    }

    if (isHovered) {
      ctx.shadowColor = th.accent;
      ctx.shadowBlur = 13;
    }
    ctx.strokeStyle = isHovered ? '#ffffff' : (eq.interactive ? th.frame : '#475569');
    ctx.lineWidth = isHovered ? 2.5 : 1.8;
    this.roundRect(ctx, x, y, w, bh, 6, false, true);
    ctx.shadowBlur = 0;

    if (eq.interactive) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(x + w - 10, y + 10, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('\u25b6', x + w - 9.5, y + 12.6);
    }

    ctx.font = eq.interactive ? 'bold 10.5px sans-serif' : '9.5px sans-serif';
    const tw = ctx.measureText(eq.name).width + 10;
    const lx = midX;
    const ly = y + bh - 8;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    this.roundRect(ctx, lx - tw * 0.5, ly - 7.5, tw, 14, 4, true, false);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(eq.name, lx, ly + 3);

    ctx.restore();
  }

  drawAvatar(ctx, npc, isHovered) {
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

    ctx.strokeStyle = av.pants; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(npc.x - 3.5, hipY); ctx.lineTo(npc.x - 3.5 - stride * 4.5, footY);
    ctx.moveTo(npc.x + 3.5, hipY); ctx.lineTo(npc.x + 3.5 + stride * 4.5, footY);
    ctx.stroke();

    ctx.fillStyle = av.shirt;
    this.roundRect(ctx, npc.x - 9, shY - 2, 18, 11, 5, true, false);
    ctx.strokeStyle = isHovered ? '#ffffff' : 'rgba(255,255,255,0.8)';
    ctx.lineWidth = isHovered ? 2.2 : 1.3;
    this.roundRect(ctx, npc.x - 9, shY - 2, 18, 11, 5, false, true);

    ctx.strokeStyle = av.shirt; ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(npc.x - 9, shY + 1); ctx.lineTo(npc.x - 11 + stride * 3.5, shY + 8);
    ctx.moveTo(npc.x + 9, shY + 1); ctx.lineTo(npc.x + 11 - stride * 3.5, shY + 8);
    ctx.stroke();

    ctx.fillStyle = av.skin; ctx.beginPath(); ctx.arc(npc.x, headY, 6.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = av.hair; ctx.beginPath(); ctx.arc(npc.x, headY - 1.4, 6.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();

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