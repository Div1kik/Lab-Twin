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
    const id = (eq.id || '').toLowerCase();
    const name = (eq.name || '').toLowerCase();
    if (id === 'shear_pc' || name.includes('пк сдвига')) return true;
    if (id === 'tooling_rack' || name.includes('стеллаж оснастки')) return true;
    return false;
  }

  _syncCompactPressHall(room, equipmentList) {
    if (!room || room.id !== 'press_hall') return;

    const hasChinese = equipmentList.some(
      (e) => e && ((e.id || '').toLowerCase().includes('chinese') || (e.name || '').toLowerCase().includes('китай'))
    );
    if (!hasChinese) {
      equipmentList.push({
        id: 'chinese_press',
        name: 'Китайский пресс',
        x: 562,
        y: 356,
        w: 112,
        h: 82,
        interactive: true
      });
    }

    for (const eq of equipmentList) {
      if (!eq) continue;
      const id = (eq.id || '').toLowerCase();
      const name = (eq.name || '').toLowerCase();

      if (id === 'deform_pc' || name.includes('пк (деформац') || name === 'стол') {
        eq.name = 'Стол';
        eq.x = 224;
        eq.y = 44;
        eq.w = 68;
        eq.h = 34;
        eq.interactive = false;
      } else if (id === 'deform_press' || name.includes('пресс деформац')) {
        eq.x = 186;
        eq.y = 84;
        eq.w = 104;
        eq.h = 58;
      } else if (id === 'vp_vs_stand' || name.includes('vp')) {
        eq.x = 224;
        eq.y = 152;
        eq.w = 66;
        eq.h = 44;
      } else if (id === 'shear_device' || name.includes('сдвигов')) {
        eq.x = 222;
        eq.y = 212;
        eq.w = 72;
        eq.h = 116;
      } else if (id === 'italian_press' || name.includes('итальян')) {
        eq.x = 316;
        eq.y = 46;
        eq.w = 122;
        eq.h = 74;
      } else if (id === 'sample_table_1' || name.includes('образцами №1')) {
        eq.x = 374;
        eq.y = 176;
        eq.w = 108;
        eq.h = 76;
      } else if (id === 'sample_table_2' || name.includes('образцами №2')) {
        eq.x = 374;
        eq.y = 296;
        eq.w = 108;
        eq.h = 76;
      } else if (id === 'txt_stand' || name.includes('тхт (')) {
        eq.x = 532;
        eq.y = 46;
        eq.w = 78;
        eq.h = 78;
      } else if (id === 'txt_oil' || name.includes('маслостанц')) {
        eq.x = 618;
        eq.y = 52;
        eq.w = 54;
        eq.h = 44;
      } else if (id === 'photo_zone' || name.includes('фотозона')) {
        eq.x = 516;
        eq.y = 148;
        eq.w = 48;
        eq.h = 42;
      } else if (id.includes('rack') || name === 'стеллаж') {
        eq.x = 596;
        eq.y = 132;
        eq.w = 76;
        eq.h = 84;
      } else if (id === 'russian_press' || name.includes('русский')) {
        eq.x = 556;
        eq.y = 236;
        eq.w = 118;
        eq.h = 84;
      } else if (id === 'chinese_press' || name.includes('китайский пресс')) {
        eq.x = 558;
        eq.y = 354;
        eq.w = 114;
        eq.h = 82;
      } else if (id === 'chinese_pc' || name.includes('пк китайск')) {
        eq.x = 582;
        eq.y = 448;
        eq.w = 72;
        eq.h = 36;
      }
    }
  }

  // Keep avatars walking cleanly in the central aisle so they never collide with walls or machines
  _keepStaffInAisle(staffList) {
    const waypoints = [
      { x: 332, y: 150 },
      { x: 332, y: 270 },
      { x: 332, y: 395 },
      { x: 500, y: 265 },
      { x: 500, y: 395 }
    ];

    staffList.forEach((npc, idx) => {
      if (!npc) return;
      if (npc.targetX !== undefined && npc.targetX > 525) {
        const wp = waypoints[(idx + Math.floor(this.t * 0.15)) % waypoints.length];
        npc.targetX = wp.x;
        npc.targetY = wp.y;
      }
      if (npc.x > 530) {
        npc.x = 512;
        const wp = waypoints[idx % waypoints.length];
        npc.targetX = wp.x;
        npc.targetY = wp.y;
      }
      if (npc.x < 306) {
        npc.x = 314;
      }
    });
  }

  _drawWallMonitor(ctx, wallX, yCenter) {
    ctx.save();
    ctx.fillStyle = '#475569';
    ctx.fillRect(wallX - 4, yCenter - 3, 6, 6);
    ctx.fillStyle = '#0f172a';
    this.roundRect(ctx, wallX + 1, yCenter - 13, 7, 26, 2, true, false);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(wallX + 3, yCenter - 10, 3, 20);
    ctx.restore();
  }

  _drawRockCylinder(ctx, x, y, w, h) {
    ctx.fillStyle = '#78716c';
    ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);
    ctx.fillStyle = '#a8a29e';
    ctx.beginPath();
    ctx.ellipse(x, y - h * 0.5, w * 0.5, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#44403c';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(x - w * 0.5, y - h * 0.5, w, h);
  }

  render(room, equipmentList, staffList, hoveredItem) {
    this.t += 0.04;
    this._syncCompactPressHall(room, equipmentList);

    const isCompactPress = room && room.id === 'press_hall';
    if (isCompactPress) {
      this._keepStaffInAisle(staffList);
    }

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
    const floorW = isCompactPress ? 660 : width - padX * 2;
    const floorH = height - padTop - padBottom;

    // Back wall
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

    if (isCompactPress) {
      const stairWallY = 392;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.lineWidth = 11;
      ctx.beginPath(); ctx.moveTo(padX + 2, stairWallY + 3); ctx.lineTo(214, stairWallY + 3); ctx.stroke();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(padX, stairWallY); ctx.lineTo(214, stairWallY); ctx.stroke();
    }

    if (equipmentList.some((e) => e && e.id === 'shear_device')) {
      const partWall = (room.walls || []).find((w) => Math.abs(w.x1 - w.x2) < 12 && w.x1 > 150 && w.x1 < 300);
      const wallX = partWall ? partWall.x1 : 214;
      this._drawWallMonitor(ctx, wallX, 266);
    }

    if (room.stairs) {
      const s = isCompactPress
        ? { x: 42, y: 404, w: 158, h: 112, label: 'Лестница\n(Выход на 1 этаж)' }
        : room.stairs;
      ctx.fillStyle = '#334155'; ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ctx.strokeRect(s.x, s.y, s.w, s.h);
      if (isCompactPress) {
        const cols = 7;
        for (let i = 1; i < cols; i++) {
          const sx = s.x + (s.w / cols) * i;
          ctx.beginPath(); ctx.moveTo(sx, s.y); ctx.lineTo(sx, s.y + s.h); ctx.stroke();
        }
      } else {
        for (let i = 1; i < 6; i++) {
          const sy = s.y + (s.h / 6) * i;
          ctx.beginPath(); ctx.moveTo(s.x, sy); ctx.lineTo(s.x + s.w, sy); ctx.stroke();
        }
      }
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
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
      if (item.kind === 'eq') this.drawExactMockupUnit(ctx, item.data, isHovered);
      else this.drawAvatar(ctx, item.data, isHovered);
    }

    if (isCompactPress) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      ctx.fillRect(padX + 2, padTop + 2, 184, 350);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      this.roundRect(ctx, padX + 24, 336, 140, 26, 5, true, false);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('МЕХМАСТЕРСКАЯ · В РАЗРАБОТКЕ', padX + 94, 353);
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

  // Open-frame silhouettes directly on floor matching the user's reference mockup
  drawExactMockupUnit(ctx, eq, isHovered) {
    ctx.save();
    const { x, y, w, h } = eq;
    const cx = x + w * 0.5;
    const cy = y + h * 0.43;
    const id = (eq.id || '').toLowerCase();
    const name = (eq.name || '').toLowerCase();

    if (isHovered) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 14;
    }

    if (id === 'italian_press' || name.includes('итальян')) {
      const mainW = Math.round(w * 0.68);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath(); ctx.ellipse(x + mainW * 0.5 + 2, y + h - 14, mainW * 0.38, 6, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(x + 4, y + 4, mainW, 7);
      ctx.fillRect(x + 8, y + 11, 5, h - 22);
      ctx.fillRect(x + mainW - 9, y + 11, 5, h - 22);
      ctx.fillRect(x + 4, y + h - 13, mainW, 6);
      this._drawRockCylinder(ctx, x + mainW * 0.5 + 2, cy, 9, 13);

      const consX = x + mainW + 6;
      const consW = w - mainW - 8;
      ctx.fillStyle = '#f8fafc';
      this.roundRect(ctx, consX, y + 6, consW, h - 14, 4, true, true);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(consX + 3, y + 9, consW - 6, 8);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(consX + 3, y + h - 16, consW - 6, 3);
    } else if (id === 'russian_press' || name.includes('русский') || name.includes('зипа')) {
      const mainW = Math.round(w * 0.68);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath(); ctx.ellipse(x + mainW * 0.5 + 2, y + h - 14, mainW * 0.38, 6, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 4, y + 4, mainW, 6);
      ctx.fillRect(x + 4, y + h - 13, mainW, 6);
      ctx.fillStyle = '#cbd5e1';
      for (const colX of [x + 8, x + 15, x + mainW - 15, x + mainW - 8]) {
        ctx.fillRect(colX, y + 10, 3, h - 23);
      }
      this._drawRockCylinder(ctx, x + mainW * 0.5 + 2, cy, 10, 14);

      const cabX = x + mainW + 6;
      const cabW = w - mainW - 8;
      ctx.fillStyle = '#94a3b8';
      this.roundRect(ctx, cabX, y + 6, cabW, h - 14, 4, true, true);
    } else if (id === 'chinese_press' || name.includes('китай')) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath(); ctx.ellipse(cx, y + h - 14, w * 0.34, 6, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 6, y + 4, w - 12, 6);
      ctx.fillRect(x + 12, y + 10, 4, h - 23);
      ctx.fillRect(x + w - 16, y + 10, 4, h - 23);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(x + 6, y + h - 13, w - 12, 6);

      ctx.fillStyle = '#f8fafc';
      this.roundRect(ctx, cx - 11, cy - 6, 22, 13, 3, true, true);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'txt_stand' || name.includes('тхт (')) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath(); ctx.ellipse(cx, y + h - 14, w * 0.34, 6, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 6, y + 4, w - 12, 6);
      ctx.fillRect(x + 6, y + h - 13, w - 12, 6);
      ctx.fillStyle = '#cbd5e1';
      for (const colX of [x + 10, x + 17, x + w - 19, x + w - 12]) {
        ctx.fillRect(colX, y + 10, 3, h - 23);
      }
      this._drawRockCylinder(ctx, cx, cy, 9, 13);
    } else if (id === 'shear_device' || name.includes('сдвигов')) {
      // Open twin-column ASIS shear portal on floor (no white card!)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath(); ctx.ellipse(cx, y + h - 14, w * 0.34, 6, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(x + 6, y + 8, w - 12, 6);
      ctx.fillRect(x + 6, y + h - 13, w - 12, 6);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 11, y + 14, 4, h - 27);
      ctx.fillRect(x + w - 15, y + 14, 4, h - 27);

      ctx.fillStyle = '#f8fafc';
      this.roundRect(ctx, cx - 12, cy - 4, 24, 15, 3, true, true);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(cx - 6, cy - 1, 12, 9);
    } else if (id === 'deform_press' || name.includes('деформац')) {
      // Horizontal twin-beam press frame above Vp/Vs
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 6, y + 6, 6, h - 16);
      ctx.fillRect(x + w - 12, y + 6, 6, h - 16);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 12, y + 10, w - 24, 4);
      ctx.fillRect(x + 12, y + h - 18, w - 24, 4);
      this._drawRockCylinder(ctx, cx, cy - 2, 9, 12);
    } else if (id === 'vp_vs_stand' || name.includes('vp')) {
      ctx.fillStyle = '#e2e8f0';
      this.roundRect(ctx, x + 2, y + 3, w - 4, h - 8, 4, true, true);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(x + 8, cy - 4, 6, 8);
      ctx.fillRect(x + w - 14, cy - 4, 6, 8);
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - 4, cy - 2, 8, 5);
    } else if (id.includes('rack') || name === 'стеллаж') {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 10, y + 4, 3, h - 10);
      ctx.fillRect(x + w - 13, y + 4, 3, h - 10);
      for (let i = 0; i < 4; i++) {
        const sy = y + 8 + i * Math.round((h - 18) / 3);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x + 8, sy, w - 16, 3);
        if (i < 3) {
          this._drawRockCylinder(ctx, cx + 6, sy + 9, 5, 7);
          this._drawRockCylinder(ctx, cx + 14, sy + 9, 5, 7);
        }
      }
    } else if (id.includes('table') || name.includes('стол')) {
      ctx.fillStyle = '#e2e8f0';
      this.roundRect(ctx, x + 3, y + 3, w - 6, h - 9, 4, true, true);
      if (name.includes('образц')) {
        for (let i = -2; i <= 2; i++) {
          this._drawRockCylinder(ctx, cx + i * 14, cy - 2, 6, 9);
        }
      } else {
        ctx.save();
        ctx.translate(cx, cy - 2);
        ctx.rotate(-0.35);
        ctx.fillStyle = '#334155';
        ctx.fillRect(-10, -4, 20, 8);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-8, -2, 16, 4);
        ctx.restore();
      }
    } else if (id.includes('drill') || name.includes('сверлил')) {
      ctx.fillStyle = '#334155';
      this.roundRect(ctx, cx - 18, cy + 7, 36, 7, 3, true, false);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(cx - 12, cy - 14, 6, 22);
      this.roundRect(ctx, cx - 16, cy - 16, 30, 8, 3, true, false);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.ellipse(cx + 5, cy + 2, 12, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#cbd5e1';
      this.roundRect(ctx, x + 4, y + 4, w - 8, h - 10, 4, true, true);
      if (id.includes('oil') || name.includes('маслостанц')) {
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(cx - 5, cy - 5, 10, 10);
      } else if (id.includes('pc') || name.includes('пк')) {
        ctx.fillStyle = '#f8fafc';
        this.roundRect(ctx, cx - 9, cy - 6, 18, 11, 2, true, true);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(cx, cy - 0.5, 3, 0, Math.PI * 2); ctx.fill();
      }
    }

    ctx.shadowBlur = 0;

    if (eq.interactive) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(x + w - 9, y + 9, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 7.5px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('\u25b6', x + w - 8.5, y + 11.5);
    }

    if (eq.name && eq.name !== 'Стол') {
      ctx.font = eq.interactive ? 'bold 9.5px sans-serif' : '8.5px sans-serif';
      const tw = ctx.measureText(eq.name).width + 9;
      const lx = cx;
      const ly = y + h - 5;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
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