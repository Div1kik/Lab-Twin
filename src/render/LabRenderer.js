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
    this._touchMode = null;
    this._touchStart = { x: 0, y: 0, dist: 0 };
    this._touchCamStart = { x: 0, y: 0, zoom: 1.0 };
    this._touchButtons = [];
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
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      this.cam.zoom = Math.max(0.65, Math.min(2.0, this.cam.zoom * factor));
    }, { passive: false });

    this.canvas.addEventListener('dblclick', () => {
      this.resetCamera();
    });

    this.canvas.style.touchAction = 'none';

    this.canvas.addEventListener('touchstart', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / Math.max(1, rect.width);
      const scaleY = this.canvas.height / Math.max(1, rect.height);

      if (e.touches.length === 1) {
        const t0 = e.touches[0];
        const cx = (t0.clientX - rect.left) * scaleX;
        const cy = (t0.clientY - rect.top) * scaleY;

        for (const btn of this._touchButtons) {
          if (cx >= btn.x && cx <= btn.x + btn.w && cy >= btn.y && cy <= btn.y + btn.h) {
            btn.action();
            e.preventDefault();
            return;
          }
        }

        this._touchMode = 'pan';
        this._touchStart = { x: t0.clientX, y: t0.clientY, dist: 0 };
        this._touchCamStart = { ...this.cam };
      } else if (e.touches.length >= 2) {
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        this._touchMode = 'pinch';
        this._touchStart = { x: 0, y: 0, dist };
        this._touchCamStart = { ...this.cam };
        e.preventDefault();
      }
    }, { passive: false });

    this.canvas.addEventListener('touchmove', (e) => {
      if (!this._touchMode) return;
      if (this._touchMode === 'pan' && e.touches.length === 1) {
        const t0 = e.touches[0];
        const dx = t0.clientX - this._touchStart.x;
        const dy = t0.clientY - this._touchStart.y;
        if (Math.hypot(dx, dy) > 6) {
          this.cam.x = this._touchCamStart.x + dx;
          this.cam.y = this._touchCamStart.y + dy;
          e.preventDefault();
        }
      } else if (this._touchMode === 'pinch' && e.touches.length >= 2) {
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const dist = Math.max(10, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));
        const ratio = dist / Math.max(10, this._touchStart.dist);
        this.cam.zoom = Math.max(0.65, Math.min(2.0, this._touchCamStart.zoom * ratio));
        e.preventDefault();
      }
    }, { passive: false });

    const endTouch = (e) => {
      if (e.touches.length === 0) this._touchMode = null;
    };

    this.canvas.addEventListener('touchend', endTouch);
    this.canvas.addEventListener('touchcancel', endTouch);
  }

  resetCamera() {
    this.cam.x = 0;
    this.cam.y = 0;
    this.cam.zoom = 1.0;
  }

  _shouldSkip(eq) {
    if (!eq) return true;
    if (eq.id === 'shear_pc' || (eq.name && eq.name.toLowerCase().includes('пк сдвига'))) return true;
    if (eq.id === 'tooling_rack' || (eq.name && eq.name.toLowerCase().includes('стеллаж оснастки'))) return true;
    return false;
  }

  // Apply user layout adjustments: larger shear unit by wall, ~30% smaller Vp/Vs bench, shift right side left to wall
  _applyLayoutAdjustments(equipmentList) {
    const rightIds = new Set([
      'txt_stand',
      'txt_oil',
      'photo_zone',
      'rack_right',
      'russian_press',
      'chinese_press',
      'chinese_pc'
    ]);

    for (const eq of equipmentList) {
      if (this._shouldSkip(eq)) continue;

      if (eq.id === 'shear_device') {
        eq.x = 224;
        eq.y = 256;
        eq.w = 72;
        eq.h = 112;
      } else if (eq.id === 'vp_vs_stand') {
        eq.w = Math.round((eq.w || 88) * 0.7);
        eq.h = Math.round((eq.h || 54) * 0.7);
      } else if (rightIds.has(eq.id) && !eq._shiftedLeft) {
        eq.x = Math.max(580, eq.x - 42);
        eq._shiftedLeft = true;
      }
    }
  }

  _drawWallMonitor(ctx, wallX, yCenter) {
    ctx.save();
    ctx.fillStyle = '#475569';
    ctx.fillRect(wallX - 4, yCenter - 3, 6, 6);
    ctx.fillStyle = '#0f172a';
    this.roundRect(ctx, wallX + 1, yCenter - 14, 7, 28, 2, true, false);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(wallX + 3, yCenter - 11, 3, 22);
    ctx.restore();
  }

  render(room, equipmentList, staffList, hoveredItem) {
    this.t += 0.04;
    this._applyLayoutAdjustments(equipmentList);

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

    ctx.fillStyle = '#4e5662';
    ctx.fillRect(padX, padTop - 18, floorW, 18);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    for (let tx = padX + 48; tx < padX + floorW; tx += 48) {
      ctx.beginPath(); ctx.moveTo(tx, padTop - 18); ctx.lineTo(tx, padTop); ctx.stroke();
    }
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(padX, padTop - 18); ctx.lineTo(padX + floorW, padTop - 18); ctx.stroke();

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

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.085)';
    ctx.lineWidth = 1;
    for (let x = padX + 48; x < padX + floorW; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, padTop); ctx.lineTo(x, padTop + floorH); ctx.stroke();
    }
    for (let y = padTop + 48; y < padTop + floorH; y += 48) {
      ctx.beginPath(); ctx.moveTo(padX, y); ctx.lineTo(padX + floorW, y); ctx.stroke();
    }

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
        }
      }
    }

    if (room.id === 'sample_prep') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(70, 268, 710, 10);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      for (let gx = 74; gx < 776; gx += 8) {
        ctx.beginPath(); ctx.moveTo(gx, 269); ctx.lineTo(gx, 277); ctx.stroke();
      }
    }

    for (const z of room.zones || []) {
      if (z.label && z.label.toLowerCase().includes('сверлильные станки / склад')) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(z.x, z.y, z.w, z.h); ctx.clip();
      ctx.fillStyle = 'rgba(51, 65, 85, 0.22)';
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.restore();
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.8; ctx.setLineDash([6, 4]);
      ctx.strokeRect(z.x, z.y, z.w, z.h); ctx.setLineDash([]);
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      z.label.split('\n').forEach((line, idx) => ctx.fillText(line, z.x + z.w / 2, z.y + z.h - 24 + idx * 13));
    }

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    ctx.strokeRect(padX, padTop, floorW, floorH);

    for (const w of room.walls || []) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.lineWidth = (w.thickness || 7) + 4;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(w.x1 + 3, w.y1 + 4); ctx.lineTo(w.x2 + 3, w.y2 + 4); ctx.stroke();

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = w.thickness || 7;
      ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke();
    }

    // Blue-marked partition wall line on right side of press_hall
    if (room.id === 'press_hall') {
      const wallRightX = 724;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(wallRightX + 3, padTop + 3); ctx.lineTo(wallRightX + 3, padTop + floorH - 3); ctx.stroke();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(wallRightX, padTop); ctx.lineTo(wallRightX, padTop + floorH); ctx.stroke();
    }

    // Wall-mounted monitor near shear unit without any label
    if (equipmentList.some((e) => e.id === 'shear_device')) {
      const partWall = (room.walls || []).find((w) => Math.abs(w.x1 - w.x2) < 12 && w.x1 > 150 && w.x1 < 300);
      const wallX = partWall ? partWall.x1 : 216;
      this._drawWallMonitor(ctx, wallX, 310);
    }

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
    for (const eq of equipmentList) {
      if (this._shouldSkip(eq)) continue;
      drawables.push({ kind: 'eq', ySort: eq.y + eq.h, data: eq });
    }
    for (const npc of staffList) drawables.push({ kind: 'npc', ySort: npc.y + 12, data: npc });
    drawables.sort((a, b) => a.ySort - b.ySort);

    for (const item of drawables) {
      const isHovered = hoveredItem && hoveredItem.id === item.data.id;
      if (item.kind === 'eq') this.drawSketched25DMachine(ctx, item.data, isHovered);
      else this.drawAvatar(ctx, item.data, isHovered);
    }

    ctx.restore();

    const btnSize = 28;
    const gap = 5;
    const baseX = width - (btnSize * 3 + gap * 2 + 12);
    const baseY = height - btnSize - 10;

    this._touchButtons = [
      {
        label: '+',
        x: baseX,
        y: baseY,
        w: btnSize,
        h: btnSize,
        action: () => { this.cam.zoom = Math.min(2.0, this.cam.zoom * 1.1); }
      },
      {
        label: '−',
        x: baseX + (btnSize + gap),
        y: baseY,
        w: btnSize,
        h: btnSize,
        action: () => { this.cam.zoom = Math.max(0.65, this.cam.zoom * 0.9); }
      },
      {
        label: '⟲',
        x: baseX + (btnSize + gap) * 2,
        y: baseY,
        w: btnSize,
        h: btnSize,
        action: () => { this.resetCamera(); }
      }
    ];

    for (const btn of this._touchButtons) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      this.roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 6, true, false);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(btn.label, btn.x + btn.w * 0.5, btn.y + btn.h * 0.5 + 5);
    }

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

  // Sketched 2.5D equipment silhouettes without dark/gray square cards
  drawSketched25DMachine(ctx, eq, isHovered) {
    ctx.save();
    const { x, y, w, h } = eq;
    const cx = x + w * 0.5;
    const cy = y + h * 0.43;

    if (isHovered) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 14;
    }

    // Floor shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath();
    ctx.ellipse(cx + 4, cy + h * 0.34, Math.min(w * 0.45, 44), 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (eq.id === 'shear_device') {
      // Larger ASIS Pro shear stand vertical along wall
      ctx.fillStyle = '#1d4ed8';
      this.roundRect(ctx, x + 4, y + h - 12, w - 8, 10, 4, true, false);
      ctx.fillStyle = '#e2e8f0';
      this.roundRect(ctx, x + 6, y + 4, w - 12, h - 14, 5, true, true);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 14, y + 12, 4, h - 30);
      ctx.fillRect(x + w - 18, y + 12, 4, h - 30);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(x + 10, y + 10, w - 20, 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(cx - 6, y + 18, 12, 18);
      ctx.fillStyle = '#f8fafc';
      this.roundRect(ctx, cx - 14, cy + 4, 28, 16, 3, true, true);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(cx - 7, cy + 7, 14, 10);
    } else if (eq.id === 'italian_press') {
      // Matest blue-frame press with twin columns, cylinder & Servo Plus console on right
      const mainW = Math.max(54, w * 0.66);
      ctx.fillStyle = '#1e3a8a';
      this.roundRect(ctx, x + 4, y + h - 12, mainW, 9, 3, true, false);
      ctx.fillRect(x + 8, y + 6, 6, h - 16);
      ctx.fillRect(x + mainW - 10, y + 6, 6, h - 16);
      this.roundRect(ctx, x + 4, y + 4, mainW, 9, 3, true, false);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 14, y + 13, mainW - 22, h - 25);
      ctx.fillStyle = '#475569';
      this.roundRect(ctx, x + mainW * 0.5 - 5, cy - 5, 12, 13, 2, true, false);

      const consX = x + mainW + 6;
      const consW = Math.max(16, w - mainW - 8);
      ctx.fillStyle = '#e2e8f0';
      this.roundRect(ctx, consX, y + 6, consW, h - 12, 4, true, true);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(consX + 3, y + 9, consW - 6, 8);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(consX + 3, y + h - 15, consW - 6, 3);
    } else if (eq.id === 'russian_press') {
      // Four-column Zippa steel press + side hydraulic cabinet
      const mainW = Math.max(54, w * 0.66);
      ctx.fillStyle = '#334155';
      this.roundRect(ctx, x + 4, y + h - 12, mainW, 9, 3, true, false);
      ctx.fillStyle = '#64748b';
      this.roundRect(ctx, x + 6, y + 4, mainW - 4, 8, 3, true, false);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 10, y + 12, 4, h - 24);
      ctx.fillRect(x + mainW - 10, y + 12, 4, h - 24);
      ctx.fillStyle = '#475569';
      this.roundRect(ctx, x + mainW * 0.5 - 6, cy - 5, 13, 13, 2, true, false);

      const cabX = x + mainW + 6;
      const cabW = Math.max(16, w - mainW - 8);
      ctx.fillStyle = '#94a3b8';
      this.roundRect(ctx, cabX, y + 7, cabW, h - 13, 4, true, true);
    } else if (eq.id === 'chinese_press') {
      // Tension press near exit with green tray, load frame & split grip
      ctx.fillStyle = '#15803d';
      this.roundRect(ctx, x + 6, y + h - 11, w - 12, 8, 3, true, false);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 12, y + 6, w - 24, 6);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(cx - 3, y + 12, 6, h - 23);
      ctx.fillStyle = '#e7decb';
      this.roundRect(ctx, cx - 12, cy - 6, 24, 13, 3, true, true);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
    } else if (eq.id === 'txt_stand' || eq.id === 'deform_press') {
      // Triaxial / deformation stand with legs/frame & green accents
      ctx.fillStyle = '#15803d';
      ctx.fillRect(x + 10, y + h - 12, 5, 9);
      ctx.fillRect(x + w - 15, y + h - 12, 5, 9);
      ctx.fillStyle = '#e7decb';
      this.roundRect(ctx, x + 8, y + 5, w - 16, h - 16, 4, true, true);
      ctx.fillStyle = '#16a34a';
      this.roundRect(ctx, cx - 7, cy - 6, 14, 13, 2, true, false);
    } else if (eq.id === 'vp_vs_stand') {
      // Smaller table (~30%) with compact ultrasonic unit, two probes & specimen
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 5, y + h - 8, 4, 6);
      ctx.fillRect(x + w - 9, y + h - 8, 4, 6);
      ctx.fillStyle = '#cbd5e1';
      this.roundRect(ctx, x + 3, y + 4, w - 6, h - 11, 3, true, true);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(x + 7, cy - 4, 6, 8);
      ctx.fillRect(x + w - 13, cy - 4, 6, 8);
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - 4, cy - 3, 8, 6);
    } else if (eq.id.includes('drill')) {
      ctx.fillStyle = '#334155';
      this.roundRect(ctx, cx - 18, cy + 7, 36, 7, 3, true, false);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(cx - 12, cy - 14, 6, 22);
      this.roundRect(ctx, cx - 16, cy - 16, 30, 8, 3, true, false);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.ellipse(cx + 5, cy + 2, 12, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    } else if (eq.id.includes('table') || eq.id.includes('rack')) {
      // Core cylinders on bench/rack without gray card
      ctx.fillStyle = '#475569';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.ellipse(cx + i * 15, cy - 3, 4.5, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + i * 15, cy + 7, 4.5, 7, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      // Compact side unit / oil station / PC with legs
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 10, y + h - 10, 4, 7);
      ctx.fillRect(x + w - 14, y + h - 10, 4, 7);
      ctx.fillStyle = '#cbd5e1';
      this.roundRect(ctx, x + 7, y + 5, w - 14, h - 14, 4, true, true);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(x + 11, y + 9, Math.max(6, w - 22), Math.max(5, h - 22));
    }

    ctx.shadowBlur = 0;

    if (eq.interactive) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(x + w - 10, y + 10, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('\u25b6', x + w - 9.5, y + 12.6);
    }

    ctx.font = eq.interactive ? 'bold 10.5px sans-serif' : '9.5px sans-serif';
    const tw = ctx.measureText(eq.name).width + 10;
    const lx = cx;
    const ly = y + h - 7;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    this.roundRect(ctx, lx - tw * 0.5, ly - 7.5, tw, 14, 4, true, false);
    ctx.fillStyle = isHovered ? '#38bdf8' : '#f8fafc';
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