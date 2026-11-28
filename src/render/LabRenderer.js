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

  // Helper: 2.5D extruded box with top face, front depth lip, right shade & floor shadow
  _draw3DBox(ctx, x, y, w, h, depth, topColor, frontColor, sideColor, radius = 4) {
    // Ground contact shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    this.roundRect(ctx, x + 3, y + depth + 3, w, h, radius, true, false);

    // Front extruded face (gives real 2.5D volume)
    ctx.fillStyle = frontColor;
    this.roundRect(ctx, x, y + depth, w, h, radius, true, false);

    // Right side depth bevel
    ctx.fillStyle = sideColor;
    ctx.fillRect(x + w - 4, y + 3, 4, h + depth - 5);

    // Top face
    ctx.fillStyle = topColor;
    this.roundRect(ctx, x, y, w, h, radius, true, false);

    // Crisp rim highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1;
    this.roundRect(ctx, x, y, w, h, radius, false, true);
  }

  _drawWallMonitor(ctx, wallX, yCenter) {
    ctx.save();
    ctx.fillStyle = '#334155';
    ctx.fillRect(wallX - 4, yCenter - 3, 6, 6);
    ctx.fillStyle = '#0f172a';
    this.roundRect(ctx, wallX + 1, yCenter - 16, 8, 32, 2, true, false);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(wallX + 3, yCenter - 13, 4, 26);
    ctx.restore();
  }

  _drawRockCylinder(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x + 1.5, y + h * 0.5, w * 0.52, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createLinearGradient(x - w * 0.5, 0, x + w * 0.5, 0);
    grad.addColorStop(0, '#57534e');
    grad.addColorStop(0.45, '#a8a29e');
    grad.addColorStop(1, '#44403c');
    ctx.fillStyle = grad;
    ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);

    ctx.fillStyle = '#d6d3d1';
    ctx.beginPath();
    ctx.ellipse(x, y - h * 0.5, w * 0.5, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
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
    const floorW = (room.width || width) - padX;
    const floorH = height - padTop - padBottom;

    // Back 3D wall with tile seams
    ctx.fillStyle = '#4e5662';
    ctx.fillRect(padX, padTop - 20, floorW, 20);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    for (let tx = padX + 48; tx < padX + floorW; tx += 48) {
      ctx.beginPath(); ctx.moveTo(tx, padTop - 20); ctx.lineTo(tx, padTop); ctx.stroke();
    }
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(padX, padTop - 20); ctx.lineTo(padX + floorW, padTop - 20); ctx.stroke();

    // Floor surface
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

    // Floor grid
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
          this._draw3DBox(ctx, tx, ty, 148, 38, 6, '#e2e8f0', '#94a3b8', '#64748b', 4);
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
      if (z.type === 'restricted') continue;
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

    // Perimeter border
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    ctx.strokeRect(padX, padTop, floorW, floorH);

    // Internal 2.5D walls with doorway gap
    for (const w of room.walls || []) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.lineWidth = (w.thickness || 7) + 4;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(w.x1 + 3, w.y1 + 5); ctx.lineTo(w.x2 + 3, w.y2 + 5); ctx.stroke();

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = w.thickness || 7;
      ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke();

      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(w.x1 - 1, w.y1 - 1); ctx.lineTo(w.x2 - 1, w.y2 - 1); ctx.stroke();
    }

    // Doorway threshold marker between stair hall and press hall
    if (room.id === 'press_hall') {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(185, 416);
      ctx.lineTo(185, 482);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Wall monitor on partition wall next to shear device without label
    if (equipmentList.some((e) => e.id === 'shear_device')) {
      this._drawWallMonitor(ctx, 185, 302);
    }

    // Stairs
    if (room.stairs) {
      const s = room.stairs;
      ctx.fillStyle = '#1e293b'; ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.strokeRect(s.x, s.y, s.w, s.h);
      if (s.verticalSteps) {
        const cols = 6;
        for (let i = 1; i < cols; i++) {
          const sx = s.x + (s.w / cols) * i;
          ctx.fillStyle = i % 2 === 0 ? '#334155' : '#475569';
          ctx.fillRect(sx - (s.w / cols), s.y + 1, (s.w / cols) - 1, s.h - 2);
          ctx.beginPath(); ctx.moveTo(sx, s.y); ctx.lineTo(sx, s.y + s.h); ctx.stroke();
        }
      } else {
        for (let i = 1; i < 6; i++) {
          const sy = s.y + (s.h / 6) * i;
          ctx.beginPath(); ctx.moveTo(s.x, sy); ctx.lineTo(s.x + s.w, sy); ctx.stroke();
        }
      }
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
      s.label.split('\n').forEach((line, idx) => ctx.fillText(line, s.x + s.w / 2, s.y - 24 + idx * 12));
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
    for (const eq of equipmentList) drawables.push({ kind: 'eq', ySort: eq.y + eq.h, data: eq });
    for (const npc of staffList) drawables.push({ kind: 'npc', ySort: npc.y + 12, data: npc });
    drawables.sort((a, b) => a.ySort - b.ySort);

    for (const item of drawables) {
      const isHovered = hoveredItem && hoveredItem.id === item.data.id;
      if (item.kind === 'eq') this.drawVolumetric25DMachine(ctx, item.data, isHovered);
      else this.drawAvatar(ctx, item.data, isHovered);
    }

    // Dimmed restricted zones (mini-workshop in development)
    for (const z of room.zones || []) {
      if (z.type !== 'restricted') continue;
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      this.roundRect(ctx, z.x + 12, z.y + z.h - 46, z.w - 24, 34, 6, true, false);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.textAlign = 'center';
      z.label.split('\n').forEach((line, idx) => {
        ctx.fillText(line, z.x + z.w / 2, z.y + z.h - 31 + idx * 12);
      });
      ctx.restore();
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

  // True 2.5D volumetric equipment modeled after user's real lab photos
  drawVolumetric25DMachine(ctx, eq, isHovered) {
    ctx.save();
    const { x, y, w, h } = eq;
    const cx = x + w * 0.5;
    const cy = y + h * 0.44;
    const id = eq.id;

    if (isHovered) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 16;
    }

    if (id === 'press_italy') {
      // MATEST: 2.5D dark-blue base cabinet, extruded crosshead, chrome columns, core & Servo Plus console
      const mainW = Math.round(w * 0.66);
      this._draw3DBox(ctx, x + 4, y + h - 28, mainW, 14, 8, '#1d4ed8', '#1e3a8a', '#172554', 3);
      // Chrome columns with metallic gradient
      for (const colX of [x + 10, x + mainW - 10]) {
        const g = ctx.createLinearGradient(colX, 0, colX + 6, 0);
        g.addColorStop(0, '#64748b'); g.addColorStop(0.5, '#f8fafc'); g.addColorStop(1, '#334155');
        ctx.fillStyle = g;
        ctx.fillRect(colX, y + 14, 6, h - 42);
      }
      // Upper blue crossbeam
      this._draw3DBox(ctx, x + 4, y + 4, mainW, 10, 5, '#2563eb', '#1e3a8a', '#172554', 3);
      // Rock specimen inside
      this._drawRockCylinder(ctx, x + mainW * 0.5 + 4, cy - 2, 11, 16);

      // Volumetric white Servo Plus console on right
      const consX = x + mainW + 8;
      const consW = w - mainW - 10;
      this._draw3DBox(ctx, consX, y + 8, consW, h - 24, 8, '#f8fafc', '#cbd5e1', '#94a3b8', 4);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(consX + 4, y + 12, consW - 8, 12);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(consX + 4, y + h - 22, consW - 8, 4);
    } else if (id === 'press_russia') {
      // Zippa: 2.5D blue base, blue test chamber window, massive gray crossbeam, ribbed columns & tall console
      const mainW = Math.round(w * 0.66);
      this._draw3DBox(ctx, x + 4, y + h - 30, mainW, 15, 8, '#1e40af', '#1e3a8a', '#172554', 3);
      // Ribbed columns
      for (const colX of [x + 10, x + mainW - 10]) {
        ctx.fillStyle = '#475569';
        ctx.fillRect(colX, y + 12, 7, h - 42);
        ctx.fillStyle = '#cbd5e1';
        for (let ry = y + 14; ry < y + h - 32; ry += 4) {
          ctx.fillRect(colX, ry, 7, 1.5);
        }
      }
      // Heavy gray upper crosshead
      this._draw3DBox(ctx, x + 3, y + 4, mainW + 2, 12, 6, '#cbd5e1', '#64748b', '#475569', 3);
      // Blue test window & core specimen
      ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2.5;
      ctx.strokeRect(x + 16, cy - 12, mainW - 24, 24);
      this._drawRockCylinder(ctx, x + mainW * 0.5 + 4, cy, 11, 16);

      // Tall white/blue control cabinet on right
      const cabX = x + mainW + 8;
      const cabW = w - mainW - 10;
      this._draw3DBox(ctx, cabX, y + 10, cabW, h - 26, 8, '#f1f5f9', '#94a3b8', '#475569', 4);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(cabX + 4, y + h - 28, cabW - 8, 12);
    } else if (id === 'press_china') {
      // Chinese tension/indenter press: volumetric gray base with green accent, tall columns, crossbeam & split disc
      this._draw3DBox(ctx, x + 6, y + h - 26, w - 12, 12, 7, '#e2e8f0', '#64748b', '#475569', 3);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(x + 8, y + h - 22, w - 16, 4);

      for (const colX of [x + 12, x + w - 18]) {
        const g = ctx.createLinearGradient(colX, 0, colX + 6, 0);
        g.addColorStop(0, '#64748b'); g.addColorStop(0.5, '#f8fafc'); g.addColorStop(1, '#475569');
        ctx.fillStyle = g;
        ctx.fillRect(colX, y + 12, 6, h - 38);
      }
      this._draw3DBox(ctx, x + 6, y + 4, w - 12, 9, 5, '#cbd5e1', '#64748b', '#475569', 3);

      // Grips & red specimen marker
      this._draw3DBox(ctx, cx - 12, cy - 7, 24, 12, 4, '#f8fafc', '#94a3b8', '#64748b', 2);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(cx, cy - 1, 4.5, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'txt_stand') {
      // TXT triaxial cell & frame: 2.5D beige-white cabinet + green front strip + glass cell with core
      this._draw3DBox(ctx, x + 6, y + h - 26, w - 12, 12, 7, '#e7decb', '#a8a29e', '#78716c', 3);
      for (const colX of [x + 10, x + w - 15]) {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(colX, y + 12, 5, h - 38);
      }
      this._draw3DBox(ctx, x + 6, y + 4, w - 12, 9, 5, '#e7decb', '#78716c', '#57534e', 3);
      // Triaxial chamber
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.fillRect(cx - 14, cy - 14, 28, 28);
      ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 2;
      ctx.strokeRect(cx - 14, cy - 14, 28, 28);
      this._drawRockCylinder(ctx, cx, cy, 10, 16);
    } else if (id === 'shear_device') {
      // ASIS Pro shear stand mounted on top of a volumetric laboratory table
      // 1. Table legs + 2.5D tabletop
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 8, y + h - 18, 5, 12);
      ctx.fillRect(x + w - 13, y + h - 18, 5, 12);
      this._draw3DBox(ctx, x + 2, y + 10, w - 4, h - 26, 8, '#e2e8f0', '#94a3b8', '#64748b', 5);

      // 2. Blue ASIS Pro shear frame standing on the tabletop
      this._draw3DBox(ctx, x + 10, y + h - 36, w - 20, 12, 5, '#2563eb', '#1e3a8a', '#172554', 3);
      for (const colX of [x + 14, x + w - 18]) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(colX, y + 18, 4, h - 54);
      }
      this._draw3DBox(ctx, x + 10, y + 12, w - 20, 8, 4, '#2563eb', '#1e3a8a', '#172554', 2);
      // Shear box carriage
      this._draw3DBox(ctx, cx - 14, cy - 4, 28, 15, 4, '#f8fafc', '#cbd5e1', '#94a3b8', 2);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(cx - 6, cy - 1, 12, 8);
    } else if (id === 'press_deform') {
      // Volumetric horizontal deformation press inside room (no wall overlap)
      this._draw3DBox(ctx, x + 4, y + 6, w - 8, h - 18, 7, '#cbd5e1', '#64748b', '#475569', 4);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 12, y + 12, w - 24, h - 30);
      this._drawRockCylinder(ctx, cx, cy - 2, 11, 15);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 10, cy - 10, 20, 16);
    } else if (id === 'vp_vs_stand') {
      this._draw3DBox(ctx, x + 2, y + 4, w - 4, h - 14, 6, '#f1f5f9', '#94a3b8', '#64748b', 4);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(x + 8, cy - 5, 8, 10);
      ctx.fillRect(x + w - 16, cy - 5, 8, 10);
      this._drawRockCylinder(ctx, cx, cy, 12, 10);
    } else if (id === 'rack_press' || id.startsWith('rack_')) {
      // Volumetric multi-tier shelving rack with depth & core specimens
      this._draw3DBox(ctx, x + 8, y + 4, w - 16, h - 14, 7, '#cbd5e1', '#64748b', '#475569', 4);
      for (let i = 0; i < 3; i++) {
        const sy = y + 10 + i * Math.round((h - 24) / 3);
        ctx.fillStyle = '#334155';
        ctx.fillRect(x + 10, sy, w - 20, 16);
        this._drawRockCylinder(ctx, cx - 14, sy + 8, 6, 10);
        this._drawRockCylinder(ctx, cx, sy + 8, 6, 10);
        this._drawRockCylinder(ctx, cx + 14, sy + 8, 6, 10);
      }
    } else if (id.startsWith('table_') || id === 'pc_deform' || id === 'marking_table' || id === 'prep_scales_left') {
      // Volumetric laboratory table with legs & extruded tabletop
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 8, y + h - 16, 5, 10);
      ctx.fillRect(x + w - 13, y + h - 16, 5, 10);
      this._draw3DBox(ctx, x + 4, y + 4, w - 8, h - 18, 7, '#f1f5f9', '#94a3b8', '#64748b', 5);
      if (id.startsWith('table_samples')) {
        for (let i = -2; i <= 2; i++) {
          this._drawRockCylinder(ctx, cx + i * 16, cy - 6, 7, 12);
        }
      } else if (id === 'pc_deform') {
        ctx.save();
        ctx.translate(cx, cy - 4);
        ctx.rotate(-0.3);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-12, -5, 24, 10);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-10, -3, 20, 6);
        ctx.restore();
      }
    } else if (id.startsWith('drill_')) {
      this._draw3DBox(ctx, cx - 18, cy + 4, 36, 10, 5, '#475569', '#1e293b', '#0f172a', 3);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(cx - 12, cy - 16, 6, 22);
      this._draw3DBox(ctx, cx - 16, cy - 18, 30, 9, 4, '#38bdf8', '#0284c7', '#0369a1', 3);
    } else {
      // Volumetric oil station / photo zone / PC table
      this._draw3DBox(ctx, x + 4, y + 4, w - 8, h - 16, 7, '#e2e8f0', '#94a3b8', '#64748b', 4);
      if (id === 'oil_station') {
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(cx - 7, cy - 7, 14, 12);
      } else if (id === 'pc_china') {
        ctx.fillStyle = '#0f172a';
        this.roundRect(ctx, cx - 11, cy - 8, 22, 13, 2, true, false);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(cx - 9, cy - 6, 18, 9);
      }
    }

    ctx.shadowBlur = 0;

    if (eq.interactive) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(x + w - 9, y + 9, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('\u25b6', x + w - 8.5, y + 11.8);
    }

    if (eq.name && eq.name !== 'Стол') {
      ctx.font = eq.interactive ? 'bold 9.5px sans-serif' : '8.5px sans-serif';
      const tw = ctx.measureText(eq.name).width + 9;
      const lx = cx;
      const ly = y + h - 4;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      this.roundRect(ctx, lx - tw * 0.5, ly - 6.5, tw, 12.5, 4, true, false);
      ctx.fillStyle = isHovered ? '#38bdf8' : '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(eq.name, lx, ly + 2.6);
    }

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