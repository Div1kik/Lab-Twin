export class LabRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.t = 0;
    this.prevPos = new Map();
    this.walkPhase = new Map();
    this.editMode = false;
    this.selectedId = null;
    this.selectedWallIndex = -1;
    this.selectedDoor = null;

    this.viewMode = 'iso';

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
      if ((e.key === 'v' || e.key === 'V' || e.key === 'м' || e.key === 'М') && !this.editMode) {
        this.toggleViewMode();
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

  toggleViewMode() {
    this.viewMode = this.viewMode === 'iso' ? 'top' : 'iso';
    this.resetCamera();
  }

  resetCamera() {
    this.cam.x = 0;
    this.cam.y = 0;
    this.cam.zoom = 1.0;
  }

  isIsoActive(room) {
    return !this.editMode && this.viewMode === 'iso' && room && (
      room.id === 'press_hall' ||
      room.id === 'core_opening' ||
      room.id === 'sample_prep' ||
      room.id === 'xray_lab' ||
      room.id === 'sports_hall' ||
      room.id === 'floor1_corridor' ||
      room.id === 'floor1_suite' ||
      room.id === 'floor1_nails' ||
      room.id === 'floor1_openspace' ||
      room.id === 'floor1_gym_office'
    );
  }

  _getIsoAngle(room) {
    if (room && room.isoCorner === 'bottom_left') return -0.52;
    return 0.58;
  }

  _getIsoPivot(room) {
    if (room && room.id === 'sample_prep') return { x: 560, y: 640 };
    return { x: 385, y: 340 };
  }

  worldToScreen(wx, wy, room, z = 0) {
    const cx = this.canvas.width * 0.5;
    const cy = this.canvas.height * 0.5;
    let px = wx;
    let py = wy;

    if (this.isIsoActive(room)) {
      const piv = this._getIsoPivot(room);
      const dx = wx - piv.x;
      const dy = wy - piv.y;
      const ang = this._getIsoAngle(room);
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const rx = dx * cos - dy * sin;
      const ry = dx * sin + dy * cos;
      const scale = room.id === 'sample_prep' ? 0.82 : (room.id === 'floor1_corridor' ? 0.85 : 0.95);
      px = cx + rx * scale;
      py = cy + 20 + ry * 0.62 - z;
    }

    return {
      x: (px - cx) * this.cam.zoom + cx + this.cam.x,
      y: (py - cy) * this.cam.zoom + cy + this.cam.y
    };
  }

  screenToWorld(sx, sy, room) {
    const cx = this.canvas.width * 0.5;
    const cy = this.canvas.height * 0.5;
    const px = (sx - cx - this.cam.x) / this.cam.zoom + cx;
    const py = (sy - cy - this.cam.y) / this.cam.zoom + cy;

    if (this.isIsoActive(room)) {
      const piv = this._getIsoPivot(room);
      const scale = room.id === 'sample_prep' ? 0.82 : (room.id === 'floor1_corridor' ? 0.85 : 0.95);
      const rx = (px - cx) / scale;
      const ry = (py - (cy + 20)) / 0.62;
      const ang = -this._getIsoAngle(room);
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      return {
        x: piv.x + (rx * cos - ry * sin),
        y: piv.y + (rx * sin + ry * cos)
      };
    }

    return { x: px, y: py };
  }

  _drawIsoPrism(ctx, room, x, y, w, h, zBase, height3D, topCol, leftCol, rightCol, strokeCol = 'rgba(255,255,255,0.22)', alpha = 1) {
    const b0 = this.worldToScreen(x, y, room, zBase);
    const b1 = this.worldToScreen(x + w, y, room, zBase);
    const b2 = this.worldToScreen(x + w, y + h, room, zBase);
    const b3 = this.worldToScreen(x, y + h, room, zBase);

    const t0 = this.worldToScreen(x, y, room, zBase + height3D);
    const t1 = this.worldToScreen(x + w, y, room, zBase + height3D);
    const t2 = this.worldToScreen(x + w, y + h, room, zBase + height3D);
    const t3 = this.worldToScreen(x, y + h, room, zBase + height3D);

    ctx.save();
    ctx.globalAlpha = alpha;

    if (zBase === 0 && alpha > 0.35) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.moveTo(b0.x + 5, b0.y + 4);
      ctx.lineTo(b1.x + 5, b1.y + 4);
      ctx.lineTo(b2.x + 5, b2.y + 4);
      ctx.lineTo(b3.x + 5, b3.y + 4);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = leftCol;
    ctx.beginPath();
    ctx.moveTo(b3.x, b3.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.lineTo(t2.x, t2.y);
    ctx.lineTo(t3.x, t3.y);
    ctx.closePath();
    ctx.fill();
    if (strokeCol) { ctx.strokeStyle = strokeCol; ctx.lineWidth = 0.8; ctx.stroke(); }

    ctx.fillStyle = rightCol;
    ctx.beginPath();
    ctx.moveTo(b2.x, b2.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.lineTo(t2.x, t2.y);
    ctx.closePath();
    ctx.fill();
    if (strokeCol) { ctx.strokeStyle = strokeCol; ctx.lineWidth = 0.8; ctx.stroke(); }

    ctx.fillStyle = topCol;
    ctx.beginPath();
    ctx.moveTo(t0.x, t0.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.lineTo(t2.x, t2.y);
    ctx.lineTo(t3.x, t3.y);
    ctx.closePath();
    ctx.fill();
    if (strokeCol) { ctx.strokeStyle = strokeCol; ctx.lineWidth = 1; ctx.stroke(); }

    ctx.restore();
  }

  _draw3DBox(ctx, x, y, w, h, depth, topColor, frontColor, sideColor, radius = 4) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    this.roundRect(ctx, x + 3, y + depth + 3, w, h, radius, true, false);
    ctx.fillStyle = frontColor;
    this.roundRect(ctx, x, y + depth, w, h, radius, true, false);
    ctx.fillStyle = sideColor;
    ctx.fillRect(x + w - 4, y + 3, 4, h + depth - 5);
    ctx.fillStyle = topColor;
    this.roundRect(ctx, x, y, w, h, radius, true, false);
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

  _drawHoverLabel(ctx, room, x, y, w, h, labelZ, eq, isHovered) {
    const isSelected = this.editMode && this.selectedId === eq.id;
    if (!isHovered && !isSelected) return;
    const lp = this.worldToScreen(x + w * 0.5, y + h * 0.5, room, labelZ);
    ctx.font = eq.interactive ? 'bold 9.5px sans-serif' : '8.5px sans-serif';
    const labelTxt = eq.interactive ? `▶ ${eq.name}` : eq.name;
    const tw = ctx.measureText(labelTxt).width + 10;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    this.roundRect(ctx, lp.x - tw * 0.5, lp.y - 7, tw, 13.5, 4, true, false);
    ctx.fillStyle = isHovered || isSelected ? '#38bdf8' : '#e2e8f0';
    ctx.textAlign = 'center';
    ctx.fillText(labelTxt, lp.x, lp.y + 2.8);
  }

  render(room, equipmentList, staffList, hoveredItem) {
    this.t += 0.04;
    if (this.isIsoActive(room)) {
      this._renderIsometric3D(room, equipmentList, staffList, hoveredItem);
    } else {
      this._renderTopPlan(room, equipmentList, staffList, hoveredItem);
    }
    this._renderHUD(room);
  }

  _renderIsometric3D(room, equipmentList, staffList, hoveredItem) {
    const isFloor1Iso = Boolean(room && room.floorId === 'floor_1');
    const ctx = this.ctx;
    const { width, height } = this.canvas;
    ctx.save();
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createRadialGradient(width * 0.5, height * 0.5, 80, width * 0.5, height * 0.5, width * 0.72);
    bg.addColorStop(0, '#1e293b');
    bg.addColorStop(1, '#0f172a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const x0 = 28, y0 = 36;
    const x1 = room.width || 740;
    const y1 = room.id === 'floor1_corridor' ? 548 : (height - 20);

    this._drawIsoPrism(ctx, room, x0, y0, x1 - x0, y1 - y0, -14, 14, '#b8b3a8', '#64748b', '#475569', '#334155');

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.11)';
    ctx.lineWidth = 1;
    for (let gx = x0 + 48; gx < x1; gx += 48) {
      const a = this.worldToScreen(gx, y0, room, 0);
      const b = this.worldToScreen(gx, y1, room, 0);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let gy = y0 + 48; gy < y1; gy += 48) {
      const a = this.worldToScreen(x0, gy, room, 0);
      const b = this.worldToScreen(x1, gy, room, 0);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    if (room.drain) {
      const d = room.drain;
      this._drawIsoPrism(ctx, room, d.x, d.y, d.w, d.h, 0, 2, '#334155', '#1e293b', '#0f172a', '#94a3b8');
    }

    const wallH = room.id === 'floor1_corridor' ? 14 : 52;
    if (room.id !== 'floor1_corridor') {
      if (isFloor1Iso) this._drawIsoPrism(ctx, room, x0, y0 - 8, x1 - x0, 8, 0, wallH, '#f3eadc', '#cbb799', '#b8a182');
      else this._drawIsoPrism(ctx, room, x0, y0 - 8, x1 - x0, 8, 0, wallH, '#64748b', '#334155', '#475569');
      if (isFloor1Iso) this._drawIsoPrism(ctx, room, x0 - 8, y0 - 8, 8, y1 - y0 + 8, 0, wallH, '#f3eadc', '#b8a182', '#cbb799');
      else this._drawIsoPrism(ctx, room, x0 - 8, y0 - 8, 8, y1 - y0 + 8, 0, wallH, '#64748b', '#475569', '#334155');
    }

    for (const dr of room.doors || []) {
      const openVal = Math.max(0, Math.min(1, dr._open || 0));
      const liftZ = openVal * 34;
      const doorH = Math.max(8, 42 - liftZ * 0.65);
      if (isFloor1Iso) this._drawIsoPrism(ctx, room, dr.x, dr.y, dr.w, dr.h, liftZ, doorH, '#d6ad7e', '#b88958', '#9c7348', '#7c552d');
      else this._drawIsoPrism(ctx, room, dr.x, dr.y, dr.w, dr.h, liftZ, doorH, '#cbd5e1', '#94a3b8', '#64748b', '#475569');
      const handle = this.worldToScreen(dr.x + dr.w + 1, dr.y + dr.h * 0.72, room, liftZ + doorH * 0.48);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(handle.x, handle.y, 2.2, 0, Math.PI * 2); ctx.fill();
    }

    for (const rd of room.rollerDoors || []) {
      this._drawIsoPrism(ctx, room, rd.x, rd.y, rd.w, rd.h, 0, wallH, '#f1f5f9', '#cbd5e1', '#94a3b8', '#64748b');
      for (let zSlat = 6; zSlat < wallH - 2; zSlat += 6) {
        const pA = this.worldToScreen(rd.x, rd.y + 2, room, zSlat);
        const pB = this.worldToScreen(rd.x, rd.y + rd.h - 2, room, zSlat);
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pA.x, pA.y); ctx.lineTo(pB.x, pB.y); ctx.stroke();
      }
    }

    if (room.id === 'press_hall' && equipmentList.some((e) => e.id === 'shear_device')) {
      this._drawIsoPrism(ctx, room, 188, 246, 5, 26, 18, 22, '#38bdf8', '#0284c7', '#0f172a', '#0f172a');
    }

    if (typeof this._renderFloor1Full3D === 'function' && (
      room.id === 'floor1_corridor' ||
      room.id === 'floor1_suite' ||
      room.id === 'floor1_nails' ||
      room.id === 'floor1_openspace' ||
      room.id === 'floor1_gym_office' ||
      room.id === 'core_opening'
    )) {
      this._renderFloor1Full3D(ctx, room, x0, y0, x1, y1, wallH, hoveredItem);
    }

    if (room.isMultiSuite && Array.isArray(room.suiteParts)) {
      for (const sp of room.suiteParts) {
        this._drawIsoPrism(ctx, room, sp.x, sp.y, sp.w, sp.h, 0, 6, sp.color || '#475569', '#334155', '#1e293b', 'rgba(255,255,255,0.45)', 0.65);
        const lp = this.worldToScreen(sp.x + sp.w * 0.5, sp.y + sp.h * 0.5, room, 10);
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.font = 'bold 9.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(sp.name, lp.x, lp.y);
        ctx.restore();
      }
    }

    if (room.stairs) {
      const s = room.stairs;
      const steps = 6;
      const stepW = s.w / steps;
      for (let i = 0; i < steps; i++) {
        const sh = 4 + (steps - i) * 3.5;
        this._drawIsoPrism(ctx, room, s.x + i * stepW, s.y, stepW - 1, s.h, 0, sh, '#475569', '#334155', '#1e293b');
      }
      const lp = this.worldToScreen(s.x + s.w * 0.5, s.y - 12, room, 24);
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Лестница (1 этаж)', lp.x, lp.y);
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

    const isLeftCorner = room.isoCorner === 'bottom_left';
    const drawables = [];
    if (room.id !== 'floor1_corridor') {
      (room.walls || []).forEach((w, idx) => {
        const mx = (w.x1 + w.x2) * 0.5;
        const my = (w.y1 + w.y2) * 0.5;
        let depthKey = isLeftCorner ? (my - mx) : (mx + my);
        if (room.id === 'sample_prep' && Math.abs(w.y1 - w.y2) < 14 && my <= 362) {
          depthKey -= 45;
        }
        if (typeof w.depthBias === 'number') depthKey += w.depthBias;
        drawables.push({ kind: 'wall', depthKey, data: { ...w, _idx: idx } });
      });
    }
    for (const eq of equipmentList) {
      const mx = eq.x + eq.w * 0.5;
      const my = eq.y + eq.h * 0.5;
      let depthKey = isLeftCorner ? (my - mx) : (mx + my);
      if (typeof eq.depthBias === 'number') depthKey += eq.depthBias;
      drawables.push({ kind: 'eq', depthKey, data: eq });
    }
    if (!room.isBasketballCourt) {
      for (const npc of staffList) {
        const depthKey = isLeftCorner ? (npc.y - npc.x) : (npc.x + npc.y);
        drawables.push({ kind: 'npc', depthKey, data: npc });
      }
    }
    drawables.sort((a, b) => a.depthKey - b.depthKey);

    for (const item of drawables) {
      const isHovered = hoveredItem && hoveredItem.id === item.data.id;
      if (item.kind === 'wall') {
        const w = item.data;
        const wx = Math.min(w.x1, w.x2);
        const wy = Math.min(w.y1, w.y2);
        const ww = (Math.abs(w.x2 - w.x1) >= Math.abs(w.y2 - w.y1)) ? Math.max(12, Math.abs(w.x2 - w.x1)) : (w.thickness || 7);
        const wh = (Math.abs(w.y2 - w.y1) > Math.abs(w.x2 - w.x1)) ? Math.max(12, Math.abs(w.y2 - w.y1)) : (w.thickness || 7);
        const isBehindRacks = Boolean(w.behindRacks) || (room.id === 'sample_prep' && wy >= 640);
        if (isBehindRacks) {
          this._drawIsoPrism(ctx, room, wx, wy, ww, wh, 0, 26, 'rgba(226, 232, 240, 0.25)', 'rgba(148, 163, 184, 0.2)', 'rgba(100, 116, 139, 0.2)', 'rgba(203, 213, 225, 0.35)', 0.22);
        } else {
          if (isFloor1Iso) this._drawIsoPrism(ctx, room, wx, wy, ww, wh, 0, 46, '#f3eadc', '#cbb799', '#b8a182', 'rgba(30,58,138,0.25)', 1);
          else this._drawIsoPrism(ctx, room, wx, wy, ww, wh, 0, 50, '#cbd5e1', '#64748b', '#475569', '#334155', 1);
        }
      } else if (item.kind === 'eq') this._drawIsoEquipment3D(ctx, room, item.data, isHovered);
      else this._drawIsoAvatar3D(ctx, room, item.data, isHovered);
    }

    if (room.isBasketballCourt) {
      const mode = room.sportMode || 'basketball';
      const dim = Boolean(room._hallDim);
      const cxCourt = (x0 + x1) * 0.5;
      const cyCourt = (y0 + y1) * 0.5;
      const courtTopCol = dim ? '#343a46' : (mode === 'futsal' ? '#2e7d5b' : (mode === 'fitness' ? '#3f6212' : '#c88a4b'));
      this._drawIsoPrism(ctx, room, x0 + 24, y0 + 20, (x1 - x0) - 48, (y1 - y0) - 40, 0, 3, courtTopCol, dim ? '#2b3444' : '#475569', dim ? '#1f2735' : '#334155', 'rgba(255,255,255,0.22)');

      const cMinX = x0 + 48, cMaxX = x1 - 48;
      const cMinY = y0 + 40, cMaxY = y1 - 40;
      const cMidX = (cMinX + cMaxX) * 0.5;
      const cMidY = (cMinY + cMaxY) * 0.5;

      // --- Визуал спортзала: паркет, заливка зон, трибуны, баннеры, кольца с сеткой ---
      if (mode === 'basketball' && !dim) {
        for (let row = 0; row < 12; row++) {
          const yA = cMinY + (cMaxY - cMinY) * (row / 12);
          const yB = cMinY + (cMaxY - cMinY) * ((row + 1) / 12);
          const q0 = this.worldToScreen(cMinX, yA, room, 3.2);
          const q1 = this.worldToScreen(cMaxX, yA, room, 3.2);
          const q2 = this.worldToScreen(cMaxX, yB, room, 3.2);
          const q3 = this.worldToScreen(cMinX, yB, room, 3.2);
          ctx.fillStyle = row % 2 ? 'rgba(255,214,150,0.10)' : 'rgba(90,48,16,0.12)';
          ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.lineTo(q2.x, q2.y); ctx.lineTo(q3.x, q3.y); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.beginPath();
        for (let k = 0; k <= 24; k++) {
          const ang = (k / 24) * Math.PI * 2;
          const pt = this.worldToScreen(cMidX + Math.cos(ang) * 46, cMidY + Math.sin(ang) * 46, room, 3.3);
          if (k === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath(); ctx.fill();
        const ctr = this.worldToScreen(cMidX, cMidY, room, 3.4);
        ctx.save();
        ctx.translate(ctr.x, ctr.y); ctx.scale(1, 0.62); ctx.rotate(-0.58);
        ctx.font = '800 13px "Inter","Segoe UI",sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.30)';
        ctx.fillText('LAB-TWIN ARENA', 0, 0);
        ctx.restore();
      }

      // Трибуны с болельщиками вдоль верхней кромки
      const audienceCols = ['#ef4444', '#f59e0b', '#22d3ee', '#a78bfa', '#34d399', '#f472b6'];
      {
        const bx = x0 + 250, bw = (x1 - x0) - 500, by = y0 + 4;
        for (let r = 0; r < 4; r++) {
          this._drawIsoPrism(ctx, room, bx, by + r * 7, bw, 7, 3, 4 + r * 5, r % 2 ? '#334155' : '#3f4b61', '#1e293b', '#0f172a', 'rgba(255,255,255,0.15)', 0.98);
          if (dim) continue;
          for (let sx = bx + 14; sx < bx + bw - 8; sx += 24) {
            const bobY = Math.sin(this.t * 2.2 + sx * 0.05 + r) * 0.9;
            const pp = this.worldToScreen(sx, by + r * 7 + 3, room, 7 + r * 5 + 8 + bobY);
            ctx.fillStyle = audienceCols[(Math.floor(sx * 0.37 + r * 7) % audienceCols.length + audienceCols.length) % audienceCols.length];
            ctx.beginPath(); ctx.arc(pp.x, pp.y, 3.1, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f1c29b';
            ctx.beginPath(); ctx.arc(pp.x, pp.y - 4, 2.3, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      // Баннеры команд на задней стене
      const drawBanner3D = (wx, wy, w, h, text, col) => {
        this._drawIsoPrism(ctx, room, wx, wy, w, 4, 34, h, col, '#1e293b', '#0f172a', 'rgba(255,255,255,0.3)', 0.96);
        const bp = this.worldToScreen(wx + w / 2, wy + 2, room, 34 + h / 2);
        ctx.save();
        ctx.font = '800 9px "Inter","Segoe UI",sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(text, bp.x, bp.y + 3);
        ctx.restore();
      };
      drawBanner3D(x0 + 70, y0 + 2, 120, 30, 'ГЕОТЕХНИКА', '#0369a1');
      drawBanner3D(x1 - 190, y0 + 2, 120, 30, 'АНАЛИТИКА', '#c2410c');

      const drawHoop3D = (hx, hy, side) => {
        this._drawIsoPrism(ctx, room, hx, hy - 6, 8, 12, 3, 56, '#cbd5e1', '#94a3b8', '#64748b', '#475569', 0.98);
        const bb = this.worldToScreen(hx + 4, hy, room, 62);
        ctx.save();
        ctx.fillStyle = 'rgba(248,250,252,0.95)';
        ctx.strokeStyle = '#c2410c'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.rect(bb.x - 16, bb.y - 16, 32, 22); ctx.fill(); ctx.stroke();
        ctx.strokeRect(bb.x - 6, bb.y - 9, 12, 9);
        const rim = this.worldToScreen(hx + (side > 0 ? 26 : -26), hy, room, 56);
        ctx.strokeStyle = '#f97316'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.ellipse(rim.x, rim.y, 11, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(226,232,240,0.75)'; ctx.lineWidth = 1;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath(); ctx.moveTo(rim.x + i * 5, rim.y + 2); ctx.lineTo(rim.x + i * 3, rim.y + 13); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(rim.x - 7, rim.y + 12); ctx.lineTo(rim.x + 7, rim.y + 12); ctx.stroke();
        ctx.restore();
      };
      if (mode === 'basketball') {
        drawHoop3D(cMinX + 4, cMidY, 1);
        drawHoop3D(cMaxX - 12, cMidY, -1);
      }

      const drawLine3D = (ax, ay, bx, by, col = 'rgba(255,255,255,0.9)', lw = 2.2) => {
        const pA = this.worldToScreen(ax, ay, room, 3.5);
        const pB = this.worldToScreen(bx, by, room, 3.5);
        ctx.save();
        ctx.strokeStyle = dim ? 'rgba(255,255,255,0.16)' : col;
        ctx.lineWidth = lw;
        ctx.beginPath(); ctx.moveTo(pA.x, pA.y); ctx.lineTo(pB.x, pB.y); ctx.stroke();
        ctx.restore();
      };

      drawLine3D(cMinX, cMinY, cMaxX, cMinY);
      drawLine3D(cMaxX, cMinY, cMaxX, cMaxY);
      drawLine3D(cMaxX, cMaxY, cMinX, cMaxY);
      drawLine3D(cMinX, cMaxY, cMinX, cMinY);
      drawLine3D(cMidX, cMinY, cMidX, cMaxY);

      if (mode === 'basketball') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let k = 0; k <= 32; k++) {
          const ang = (k / 32) * Math.PI * 2;
          const pt = this.worldToScreen(cMidX + Math.cos(ang) * 46, cMidY + Math.sin(ang) * 46, room, 3.5);
          if (k === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath(); ctx.stroke();
        ctx.restore();

        drawLine3D(cMinX + 105, cMidY - 52, cMinX + 105, cMidY + 52);
        drawLine3D(cMinX, cMidY - 52, cMinX + 105, cMidY - 52);
        drawLine3D(cMinX, cMidY + 52, cMinX + 105, cMidY + 52);
        drawLine3D(cMaxX - 105, cMidY - 52, cMaxX - 105, cMidY + 52);
        drawLine3D(cMaxX - 105, cMidY - 52, cMaxX, cMidY - 52);
        drawLine3D(cMaxX - 105, cMidY + 52, cMaxX, cMidY + 52);

      } else if (mode === 'volleyball') {
        drawLine3D(cMidX - 95, cMinY, cMidX - 95, cMaxY, 'rgba(255,255,255,0.75)', 1.8);
        drawLine3D(cMidX + 95, cMinY, cMidX + 95, cMaxY, 'rgba(255,255,255,0.75)', 1.8);

        this._drawIsoPrism(ctx, room, cMidX - 4, cMinY - 12, 8, 8, 3, 44, '#334155', '#1e293b', '#0f172a');
        this._drawIsoPrism(ctx, room, cMidX - 4, cMaxY + 4, 8, 8, 3, 44, '#334155', '#1e293b', '#0f172a');
        this._drawIsoPrism(ctx, room, cMidX - 2, cMinY - 8, 4, (cMaxY - cMinY) + 16, 24, 20, 'rgba(248,250,252,0.55)', 'rgba(203,213,225,0.45)', 'rgba(148,163,184,0.45)', '#f8fafc', 0.78);
      } else if (mode === 'futsal') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let k = 0; k <= 32; k++) {
          const ang = (k / 32) * Math.PI * 2;
          const pt = this.worldToScreen(cMidX + Math.cos(ang) * 44, cMidY + Math.sin(ang) * 44, room, 3.5);
          if (k === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath(); ctx.stroke();
        ctx.restore();

        drawLine3D(cMinX + 75, cMidY - 72, cMinX + 75, cMidY + 72);
        drawLine3D(cMinX, cMidY - 72, cMinX + 75, cMidY - 72);
        drawLine3D(cMinX, cMidY + 72, cMinX + 75, cMidY + 72);
        drawLine3D(cMaxX - 75, cMidY - 72, cMaxX - 75, cMidY + 72);
        drawLine3D(cMaxX - 75, cMidY - 72, cMaxX, cMidY - 72);
        drawLine3D(cMaxX - 75, cMidY + 72, cMaxX, cMidY + 72);

        this._drawIsoPrism(ctx, room, cMinX - 18, cMidY - 36, 22, 72, 3, 28, 'rgba(248,250,252,0.25)', '#cbd5e1', '#94a3b8', '#f8fafc', 0.85);
        this._drawIsoPrism(ctx, room, cMaxX - 4, cMidY - 36, 22, 72, 3, 28, 'rgba(248,250,252,0.25)', '#cbd5e1', '#94a3b8', '#f8fafc', 0.85);
      } else if (mode === 'fitness' && !dim) {
        // Йога / ОФП: коврики, блоки и лёгкие снаряды
        const mats = [
          [250, 200, '#7c3aed'], [340, 200, '#0ea5e9'], [430, 200, '#7c3aed'],
          [250, 340, '#0ea5e9'], [340, 340, '#7c3aed'], [430, 340, '#0ea5e9'],
          [250, 480, '#7c3aed'], [340, 480, '#0ea5e9'], [430, 480, '#7c3aed']
        ];
        for (const [mx, my, col] of mats) {
          this._drawIsoPrism(ctx, room, mx, my, 58, 30, 3, 2, col, '#4c1d95', '#312e81', 'rgba(255,255,255,0.55)', 0.9);
          this._drawIsoPrism(ctx, room, mx + 6, my + 5, 16, 12, 5, 8, '#f8fafc', '#cbd5e1', '#94a3b8', '#64748b', 0.95);
        }
        // Гантельный ряд и мячи
        this._drawIsoPrism(ctx, room, 560, 180, 90, 34, 3, 16, '#1e293b', '#0f172a', '#334155', '#64748b', 0.96);
        for (let i = 0; i < 4; i++) {
          this._drawIsoPrism(ctx, room, 568 + i * 20, 186, 12, 20, 19, 8, '#22d3ee', '#0284c7', '#0369a1', null, 0.95);
        }
        for (const [bx, by] of [[590, 330], [620, 420], [585, 500]]) {
          this._drawIsoPrism(ctx, room, bx, by, 24, 24, 3, 18, '#f97316', '#c2410c', '#9a3412', '#7c2d12', 0.95);
        }
        const yp = this.worldToScreen(360, 120, room, 30);
        ctx.save();
        ctx.font = '800 11px "Inter","Segoe UI",sans-serif';
        ctx.fillStyle = 'rgba(167,139,250,0.95)';
        ctx.textAlign = 'center';
        ctx.fillText('ЙОГА • ОФП • STRETCH', yp.x, yp.y);
        ctx.restore();
      }

      const isVolley = mode === 'volleyball';
      const perTeam = isVolley ? 6 : 5;
      const tPhase = this.t * 1.4;
      const ballObj = room._ball || { x: (x0 + x1) * 0.5, y: (y0 + y1) * 0.5, z: 0 };

      for (let t = 0; t < ((dim || mode === 'fitness') ? 0 : 2); t++) {
        const isBlue = t === 0;
        const shirtCol = isBlue ? '#0284c7' : '#ea580c';
        const pantsCol = isBlue ? '#1e3a8a' : '#7c2d12';
        for (let idx = 0; idx < perTeam; idx++) {
          const fracX = isBlue
            ? 0.22 + (idx % 3) * 0.1 + Math.sin(tPhase + idx * 1.3) * 0.05
            : 0.78 - (idx % 3) * 0.1 + Math.cos(tPhase + idx * 1.1) * 0.05;
          const fracY = 0.22 + ((idx * 0.17 + t * 0.08) % 0.58) + Math.sin(tPhase * 0.8 + idx) * 0.05;
          const wx = x0 + 90 + Math.max(0.1, Math.min(0.9, fracX)) * ((x1 - x0) - 140);
          const wy = y0 + 42 + Math.max(0.1, Math.min(0.9, fracY)) * ((y1 - y0) - 84);
          const p = this.worldToScreen(wx, wy, room, 4);

          const stride = Math.sin(tPhase * 3.5 + idx);
          const bob = Math.abs(Math.cos(tPhase * 3.5 + idx)) * 2.2;
          const footY = p.y;
          const hipY = p.y - 13 - bob;
          const shY = p.y - 26 - bob;
          const headY = p.y - 36 - bob;

          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
          ctx.beginPath();
          ctx.ellipse(p.x + 2, footY + 1, 13, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = pantsCol;
          ctx.lineWidth = 4.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x - 4, hipY);
          ctx.lineTo(p.x - 4 - stride * 5, footY);
          ctx.moveTo(p.x + 4, hipY);
          ctx.lineTo(p.x + 4 + stride * 5, footY);
          ctx.stroke();

          ctx.fillStyle = shirtCol;
          this.roundRect(ctx, p.x - 10, shY - 2, 20, 13, 5, true, false);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.3;
          this.roundRect(ctx, p.x - 10, shY - 2, 20, 13, 5, false, true);

          ctx.strokeStyle = shirtCol;
          ctx.lineWidth = 3.8;
          ctx.beginPath();
          ctx.moveTo(p.x - 9, shY + 2);
          ctx.lineTo(p.x - 12 + stride * 4, shY + 8 - stride * 2);
          ctx.moveTo(p.x + 9, shY + 2);
          ctx.lineTo(p.x + 12 - stride * 4, shY + 8 + stride * 2);
          ctx.stroke();

          ctx.fillStyle = '#f1c29b';
          ctx.beginPath();
          ctx.arc(p.x, headY, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.arc(p.x, headY - 1.5, 7, Math.PI * 0.95, Math.PI * 2.05);
          ctx.fill();
          ctx.restore();
        }
      }

      if (ballObj && ballObj.visible !== false && !dim && mode !== 'fitness') {
        const bClampX = Math.max(x0 + 50, Math.min(x1 - 50, ballObj.x || (x0 + x1) * 0.5));
        const bClampY = Math.max(y0 + 40, Math.min(y1 - 40, ballObj.y || (y0 + y1) * 0.5));
        const bSh = this.worldToScreen(bClampX, bClampY, room, 4);
        const bPos = this.worldToScreen(bClampX, bClampY, room, 4 + (ballObj.z || 0));
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.beginPath();
        ctx.ellipse(bSh.x, bSh.y, 7.5, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ballObj.color || '#f97316';
        ctx.beginPath();
        ctx.arc(bPos.x, bPos.y, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }

      if (room._score && !dim && mode !== 'fitness') {
        const modeTitles = {
          basketball: 'БАСКЕТБОЛ 5×5',
          volleyball: 'ВОЛЕЙБОЛ 6×6',
          futsal: 'МИНИ-ФУТБОЛ 5×5',
          fitness: 'ОФП И ФУНКЦИОНАЛ'
        };
        const sb = mode === 'fitness'
          ? 'ОФП И ФУНКЦИОНАЛ • КРУГОВЫЕ СТАНЦИИ'
          : `${modeTitles[mode] || 'СПОРТЗАЛ'}:  СИНИЕ ${room._score.blue}  :  ${room._score.orange} ОРАНЖЕВЫЕ`;
        ctx.font = 'bold 12px sans-serif';
        const sbW = ctx.measureText(sb).width + 24;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        this.roundRect(ctx, width * 0.5 - sbW * 0.5, 44, sbW, 24, 6, true, false);
        ctx.fillStyle = '#facc15';
        ctx.textAlign = 'center';
        ctx.fillText(sb, width * 0.5, 60);
      }

      // Персонаж игрока в спортзале рисуется поверх покрытия (в список drawables зал не попадает)
      if (!dim) {
        for (const npc of staffList) {
          if (npc._isPlayer) this._drawIsoAvatar3D(ctx, room, npc, false);
        }
      }

      if (dim) {
        // Потушенный зал: тёмная заливка площадки и подпись
        const cA = this.worldToScreen(x0 + 22, y0 + 14, room, 3.6);
        const cB = this.worldToScreen(x1 - 22, y0 + 14, room, 3.6);
        const cC = this.worldToScreen(x1 - 22, y1 - 18, room, 3.6);
        const cD = this.worldToScreen(x0 + 22, y1 - 18, room, 3.6);
        ctx.save();
        ctx.fillStyle = 'rgba(4, 8, 18, 0.66)';
        ctx.beginPath();
        ctx.moveTo(cA.x, cA.y); ctx.lineTo(cB.x, cB.y); ctx.lineTo(cC.x, cC.y); ctx.lineTo(cD.x, cD.y);
        ctx.closePath(); ctx.fill();
        const cp = this.worldToScreen(cMidX, cMidY, room, 34);
        ctx.font = '800 15px "Inter","Segoe UI",system-ui,sans-serif';
        const t1 = 'ЗАЛ ПОТУШЕН';
        const w1 = ctx.measureText(t1).width + 44;
        this.roundRect(ctx, cp.x - w1 / 2, cp.y - 24, w1, 30, 15, true, false);
        ctx.fillStyle = '#0f172a';
        ctx.fillStyle = 'rgba(9,15,30,0.92)';
        this.roundRect(ctx, cp.x - w1 / 2, cp.y - 24, w1, 30, 15, true, false);
        ctx.strokeStyle = 'rgba(148,163,184,0.45)'; ctx.lineWidth = 1;
        this.roundRect(ctx, cp.x - w1 / 2, cp.y - 24, w1, 30, 15, false, true);
        ctx.fillStyle = '#e2e8f0';
        ctx.textAlign = 'center';
        ctx.fillText(t1, cp.x, cp.y - 3);
        ctx.font = '600 11px "Inter","Segoe UI",system-ui,sans-serif';
        ctx.fillStyle = '#93a4c3';
        ctx.fillText('нет активной брони — забронируйте зал', cp.x, cp.y + 22);
        ctx.restore();
      }
    }

    for (const z of room.zones || []) {
      if (z.type !== 'restricted') continue;
      const p0 = this.worldToScreen(z.x, z.y, room, 1);
      const p1 = this.worldToScreen(z.x + z.w, z.y, room, 1);
      const p2 = this.worldToScreen(z.x + z.w, z.y + z.h, room, 1);
      const p3 = this.worldToScreen(z.x, z.y + z.h, room, 1);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.44)';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y);
      ctx.closePath(); ctx.fill();
    }

    if (this.editMode && this.routeEditStaff) {
      (room.walls || []).forEach((w, idx) => {
        const isSel = idx === this.selectedWallIndex;
        const a = this.worldToScreen(w.x1, w.y1, room, 24);
        const b = this.worldToScreen(w.x2, w.y2, room, 24);
        ctx.save();
        ctx.strokeStyle = isSel ? '#facc15' : 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = isSel ? 3 : 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.setLineDash([]);
        for (const pt of [a, b]) {
          ctx.fillStyle = isSel ? '#facc15' : '#38bdf8';
          ctx.beginPath(); ctx.arc(pt.x, pt.y, isSel ? 5.5 : 4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      });

      if (this.routeEditStaff) {
        const st = this.routeEditStaff;
        const pts = (st.waypoints || []).filter((wp) => wp.roomId === room.id);
        if (pts.length > 0) {
          ctx.save();
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          pts.forEach((wp, i) => {
            const sp = this.worldToScreen(wp.x, wp.y, room, 4);
            if (i === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          });
          ctx.stroke();
          ctx.setLineDash([]);

          pts.forEach((wp, i) => {
            const sp = this.worldToScreen(wp.x, wp.y, room, 4);
            ctx.fillStyle = '#0f172a';
            ctx.beginPath(); ctx.arc(sp.x, sp.y, 10, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#22c55e';
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(String(i + 1), sp.x, sp.y + 3.5);
          });
          ctx.restore();
        }
      }
    }

    ctx.restore();
  }

  _drawPlantItem3D(ctx, room, eq, isHovered) {
    const kind = eq.catalogKind || eq.id || '';
    if (!kind.startsWith('plant_')) return false;

    const { x, y, w, h } = eq;
    const potTop = eq.potColor || '#f3eadc';
    const potSide = '#b88958';
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;

    const pw = Math.max(16, w * 0.62);
    const ph = Math.max(16, h * 0.62);
    const px = cx - pw * 0.5;
    const py = cy - ph * 0.5;
    this._drawIsoPrism(ctx, room, px, py, pw, ph, 0, 13, potTop, potSide, '#9c7348', '#7c552d', 0.98);

    const basePt = this.worldToScreen(cx, cy, room, 13);
    ctx.save();
    if (isHovered) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 14;
    }

    if (kind.includes('palm')) {
      const topPt = this.worldToScreen(cx, cy, room, 34);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(basePt.x, basePt.y);
      ctx.lineTo(topPt.x, topPt.y);
      ctx.stroke();

      const fronds = [
        [-22, -10], [-16, -20], [0, -24], [16, -20], [22, -10], [-12, 4], [12, 4]
      ];
      for (const [fx, fy] of fronds) {
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(topPt.x, topPt.y);
        ctx.quadraticCurveTo(topPt.x + fx * 0.55, topPt.y + fy * 0.85, topPt.x + fx, topPt.y + fy);
        ctx.stroke();

        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.ellipse(topPt.x + fx * 0.72, topPt.y + fy * 0.72, 6, 3, Math.atan2(fy, fx), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind.includes('violet')) {
      const leafAngles = [-2.5, -1.8, -1.1, -0.4, 0.3, 1.0, 1.7];
      for (const a of leafAngles) {
        const lx = basePt.x + Math.cos(a) * 10;
        const ly = basePt.y - 4 + Math.sin(a) * 5;
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.ellipse(lx, ly, 5.5, 3.8, a, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const [ox, oy] of [[-4, -9], [4, -10], [0, -13]]) {
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.arc(basePt.x + ox, basePt.y + oy, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(basePt.x + ox, basePt.y + oy, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind.includes('dendrobium')) {
      const stems = [-5, 0, 5];
      for (const sx of stems) {
        const topS = this.worldToScreen(cx + sx * 0.5, cy, room, 30 + Math.abs(sx));
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(basePt.x + sx * 0.6, basePt.y);
        ctx.lineTo(topS.x, topS.y);
        ctx.stroke();

        ctx.fillStyle = '#e879f9';
        ctx.beginPath();
        ctx.arc(topS.x, topS.y - 3, 3.2, 0, Math.PI * 2);
        ctx.arc(topS.x + 2, topS.y + 3, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind.includes('monstera')) {
      const topM = this.worldToScreen(cx, cy, room, 27);
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(basePt.x, basePt.y);
      ctx.lineTo(topM.x, topM.y);
      ctx.stroke();

      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.ellipse(topM.x - 8, topM.y - 4, 8, 5, -0.4, 0, Math.PI * 2);
      ctx.ellipse(topM.x + 8, topM.y - 2, 8, 5, 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const blades = [-9, -4, 1, 6, 10];
      blades.forEach((bx, idx) => {
        const hBlade = 14 + (idx % 3) * 5;
        ctx.fillStyle = idx % 2 === 0 ? '#15803d' : '#22c55e';
        ctx.beginPath();
        ctx.moveTo(basePt.x + bx * 0.5 - 2.5, basePt.y);
        ctx.lineTo(basePt.x + bx, basePt.y - hBlade);
        ctx.lineTo(basePt.x + bx * 0.5 + 2.5, basePt.y);
        ctx.closePath();
        ctx.fill();
      });
    }

    ctx.restore();

    if (eq.name) {
      this._drawHoverLabel(ctx, room, x, y, w, h, 38, eq, isHovered);
    }
    return true;
  }

  _drawCatalogItem3D(ctx, room, eq, isHovered) {
    const kind = eq.catalogKind || eq.id || '';
    const { x, y, w, h } = eq;
    const accent = eq.color || '#1d4ed8';

    if (kind.startsWith('cat_desk_corner') || kind.includes('corner')) {
      this._drawIsoPrism(ctx, room, x, y, w, Math.max(18, h * 0.45), 0, 18, '#f3eadc', '#cbb799', '#b8a182', '#7c552d', 0.98);
      this._drawIsoPrism(ctx, room, x, y, Math.max(18, w * 0.45), h, 0, 18, '#f3eadc', '#cbb799', '#b8a182', '#7c552d', 0.98);
    } else if (kind.startsWith('cat_desk') || kind.includes('desk')) {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 18, '#f3eadc', '#cbb799', '#b8a182', '#7c552d', 0.98);
    } else if (kind.startsWith('cat_chair_roll') || kind.includes('roll')) {
      this._drawIsoPrism(ctx, room, x - 4, y - 4, Math.max(16, w + 8), Math.max(16, h + 8), 0, 3, '#475569', '#334155', '#1e293b', '#0f172a', 0.92);
      this._drawIsoPrism(ctx, room, x, y, w, h, 4, 10, '#1e293b', accent, '#0f172a', '#93c5fd', 0.98);
      this._drawIsoPrism(ctx, room, x, y + Math.max(4, h - 6), w, 6, 14, 15, accent, '#1e3a8a', '#0f172a', '#f8fafc', 0.98);
    } else if (kind.startsWith('cat_chair') || kind.includes('chair')) {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 12, '#334155', '#1e293b', '#0f172a', '#93c5fd', 0.98);
      this._drawIsoPrism(ctx, room, x, y + Math.max(4, h - 6), w, 6, 12, 15, accent, '#1e3a8a', '#0f172a', '#f8fafc', 0.98);
    } else if (kind.startsWith('cat_tower') || kind.includes('tower') || kind.includes('pc_tower')) {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 24, '#e2e8f0', '#94a3b8', '#64748b', '#1e293b', 0.98);
      this._drawIsoPrism(ctx, room, x + 3, y + 3, Math.max(4, w - 6), 4, 18, 4, '#38bdf8', '#0284c7', '#0369a1', '#0f172a', 0.98);
    } else if (kind.startsWith('cat_monitor') || kind.includes('monitor')) {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 18, '#0f172a', accent, '#1e293b', '#0f172a', 0.98);
      this._drawIsoPrism(ctx, room, x + 3, y + 2, Math.max(6, w - 6), Math.max(3, h - 4), 4, 12, '#38bdf8', '#0284c7', '#0369a1', '#e0f2fe', 0.98);
    } else if (kind.startsWith('cat_keyboard') || kind.includes('keyboard')) {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 3, '#1e293b', '#0f172a', '#334155', '#94a3b8', 0.98);
      this._drawIsoPrism(ctx, room, x + 2, y + 2, Math.max(6, w - 4), Math.max(4, h - 4), 3, 2, '#f8fafc', '#cbd5e1', '#94a3b8', '#475569', 0.98);
    } else if (kind.startsWith('cat_mouse') || kind.includes('mouse')) {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 4, '#f8fafc', '#94a3b8', '#64748b', '#1e293b', 0.98);
    } else if (kind === 'cat_cabinet') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 52, '#d6ad7e', '#9c7348', '#7c552d', '#5b3a1e', 0.98);
      this._drawIsoPrism(ctx, room, x + 3, y + 2, w / 2 - 4, 3, 26, 22, '#b88958', '#8a5c34', '#6f4726', '#5b3a1e', 0.98);
      this._drawIsoPrism(ctx, room, x + w / 2 + 1, y + 2, w / 2 - 4, 3, 26, 22, '#c49a6c', '#94663c', '#764e2b', '#5b3a1e', 0.98);
      this._drawIsoPrism(ctx, room, x + 2, y + 2, 4, 4, 28, 3, '#f8fafc', '#cbd5e1', '#94a3b8', null, 0.98);
      this._drawIsoPrism(ctx, room, x + w - 6, y + 2, 4, 4, 28, 3, '#f8fafc', '#cbd5e1', '#94a3b8', null, 0.98);
    } else if (kind === 'cat_sofa') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 10, '#0ea5e9', '#0369a1', '#075985', '#0c4a6e', 0.98);
      this._drawIsoPrism(ctx, room, x, y, w, Math.max(8, h * 0.28), 10, 18, '#38bdf8', '#0284c7', '#0369a1', '#0c4a6e', 0.98);
      this._drawIsoPrism(ctx, room, x, y, Math.max(8, w * 0.12), h, 10, 16, '#38bdf8', '#0284c7', '#0369a1', '#0c4a6e', 0.98);
      this._drawIsoPrism(ctx, room, x + w - Math.max(8, w * 0.12), y, Math.max(8, w * 0.12), h, 10, 16, '#38bdf8', '#0284c7', '#0369a1', '#0c4a6e', 0.98);
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 3, y + h * 0.3, 6, h * 0.62, 10, 8, '#7dd3fc', '#0284c7', '#0369a1', null, 0.7);
    } else if (kind === 'cat_whiteboard') {
      this._drawIsoPrism(ctx, room, x + 4, y + 5, 4, 4, 0, 34, '#475569', '#334155', '#1e293b', null, 0.98);
      this._drawIsoPrism(ctx, room, x + w - 8, y + 5, 4, 4, 0, 34, '#475569', '#334155', '#1e293b', null, 0.98);
      this._drawIsoPrism(ctx, room, x, y + 4, w, 6, 34, 26, '#f8fafc', '#cbd5e1', '#94a3b8', '#475569', 0.98);
      this._drawIsoPrism(ctx, room, x + 6, y + 5, w - 12, 2, 40, 3, '#ef4444', '#b91c1c', '#991b1b', null, 0.9);
    } else if (kind === 'cat_mfu') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 18, '#f1f5f9', '#94a3b8', '#64748b', '#1e293b', 0.98);
      this._drawIsoPrism(ctx, room, x + 4, y + 10, w - 8, Math.max(6, h - 14), 18, 10, '#334155', '#1e293b', '#0f172a', '#475569', 0.98);
      this._drawIsoPrism(ctx, room, x + w * 0.3, y - 2, w * 0.4, 6, 18, 12, '#ffffff', '#cbd5e1', '#94a3b8', '#64748b', 0.98);
      this._drawIsoPrism(ctx, room, x + 5, y + h - 4, w - 10, 3, 0, 6, '#e2e8f0', '#cbd5e1', '#94a3b8', null, 0.9);
    } else if (kind === 'cat_cooler') {
      this._drawIsoPrism(ctx, room, x + 3, y + 8, w - 6, h - 8, 0, 26, '#e2e8f0', '#94a3b8', '#64748b', '#475569', 0.98);
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 6, y + 2, 12, 12, 26, 18, 'rgba(125,211,252,0.85)', '#38bdf8', '#0284c7', '#0369a1', 0.95);
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 4, y + h - 12, 8, 4, 4, 4, '#38bdf8', '#0284c7', '#0369a1', null, 0.95);
    } else if (kind === 'cat_lamp') {
      this._drawIsoPrism(ctx, room, x + 2, y + 2, w - 4, h - 4, 0, 3, '#334155', '#1e293b', '#0f172a', null, 0.98);
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 1.5, y + h * 0.5 - 1.5, 3, 3, 3, 18, '#94a3b8', '#64748b', '#475569', null, 0.98);
      this._drawIsoPrism(ctx, room, x + w * 0.25, y + h * 0.25, w * 0.5, h * 0.5, 21, 8, '#fde68a', '#fbbf24', '#f59e0b', '#b45309', 0.98);
    } else {
      return false;
    }

    if (eq.name) {
      this._drawHoverLabel(ctx, room, x, y, w, h, 34, eq, isHovered);
    }
    return true;
  }

  _drawIsoEquipment3D(ctx, room, eq, isHovered) {
    const { x, y, w, h, id } = eq;
    const rot = ((eq.rot || 0) % 360 + 360) % 360;
    const isRot90 = rot === 90 || rot === 270;

    ctx.save();
    if (isHovered) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 18;
    }

    if (this._drawPlantItem3D(ctx, room, eq, isHovered) || this._drawCatalogItem3D(ctx, room, eq, isHovered)) {
      ctx.restore();
      return;
    }

    let labelZ = 40;
    if (id === 'saw_3') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 22, '#cbd5e1', '#475569', '#334155');
      this._drawIsoPrism(ctx, room, x + 4, y + 6, w - 8, 8, 22, 16, '#94a3b8', '#475569', '#334155');
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 4, y + 10, 8, Math.max(14, h - 20), 24, 34, '#e2e8f0', '#22c55e', '#15803d');
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 8, y + h * 0.5 - 6, 16, 12, 34, 10, '#38bdf8', '#0284c7', '#0369a1');
      labelZ = 62;
    } else if (id === 'saw_1' || id === 'saw_2') {
      const isBig = id === 'saw_2';
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 18, '#e2e8f0', '#64748b', '#475569');
      this._drawIsoPrism(ctx, room, x + 3, y + 4, w - 6, Math.max(10, h - 8), 18, 8, '#cbd5e1', '#475569', '#334155');
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 3, y + 8, 6, Math.max(12, h - 16), 26, isBig ? 24 : 20, '#f8fafc', '#16a34a', '#15803d');
      this._drawIsoPrism(ctx, room, x + 5, y + h * 0.5 - 5, Math.max(8, w - 10), 10, 26, 8, '#38bdf8', '#0284c7', '#0369a1');
      labelZ = 52;
    } else if (id === 'auto_grinder') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 22, '#e2e8f0', '#64748b', '#475569');
      this._drawIsoPrism(ctx, room, x + 6, y + 6, w - 12, h - 12, 22, 16, 'rgba(186,230,253,0.65)', '#0f766e', '#115e59');
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 7, y + h * 0.5 - 7, 14, 14, 24, 12, '#f1f5f9', '#94a3b8', '#475569');
      this._drawIsoPrism(ctx, room, x + 4, y + 4, w - 8, h - 8, 38, 6, '#14b8a6', '#0f766e', '#115e59');
      labelZ = 52;
    } else if (id === 'grinder_2') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 20, '#cbd5e1', '#475569', '#334155');
      this._drawIsoPrism(ctx, room, x + 6, y + 5, 10, Math.max(10, h - 10), 20, 14, '#38bdf8', '#0f766e', '#115e59');
      this._drawIsoPrism(ctx, room, x + w - 16, y + 5, 10, Math.max(10, h - 10), 20, 14, '#38bdf8', '#0f766e', '#115e59');
      labelZ = 42;
    } else if (id === 'crusher_1' || id === 'crusher_2') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 22, '#94a3b8', '#475569', '#334155');
      this._drawIsoPrism(ctx, room, x + 4, y + 4, Math.max(10, w - 8), Math.max(10, h - 8), 22, 14, '#cbd5e1', '#64748b', '#475569');
      this._drawIsoPrism(ctx, room, x + 8, y + 8, Math.max(6, w - 16), Math.max(6, h - 16), 36, 6, '#0f172a', '#334155', '#1e293b');
      labelZ = 50;
    } else if (id === 'vibro_table') {
      this._drawIsoPrism(ctx, room, x + 3, y + 3, Math.max(12, w - 6), Math.max(12, h - 6), 0, 14, '#cbd5e1', '#475569', '#334155');
      this._drawIsoPrism(ctx, room, x, y, w, h, 14, 6, '#f8fafc', '#94a3b8', '#64748b');
      labelZ = 30;
    } else if (id === 'cryo_chamber') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 44, '#e0f2fe', '#0284c7', '#0369a1');
      this._drawIsoPrism(ctx, room, x + 5, y + 6, Math.max(10, w - 10), Math.max(10, h - 12), 10, 28, '#bae6fd', '#38bdf8', '#0284c7');
      this._drawIsoPrism(ctx, room, x + w - 10, y + h * 0.5 - 5, 5, 10, 44, 6, '#38bdf8', '#0ea5e9', '#0369a1');
      labelZ = 56;
    } else if (id === 'drying_oven_1' || id === 'drying_oven_2') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 34, '#ffedd5', '#ea580c', '#c2410c');
      this._drawIsoPrism(ctx, room, x + 5, y + 6, Math.max(10, w - 10), Math.max(10, h - 12), 8, 20, '#fed7aa', '#f97316', '#ea580c');
      this._drawIsoPrism(ctx, room, x + 6, y + 4, 8, 5, 34, 4, '#ef4444', '#dc2626', '#991b1b');
      labelZ = 46;
    } else if (id === 'climate_chamber') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 46, '#f0f9ff', '#0284c7', '#0369a1');
      this._drawIsoPrism(ctx, room, x + 10, y + 8, Math.max(20, w * 0.42), Math.max(14, h - 16), 12, 26, 'rgba(186,230,253,0.72)', '#38bdf8', '#0284c7');
      this._drawIsoPrism(ctx, room, x + w * 0.54, y + 8, Math.max(20, w * 0.38), Math.max(14, h - 16), 12, 26, '#e0f2fe', '#0ea5e9', '#0369a1');
      labelZ = 58;
    } else if (id === 'mix_station') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 22, '#f3e8ff', '#7e22ce', '#6b21a8');
      this._drawIsoPrism(ctx, room, x + 10, y + 10, Math.max(18, w * 0.28), Math.max(16, h - 20), 22, 10, '#f8fafc', '#cbd5e1', '#94a3b8');
      this._drawIsoPrism(ctx, room, x + w * 0.44, y + 10, Math.max(20, w * 0.44), Math.max(16, h - 20), 22, 16, '#e9d5ff', '#a855f7', '#7e22ce');
      labelZ = 48;
    } else if (id === 'radio_microscope') {
      this._drawIsoPrism(ctx, room, x + 8, y + 8, w - 16, h - 16, 0, 14, '#cbd5e1', '#64748b', '#475569');
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 24, y + h * 0.5 - 24, 48, 48, 14, 58, '#f8fafc', '#94a3b8', '#475569');
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 32, y + h * 0.5 - 32, 64, 64, 72, 14, '#38bdf8', '#0284c7', '#0369a1');
      labelZ = 102;
    } else if (id === 'press_italy') {
      const mainW = Math.round(w * 0.66);
      this._drawIsoPrism(ctx, room, x, y, mainW, h, 0, 14, '#2563eb', '#1e3a8a', '#172554');
      for (const cx of [x + 6, x + mainW - 12]) {
        for (const cy of [y + 8, y + h - 14]) {
          this._drawIsoPrism(ctx, room, cx, cy, 6, 6, 14, 44, '#f8fafc', '#94a3b8', '#475569');
        }
      }
      this._drawIsoPrism(ctx, room, x + mainW * 0.5 - 7, y + h * 0.5 - 7, 14, 14, 14, 22, '#d6d3d1', '#78716c', '#57534e');
      this._drawIsoPrism(ctx, room, x, y, mainW, h, 56, 12, '#3b82f6', '#1d4ed8', '#1e3a8a');
      this._drawIsoPrism(ctx, room, x + mainW + 4, y + 6, w - mainW - 4, h - 12, 0, 48, '#f8fafc', '#cbd5e1', '#94a3b8');
      labelZ = 72;
    } else if (id === 'press_russia') {
      const mainH = isRot90 ? Math.round(h * 0.68) : h;
      const mainW = isRot90 ? w : Math.round(w * 0.68);
      this._drawIsoPrism(ctx, room, x, y, mainW, mainH, 0, 16, '#1d4ed8', '#1e3a8a', '#172554');
      for (const cx of [x + 8, x + mainW - 15]) {
        for (const cy of [y + 8, y + mainH - 15]) {
          this._drawIsoPrism(ctx, room, cx, cy, 7, 7, 16, 48, '#cbd5e1', '#64748b', '#334155');
        }
      }
      this._drawIsoPrism(ctx, room, x + mainW * 0.5 - 8, y + mainH * 0.5 - 8, 16, 16, 16, 24, '#d6d3d1', '#78716c', '#44403c');
      this._drawIsoPrism(ctx, room, x - 2, y - 2, mainW + 4, mainH + 4, 62, 14, '#cbd5e1', '#94a3b8', '#475569');
      if (isRot90) {
        this._drawIsoPrism(ctx, room, x + 8, y + mainH + 4, w - 16, h - mainH - 4, 0, 52, '#f1f5f9', '#94a3b8', '#64748b');
      } else {
        this._drawIsoPrism(ctx, room, x + mainW + 4, y + 6, w - mainW - 4, h - 12, 0, 52, '#f1f5f9', '#94a3b8', '#64748b');
      }
      labelZ = 80;
    } else if (id === 'press_china') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 14, '#e2e8f0', '#16a34a', '#15803d');
      for (const cx of [x + 8, x + w - 14]) {
        for (const cy of [y + 10, y + h - 16]) {
          this._drawIsoPrism(ctx, room, cx, cy, 6, 6, 14, 42, '#f8fafc', '#94a3b8', '#475569');
        }
      }
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 10, y + h * 0.5 - 10, 20, 20, 22, 14, '#f87171', '#ef4444', '#b91c1c');
      this._drawIsoPrism(ctx, room, x, y, w, h, 54, 10, '#cbd5e1', '#64748b', '#475569');
      labelZ = 68;
    } else if (id === 'txt_stand') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 14, '#e7decb', '#a8a29e', '#78716c');
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 16, y + h * 0.5 - 16, 32, 32, 14, 38, 'rgba(125,211,252,0.55)', 'rgba(56,189,248,0.42)', 'rgba(2,132,199,0.5)', '#38bdf8');
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 7, y + h * 0.5 - 7, 14, 14, 18, 24, '#d6d3d1', '#78716c', '#57534e');
      this._drawIsoPrism(ctx, room, x, y, w, h, 52, 10, '#e7decb', '#78716c', '#57534e');
      labelZ = 66;
    } else if (id === 'press_deform') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 14, '#1d4ed8', '#1e3a8a', '#172554');
      for (const cx of [x + 7, x + w - 13]) {
        for (const cy of [y + 7, y + h - 13]) {
          this._drawIsoPrism(ctx, room, cx, cy, 6, 6, 14, 44, '#f8fafc', '#94a3b8', '#475569');
        }
      }
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 7, y + h * 0.5 - 7, 14, 14, 14, 24, '#d6d3d1', '#78716c', '#44403c');
      this._drawIsoPrism(ctx, room, x - 1, y - 1, w + 2, h + 2, 58, 12, '#cbd5e1', '#94a3b8', '#475569');
      labelZ = 74;
    } else if (id === 'shear_device') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 16, '#f1f5f9', '#cbd5e1', '#94a3b8');
      this._drawIsoPrism(ctx, room, x + 6, y + 10, w - 12, h - 20, 16, 6, '#2563eb', '#1d4ed8', '#1e3a8a');
      for (const cy of [y + 16, y + h - 22]) {
        this._drawIsoPrism(ctx, room, x + 8, cy, 4, 4, 22, 18, '#f8fafc', '#cbd5e1', '#94a3b8');
        this._drawIsoPrism(ctx, room, x + w - 12, cy, 4, 4, 22, 18, '#f8fafc', '#cbd5e1', '#94a3b8');
      }
      this._drawIsoPrism(ctx, room, x + 12, y + h * 0.5 - 10, w - 24, 20, 22, 10, '#38bdf8', '#0284c7', '#0369a1');
      this._drawIsoPrism(ctx, room, x + 6, y + 10, w - 12, h - 20, 40, 5, '#2563eb', '#1d4ed8', '#1e3a8a');
      labelZ = 50;
    } else if (id === 'vp_vs_stand') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 22, '#f8fafc', '#cbd5e1', '#94a3b8');
      this._drawIsoPrism(ctx, room, x + 8, y + 12, w - 16, 14, 22, 10, '#38bdf8', '#0284c7', '#0369a1');
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 7, y + h * 0.5, 14, 22, 22, 12, '#a8a29e', '#78716c', '#57534e');
      labelZ = 38;
    } else if (id === 'mini_drill') {
      const sq = Math.min(w, h);
      this._drawIsoPrism(ctx, room, x, y, sq, sq, 0, 10, '#475569', '#334155', '#1e293b');
      this._drawIsoPrism(ctx, room, x + 8, y + 8, 10, 10, 10, 32, '#0284c7', '#0369a1', '#1e3a8a');
      this._drawIsoPrism(ctx, room, x + 6, y + 6, sq - 12, sq - 12, 42, 10, '#38bdf8', '#0284c7', '#0369a1');
      labelZ = 56;
    } else if (id.startsWith('sink')) {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 20, '#e0f2fe', '#0284c7', '#0369a1');
      this._drawIsoPrism(ctx, room, x + 6, y + 6, Math.max(8, w - 12), Math.max(8, h - 12), 18, 4, '#0369a1', '#0284c7', '#075985');
      this._drawIsoPrism(ctx, room, x + w * 0.5 - 3, y + 4, 6, 6, 22, 8, '#f8fafc', '#cbd5e1', '#94a3b8');
      labelZ = 34;
    } else if (id === 'rack_press' || id.startsWith('rack_')) {
      for (const zShelf of [4, 22, 40]) {
        this._drawIsoPrism(ctx, room, x, y, w, h, zShelf, 4, '#cbd5e1', '#64748b', '#475569');
        if (zShelf < 40) {
          this._drawIsoPrism(ctx, room, x + 6, y + 6, Math.max(8, w - 12), Math.max(8, h - 12), zShelf + 4, 10, '#d6d3d1', '#78716c', '#57534e');
        }
      }
      labelZ = 52;
    } else if (id.startsWith('table_') || id === 'pc_deform' || id === 'prep_scales_left') {
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, 20, '#f8fafc', '#cbd5e1', '#94a3b8');
      if (id.startsWith('table_samples')) {
        for (let i = -2; i <= 2; i++) {
          this._drawIsoPrism(ctx, room, x + w * 0.5 - 5, y + h * 0.5 + i * 18 - 5, 10, 10, 20, 12, '#d6d3d1', '#78716c', '#57534e');
        }
      } else if (id === 'pc_deform') {
        this._drawIsoPrism(ctx, room, x + w * 0.5 - 14, y + h * 0.5 - 8, 28, 16, 20, 16, '#38bdf8', '#1e293b', '#0f172a');
      } else if (id === 'prep_scales_left') {
        this._drawIsoPrism(ctx, room, x + w * 0.5 - 14, y + 4, 28, Math.max(10, h - 8), 20, 6, '#e2e8f0', '#64748b', '#475569');
      }
      labelZ = 36;
    } else if (id.startsWith('drill_')) {
      this._drawIsoPrism(ctx, room, x + 10, y + 10, w - 20, h - 20, 0, 10, '#475569', '#334155', '#1e293b');
      this._drawIsoPrism(ctx, room, x + 16, y + 16, 10, 10, 10, 34, '#0284c7', '#0369a1', '#1e3a8a');
      this._drawIsoPrism(ctx, room, x + 12, y + 12, w - 24, h - 28, 44, 12, '#38bdf8', '#0284c7', '#0369a1');
      labelZ = 60;
    } else {
      const h3d = id === 'mix_station' ? 32 : 24;
      this._drawIsoPrism(ctx, room, x, y, w, h, 0, h3d, '#e2e8f0', '#94a3b8', '#64748b');
      labelZ = h3d + 12;
    }

    ctx.shadowBlur = 0;

    if (eq.name && eq.name !== 'Стол') {
      this._drawHoverLabel(ctx, room, x, y, w, h, labelZ, eq, isHovered);
    }

    ctx.restore();
  }

  _drawIsoAvatar3D(ctx, room, npc, isHovered) {
    const av = npc.avatar || { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' };
    const zBase = (room && room.isBasketballCourt) ? 3.5 : 0;
    const p = this.worldToScreen(npc.x, npc.y, room, zBase);
    const phase = npc._phase || 0;
    const working = Boolean(npc._working);
    const walking = Boolean(npc._walking);

    // Действие привязано к рабочему месту сотрудника; случайная «посадка» исключена.
    let activity = walking ? 'walk' : (npc.activity || 'idle');
    if (!walking && Array.isArray(npc.activityCycle) && npc.activityCycle.length) {
      activity = npc.activityCycle[Math.floor(this.t / 5) % npc.activityCycle.length];
    }
    let pose = 'stand';
    if (!walking) {
      if (npc.pose === 'sit_type') pose = 'sit_type';
      else if (npc.pose === 'lift_barbell') pose = 'lift_barbell';
      else if (activity === 'typing') pose = 'sit_type';
      else if (activity === 'barbell') pose = 'lift_barbell';
    }

    if (typeof this._drawDetailedFigure === 'function') {
      this._drawDetailedFigure(
        ctx,
        p.x,
        p.y,
        av,
        Boolean(npc.isLabCoat),
        phase,
        working,
        this.t,
        Boolean(isHovered) || Boolean(npc._isPlayer),
        npc.name,
        1.12,
        pose,
        activity
      );
      return;
    }

    const stride = Math.sin(phase);
    const footY = p.y;
    const hipY = p.y - 15;
    const shY = p.y - 29;
    const headY = p.y - 40;
    ctx.save();
    if (isHovered) { ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 14; }
    ctx.strokeStyle = av.pants; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 4, hipY); ctx.lineTo(p.x - 4 - stride * 5, footY);
    ctx.moveTo(p.x + 4, hipY); ctx.lineTo(p.x + 4 + stride * 5, footY);
    ctx.stroke();
    ctx.fillStyle = av.shirt;
    this.roundRect(ctx, p.x - 11, shY - 2, 22, 15, 6, true, false);
    ctx.fillStyle = av.skin;
    ctx.beginPath(); ctx.arc(p.x, headY, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = av.hair;
    ctx.beginPath(); ctx.arc(p.x, headY - 1.8, 7.7, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.restore();
  }

  _renderTopPlan(room, equipmentList, staffList, hoveredItem) {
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
          this._draw3DBox(ctx, tx, ty, 148, 38, 6, '#e2e8f0', '#94a3b8', '#64748b', 4);
        }
      }
    }

    if (room.drain) {
      const d = room.drain;
      ctx.fillStyle = '#334155';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      for (let gx = d.x + 4; gx < d.x + d.w - 4; gx += 8) {
        ctx.beginPath(); ctx.moveTo(gx, d.y + 1); ctx.lineTo(gx, d.y + d.h - 1); ctx.stroke();
      }
    }

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    ctx.strokeRect(padX, padTop, floorW, floorH);

    (room.doors || []).forEach((dr, idx) => {
      const isSel = this.editMode && this.selectedDoor && this.selectedDoor.list === 'doors' && this.selectedDoor.index === idx;
      ctx.fillStyle = dr.color || '#94a3b8';
      ctx.fillRect(dr.x, dr.y, dr.w, dr.h);
      ctx.strokeStyle = isSel ? '#facc15' : '#334155';
      ctx.lineWidth = isSel ? 2.5 : 1.5;
      ctx.strokeRect(dr.x, dr.y, dr.w, dr.h);
    });

    (room.rollerDoors || []).forEach((rd, idx) => {
      const isSel = this.editMode && this.selectedDoor && this.selectedDoor.list === 'rollerDoors' && this.selectedDoor.index === idx;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(rd.x, rd.y, rd.w, rd.h);
      ctx.strokeStyle = isSel ? '#facc15' : '#475569';
      ctx.lineWidth = isSel ? 2.5 : 1.5;
      ctx.strokeRect(rd.x, rd.y, rd.w, rd.h);
    });

    for (const w of room.walls || []) {
      const isBehindRacks = Boolean(w.behindRacks) || (room.id === 'sample_prep' && Math.min(w.y1, w.y2) >= 640);
      ctx.save();
      if (isBehindRacks) {
        ctx.globalAlpha = 0.24;
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = w.thickness || 7;
        ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.lineWidth = (w.thickness || 7) + 4;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(w.x1 + 3, w.y1 + 5); ctx.lineTo(w.x2 + 3, w.y2 + 5); ctx.stroke();

        ctx.strokeStyle = '#475569';
        ctx.lineWidth = w.thickness || 7;
        ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke();
      }
      ctx.restore();
    }

    if (room.id === 'press_hall' && equipmentList.some((e) => e.id === 'shear_device')) {
      this._drawWallMonitor(ctx, 185, 248);
    }

    if (room.isFloor1Corridor) {
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(36, 212, 884, 154);
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 212, 884, 154);

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 5;
      ctx.strokeRect(32, 56, 892, 476);

      const drawPlanWindow = (wx, wy, ww, wh) => {
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(wx, wy, ww, wh);
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(wx, wy, ww, wh);
      };
      for (const [wx, wy] of [[120, 54], [280, 54], [440, 54], [600, 54], [760, 54]]) {
        drawPlanWindow(wx, wy, 46, 7);
      }
      for (const [wx, wy] of [[150, 529], [340, 529], [530, 529], [720, 529]]) {
        drawPlanWindow(wx, wy, 48, 7);
      }

      ctx.fillStyle = '#eff6ff';
      ctx.fillRect(166, 62, 62, 148);
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(166, 62, 62, 148);
      ctx.setLineDash([]);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Д • *', 197, 138);

      const spots2D = typeof this._getFloor1InteractiveSpots3D === 'function'
        ? this._getFloor1InteractiveSpots3D(room, 28, 36, room.width || 980, 548)
        : [];
      for (const s of spots2D) {
        const isOr = s.accent === 'orange';
        const isSel = this.editMode && this.selectedId === s.id;
        ctx.fillStyle = isOr ? 'rgba(251, 146, 60, 0.22)' : 'rgba(56, 189, 248, 0.16)';
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.strokeStyle = isSel ? '#facc15' : (isOr ? '#ea580c' : '#0284c7');
        ctx.lineWidth = isSel ? 2.5 : 1.5;
        ctx.strokeRect(s.x, s.y, s.w, s.h);

        const isTop = s.y < 212;
        const doorW = Math.min(28, Math.max(16, s.w * 0.3));
        const doorY = isTop ? (s.y + s.h - 4) : (s.y - 2);
        ctx.fillStyle = '#c49a6c';
        ctx.fillRect(s.x + s.w * 0.5 - doorW * 0.5, doorY, doorW, 6);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(s.num, s.x + s.w * 0.5, s.y + s.h * 0.5 - 4);
        ctx.font = '8.5px sans-serif';
        ctx.fillText(s.title.split(' (')[0], s.x + s.w * 0.5, s.y + s.h * 0.5 + 9, s.w - 6);
      }

      if (this.editMode) {
        (room.walls || []).forEach((w, idx) => {
          const isSelWall = idx === this.selectedWallIndex;
          ctx.save();
          ctx.strokeStyle = isSelWall ? '#facc15' : '#0284c7';
          ctx.lineWidth = isSelWall ? 3.5 : 2.2;
          ctx.beginPath();
          ctx.moveTo(w.x1, w.y1);
          ctx.lineTo(w.x2, w.y2);
          ctx.stroke();
          for (const [px, py] of [[w.x1, w.y1], [w.x2, w.y2]]) {
            ctx.fillStyle = isSelWall ? '#facc15' : '#38bdf8';
            ctx.beginPath();
            ctx.arc(px, py, isSelWall ? 6 : 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });
      }
    }

    if (room.stairs) {
      const s = room.stairs;
      ctx.fillStyle = '#1e293b'; ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.strokeRect(s.x, s.y, s.w, s.h);
      if (s.verticalSteps) {
        const cols = 6;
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
      s.label.split('\n').forEach((line, idx) => ctx.fillText(line, s.x + s.w / 2, s.y - 24 + idx * 12));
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

    for (const z of room.zones || []) {
      if (z.type !== 'restricted') continue;
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.restore();
    }

    ctx.restore();
  }

  _renderHUD(room) {
    const ctx = this.ctx;
    const { width, height } = this.canvas;
    const btnSize = 28;
    const gap = 5;
    const isIso = this.isIsoActive(room);
    const has3D = room && (
      room.id === 'press_hall' ||
      room.id === 'core_opening' ||
      room.id === 'sample_prep' ||
      room.id === 'xray_lab' ||
      room.id === 'sports_hall' ||
      room.id === 'floor1_corridor' ||
      room.id === 'floor1_suite' ||
      room.id === 'floor1_nails' ||
      room.id === 'floor1_openspace' ||
      room.id === 'floor1_gym_office'
    );
    const viewBtnW = has3D ? 88 : 0;
    const baseX = width - (btnSize * 3 + gap * 2 + 12 + (viewBtnW ? viewBtnW + gap : 0));
    const baseY = height - btnSize - 10;

    this._touchButtons = [];

    if (viewBtnW > 0) {
      this._touchButtons.push({
        label: isIso ? '3D: ВКЛ' : '2D: ПЛАН',
        x: baseX,
        y: baseY,
        w: viewBtnW,
        h: btnSize,
        action: () => { if (!this.editMode) this.toggleViewMode(); }
      });
    }

    const ctrlStart = baseX + (viewBtnW ? viewBtnW + gap : 0);
    this._touchButtons.push(
      {
        label: '+',
        x: ctrlStart,
        y: baseY,
        w: btnSize,
        h: btnSize,
        action: () => { this.cam.zoom = Math.min(2.0, this.cam.zoom * 1.1); }
      },
      {
        label: '−',
        x: ctrlStart + (btnSize + gap),
        y: baseY,
        w: btnSize,
        h: btnSize,
        action: () => { this.cam.zoom = Math.max(0.65, this.cam.zoom * 0.9); }
      },
      {
        label: '⟲',
        x: ctrlStart + (btnSize + gap) * 2,
        y: baseY,
        w: btnSize,
        h: btnSize,
        action: () => { this.resetCamera(); }
      }
    );

    for (const btn of this._touchButtons) {
      ctx.fillStyle = btn.label.startsWith('3D') ? 'rgba(2, 132, 199, 0.9)' : 'rgba(15, 23, 42, 0.82)';
      this.roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 6, true, false);
      ctx.fillStyle = '#f8fafc';
      ctx.font = btn.w > 40 ? 'bold 11px sans-serif' : 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(btn.label, btn.x + btn.w * 0.5, btn.y + btn.h * 0.5 + 4);
    }

    const zoomPct = Math.round(this.cam.zoom * 100);
    const cornerLabel = room && room.isoCorner === 'bottom_left' ? '3D слева (V)' : '3D справа (V)';
    const hudText = `Камера ${zoomPct}% · ${isIso ? cornerLabel : 'План (V)'} · R`;
    ctx.font = '10px sans-serif';
    const hudW = ctx.measureText(hudText).width + 14;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    this.roundRect(ctx, 12, height - 26, hudW, 18, 4, true, false);
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.fillText(hudText, 19, height - 14);
  }

  drawVolumetric25DMachine(ctx, eq, isHovered) {
    ctx.save();
    const { x, y, w, h } = eq;
    const rot = ((eq.rot || 0) % 360 + 360) % 360;
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const id = eq.id;

    if (isHovered) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 16;
    }

    ctx.save();
    ctx.translate(cx, cy);
    if (rot !== 0) ctx.rotate((rot * Math.PI) / 180);
    const lw = (rot === 90 || rot === 270) ? h : w;
    const lh = (rot === 90 || rot === 270) ? w : h;
    const lx0 = -lw * 0.5;
    const ly0 = -lh * 0.5;
    const lcy = -lh * 0.06;

    if (id === 'press_italy') {
      const mainW = Math.round(lw * 0.66);
      this._draw3DBox(ctx, lx0 + 4, ly0 + lh - 28, mainW, 14, 8, '#1d4ed8', '#1e3a8a', '#172554', 3);
      for (const colX of [lx0 + 10, lx0 + mainW - 10]) {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(colX, ly0 + 14, 6, lh - 42);
      }
      this._draw3DBox(ctx, lx0 + 4, ly0 + 4, mainW, 10, 5, '#2563eb', '#1e3a8a', '#172554', 3);
      this._drawRockCylinder(ctx, lx0 + mainW * 0.5 + 4, lcy - 2, 11, 16);
      const consX = lx0 + mainW + 8;
      const consW = lw - mainW - 10;
      this._draw3DBox(ctx, consX, ly0 + 8, consW, lh - 24, 8, '#f8fafc', '#cbd5e1', '#94a3b8', 4);
    } else if (id === 'press_russia') {
      const mainW = Math.round(lw * 0.66);
      this._draw3DBox(ctx, lx0 + 4, ly0 + lh - 30, mainW, 15, 8, '#1e40af', '#1e3a8a', '#172554', 3);
      for (const colX of [lx0 + 10, lx0 + mainW - 10]) {
        ctx.fillStyle = '#475569';
        ctx.fillRect(colX, ly0 + 12, 7, lh - 42);
      }
      this._draw3DBox(ctx, lx0 + 3, ly0 + 4, mainW + 2, 12, 6, '#cbd5e1', '#64748b', '#475569', 3);
      this._drawRockCylinder(ctx, lx0 + mainW * 0.5 + 4, lcy, 11, 16);
      const cabX = lx0 + mainW + 8;
      const cabW = lw - mainW - 10;
      this._draw3DBox(ctx, cabX, ly0 + 10, cabW, lh - 26, 8, '#f1f5f9', '#94a3b8', '#475569', 4);
    } else if (id === 'press_china') {
      this._draw3DBox(ctx, lx0 + 6, ly0 + lh - 26, lw - 12, 12, 7, '#e2e8f0', '#64748b', '#475569', 3);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(lx0 + 8, ly0 + lh - 22, lw - 16, 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(lx0 + 12, ly0 + 12, 6, lh - 38);
      ctx.fillRect(lx0 + lw - 18, ly0 + 12, 6, lh - 38);
      this._draw3DBox(ctx, lx0 + 6, ly0 + 4, lw - 12, 9, 5, '#cbd5e1', '#64748b', '#475569', 3);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(0, lcy - 1, 4.5, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'txt_stand') {
      this._draw3DBox(ctx, lx0 + 6, ly0 + lh - 26, lw - 12, 12, 7, '#e7decb', '#a8a29e', '#78716c', 3);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(lx0 + 10, ly0 + 12, 5, lh - 38);
      ctx.fillRect(lx0 + lw - 15, ly0 + 12, 5, lh - 38);
      this._draw3DBox(ctx, lx0 + 6, ly0 + 4, lw - 12, 9, 5, '#e7decb', '#78716c', '#57534e', 3);
      this._drawRockCylinder(ctx, 0, lcy, 10, 16);
    } else if (id === 'press_deform') {
      this._draw3DBox(ctx, lx0 + 4, ly0 + lh - 26, lw - 8, 12, 7, '#1d4ed8', '#1e3a8a', '#172554', 3);
      for (const colX of [lx0 + 10, lx0 + lw - 16]) {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(colX, ly0 + 14, 6, lh - 40);
      }
      this._draw3DBox(ctx, lx0 + 4, ly0 + 4, lw - 8, 10, 5, '#cbd5e1', '#64748b', '#475569', 3);
      this._drawRockCylinder(ctx, 0, lcy, 10, 15);
    } else if (id === 'shear_device') {
      this._draw3DBox(ctx, lx0 + 2, ly0 + 10, lw - 4, lh - 26, 8, '#e2e8f0', '#94a3b8', '#64748b', 5);
      this._draw3DBox(ctx, lx0 + 10, ly0 + lh - 36, lw - 20, 12, 5, '#2563eb', '#1e3a8a', '#172554', 3);
      this._draw3DBox(ctx, -14, lcy - 4, 28, 15, 4, '#f8fafc', '#cbd5e1', '#94a3b8', 2);
    } else if (id === 'rack_press' || id.startsWith('rack_')) {
      this._draw3DBox(ctx, lx0 + 6, ly0 + 4, lw - 12, lh - 14, 7, '#cbd5e1', '#64748b', '#475569', 4);
      for (let i = 0; i < 3; i++) {
        const sy = ly0 + 10 + i * Math.round((lh - 24) / 3);
        ctx.fillStyle = '#334155';
        ctx.fillRect(lx0 + 8, sy, lw - 16, 16);
        this._drawRockCylinder(ctx, -10, sy + 8, 5, 9);
        this._drawRockCylinder(ctx, 0, sy + 8, 5, 9);
        this._drawRockCylinder(ctx, 10, sy + 8, 5, 9);
      }
    } else if (id.startsWith('table_') || id === 'pc_deform' || id === 'marking_table' || id === 'prep_scales_left') {
      this._draw3DBox(ctx, lx0 + 4, ly0 + 4, lw - 8, lh - 18, 7, '#f1f5f9', '#94a3b8', '#64748b', 5);
      if (id === 'pc_deform') {
        this._draw3DBox(ctx, -15, lcy - 8, 30, 12, 8, '#38bdf8', '#1e293b', '#0f172a', 2);
      } else if (id.startsWith('table_samples')) {
        for (let i = -2; i <= 2; i++) this._drawRockCylinder(ctx, i * 16, lcy - 4, 7, 12);
      }
    } else {
      this._draw3DBox(ctx, lx0 + 4, ly0 + 4, lw - 8, lh - 16, 7, '#e2e8f0', '#94a3b8', '#64748b', 4);
    }
    ctx.restore();

    ctx.shadowBlur = 0;

    if (this.editMode && this.routeEditStaff) {
      const isSelected = this.selectedId === eq.id;
      ctx.strokeStyle = isSelected ? '#facc15' : 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);
      if (isSelected) {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x + w - 10, y + h - 10, 10, 10);
      }
    }

    if ((isHovered || (this.editMode && this.selectedId === eq.id)) && eq.name && eq.name !== 'Стол') {
      ctx.font = eq.interactive ? 'bold 9.5px sans-serif' : '8.5px sans-serif';
      const tw = ctx.measureText(eq.name).width + 9;
      const lx = cx;
      const ly = y + h - 4;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      this.roundRect(ctx, lx - tw * 0.5, ly - 6.5, tw, 12.5, 4, true, false);
      ctx.fillStyle = '#38bdf8';
      ctx.textAlign = 'center';
      ctx.fillText(eq.name, lx, ly + 2.6);
    }

    ctx.restore();
  }

  _drawDetailedFigure(ctx, cx, footY, av, isLabCoat, phase, working, tVal, isHovered, nameLabel, scaleMul = 1, pose = 'stand', activity = 'idle') {
    return this._drawRichFigure(ctx, cx, footY, av, isLabCoat, phase, working, tVal, isHovered, nameLabel, scaleMul, pose, activity);
    const isSitting = pose === 'sit_type';
    const isBarbell = pose === 'lift_barbell';
    const stride = isSitting || isBarbell ? 0 : Math.sin(phase);
    const stepLiftL = isSitting || isBarbell ? 0 : Math.max(0, Math.cos(phase)) * 3.4;
    const stepLiftR = isSitting || isBarbell ? 0 : Math.max(0, -Math.cos(phase)) * 3.4;
    const workSwing = (working || isSitting) ? Math.sin(tVal * 6.5) : 0;
    const liftCycle = isBarbell ? (0.5 + 0.5 * Math.sin(tVal * 3.2)) : 0;
    const bob = isSitting ? 0 : ((Math.abs(stride) > 0.05 || working) ? Math.abs(Math.cos(phase)) * 1.6 : 0);

    const sitDrop = isSitting ? 7.5 * scaleMul : 0;
    const hipY = footY - 14.5 * scaleMul - bob + sitDrop;
    const shY = hipY - 13.5 * scaleMul;
    const neckY = shY - 2.8 * scaleMul;
    const headY = shY - 10.5 * scaleMul;

    ctx.save();
    if (isHovered) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 15;
    }

    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx + 2 * scaleMul, footY + 1.5 * scaleMul, (isSitting ? 17 : 15) * scaleMul, 5.2 * scaleMul, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isSitting) {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.4 * scaleMul;
      ctx.beginPath();
      ctx.moveTo(cx - 9 * scaleMul, footY); ctx.lineTo(cx + 9 * scaleMul, footY);
      ctx.moveTo(cx, footY); ctx.lineTo(cx, hipY + 3 * scaleMul);
      ctx.stroke();

      ctx.fillStyle = '#1e293b';
      this.roundRect(ctx, cx - 12 * scaleMul, shY - 4 * scaleMul, 11 * scaleMul, 18 * scaleMul, 4 * scaleMul, true, false);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1 * scaleMul;
      this.roundRect(ctx, cx - 12 * scaleMul, shY - 4 * scaleMul, 11 * scaleMul, 18 * scaleMul, 4 * scaleMul, false, true);

      ctx.fillStyle = '#0f172a';
      this.roundRect(ctx, cx - 9 * scaleMul, hipY + 1 * scaleMul, 20 * scaleMul, 4.5 * scaleMul, 2 * scaleMul, true, false);
    }

    let hipLX = cx - 4.5 * scaleMul;
    let hipRX = cx + 4.5 * scaleMul;
    let kneeLX, kneeLY, footLX, footLY, kneeRX, kneeRY, footRX, footRY;

    if (isSitting) {
      kneeLX = cx + 7.5 * scaleMul;
      kneeLY = hipY + 1.5 * scaleMul;
      footLX = cx + 8.5 * scaleMul;
      footLY = footY;

      kneeRX = cx + 10.5 * scaleMul;
      kneeRY = hipY + 2.5 * scaleMul;
      footRX = cx + 11.5 * scaleMul;
      footRY = footY;
    } else if (isBarbell) {
      kneeLX = cx - 6.5 * scaleMul;
      kneeLY = footY - 7 * scaleMul;
      footLX = cx - 7.5 * scaleMul;
      footLY = footY;

      kneeRX = cx + 6.5 * scaleMul;
      kneeRY = footY - 7 * scaleMul;
      footRX = cx + 7.5 * scaleMul;
      footRY = footY;
    } else {
      footLX = cx - 4.8 * scaleMul - stride * 5.2 * scaleMul;
      footLY = footY - stepLiftL * scaleMul;
      footRX = cx + 4.8 * scaleMul + stride * 5.2 * scaleMul;
      footRY = footY - stepLiftR * scaleMul;

      kneeLX = (hipLX + footLX) * 0.5 - 1 * scaleMul;
      kneeLY = footY - 7.2 * scaleMul - bob * 0.5;
      kneeRX = (hipRX + footRX) * 0.5 + 1 * scaleMul;
      kneeRY = footY - 7.2 * scaleMul - bob * 0.5;
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = av.pants || '#0f172a';
    ctx.lineWidth = 4.6 * scaleMul;
    ctx.beginPath();
    ctx.moveTo(hipLX, hipY); ctx.lineTo(kneeLX, kneeLY); ctx.lineTo(footLX, footLY);
    ctx.moveTo(hipRX, hipY); ctx.lineTo(kneeRX, kneeRY); ctx.lineTo(footRX, footRY);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(footLX + 1.8 * scaleMul, footLY + 0.8 * scaleMul, 4.4 * scaleMul, 2.2 * scaleMul, 0, 0, Math.PI * 2);
    ctx.ellipse(footRX + 1.8 * scaleMul, footRY + 0.8 * scaleMul, 4.4 * scaleMul, 2.2 * scaleMul, 0, 0, Math.PI * 2);
    ctx.fill();

    const torsoW = 20.5 * scaleMul;
    const torsoH = 15 * scaleMul;
    const torsoX = cx - torsoW * 0.5;
    const torsoY = shY - 1 * scaleMul;

    const baseShirt = isLabCoat ? '#f8fafc' : (av.shirt || '#0284c7');
    const tGrad = ctx.createLinearGradient(torsoX, torsoY, torsoX + torsoW, torsoY + torsoH);
    tGrad.addColorStop(0, baseShirt);
    tGrad.addColorStop(1, isLabCoat ? '#cbd5e1' : 'rgba(15,23,42,0.28)');
    ctx.fillStyle = baseShirt;
    this.roundRect(ctx, torsoX, torsoY, torsoW, torsoH, 5.5 * scaleMul, true, false);
    ctx.fillStyle = tGrad;
    this.roundRect(ctx, torsoX, torsoY, torsoW, torsoH, 5.5 * scaleMul, true, false);

    if (isLabCoat) {
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2 * scaleMul;
      ctx.beginPath();
      ctx.moveTo(cx, torsoY + 1 * scaleMul);
      ctx.lineTo(cx, torsoY + torsoH - 1 * scaleMul);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
      ctx.lineWidth = 1.6 * scaleMul;
      ctx.beginPath();
      ctx.moveTo(torsoX + 2.5 * scaleMul, torsoY + torsoH - 3 * scaleMul);
      ctx.lineTo(torsoX + torsoW - 2.5 * scaleMul, torsoY + torsoH - 3 * scaleMul);
      ctx.stroke();
    }

    ctx.strokeStyle = isHovered ? '#38bdf8' : 'rgba(255,255,255,0.88)';
    ctx.lineWidth = (isHovered ? 2.1 : 1.3) * scaleMul;
    this.roundRect(ctx, torsoX, torsoY, torsoW, torsoH, 5.5 * scaleMul, false, true);

    ctx.fillStyle = av.skin || '#f1c29b';
    ctx.fillRect(cx - 2.8 * scaleMul, neckY, 5.6 * scaleMul, 3.8 * scaleMul);

    const shLX = torsoX + 1.8 * scaleMul;
    const shRX = torsoX + torsoW - 1.8 * scaleMul;
    let elbLX, elbLY, handLX, handLY, elbRX, elbRY, handRX, handRY;

    if (isSitting) {
      elbLX = cx - 4 * scaleMul;
      elbLY = shY + 6.5 * scaleMul;
      handLX = cx + 8 * scaleMul + workSwing * 2.4 * scaleMul;
      handLY = shY + 8.5 * scaleMul - Math.abs(workSwing) * 1.4 * scaleMul;

      elbRX = cx + 2 * scaleMul;
      elbRY = shY + 6.5 * scaleMul;
      handRX = cx + 12 * scaleMul - workSwing * 2.4 * scaleMul;
      handRY = shY + 8.5 * scaleMul - Math.abs(Math.cos(tVal * 6.5)) * 1.4 * scaleMul;
    } else if (isBarbell) {
      const barY = shY - (1 + liftCycle * 9) * scaleMul;
      elbLX = cx - 12 * scaleMul;
      elbLY = (shY + barY) * 0.5 + 3 * scaleMul;
      handLX = cx - 9 * scaleMul;
      handLY = barY;

      elbRX = cx + 12 * scaleMul;
      elbRY = (shY + barY) * 0.5 + 3 * scaleMul;
      handRX = cx + 9 * scaleMul;
      handRY = barY;
    } else {
      elbLX = shLX - 2.5 * scaleMul + stride * 2.5 * scaleMul;
      elbLY = shY + 6.5 * scaleMul;
      elbRX = shRX + 2.5 * scaleMul - stride * 2.5 * scaleMul;
      elbRY = shY + 6.5 * scaleMul;

      handLX = working ? cx - 6 * scaleMul + workSwing * 4.5 * scaleMul : elbLX - 1 * scaleMul + stride * 3 * scaleMul;
      handLY = working ? shY + 4 * scaleMul - Math.abs(workSwing) * 3.5 * scaleMul : shY + 12 * scaleMul - stride * 2 * scaleMul;
      handRX = working ? cx + 6 * scaleMul - workSwing * 4.5 * scaleMul : elbRX + 1 * scaleMul - stride * 3 * scaleMul;
      handRY = working ? shY + 4 * scaleMul - Math.abs(workSwing) * 3.5 * scaleMul : shY + 12 * scaleMul + stride * 2 * scaleMul;
    }

    ctx.strokeStyle = baseShirt;
    ctx.lineWidth = 4 * scaleMul;
    ctx.beginPath();
    ctx.moveTo(shLX, shY + 1.5 * scaleMul); ctx.lineTo(elbLX, elbLY); ctx.lineTo(handLX, handLY);
    ctx.moveTo(shRX, shY + 1.5 * scaleMul); ctx.lineTo(elbRX, elbRY); ctx.lineTo(handRX, handRY);
    ctx.stroke();

    ctx.fillStyle = av.skin || '#f1c29b';
    ctx.beginPath();
    ctx.arc(handLX, handLY, 2.6 * scaleMul, 0, Math.PI * 2);
    ctx.arc(handRX, handRY, 2.6 * scaleMul, 0, Math.PI * 2);
    ctx.fill();

    if (isBarbell) {
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2.4 * scaleMul;
      ctx.beginPath();
      ctx.moveTo(handLX - 8 * scaleMul, handLY);
      ctx.lineTo(handRX + 8 * scaleMul, handRY);
      ctx.stroke();

      ctx.fillStyle = '#ea580c';
      ctx.fillRect(handLX - 9 * scaleMul, handLY - 5 * scaleMul, 3.5 * scaleMul, 10 * scaleMul);
      ctx.fillRect(handRX + 5.5 * scaleMul, handRY - 5 * scaleMul, 3.5 * scaleMul, 10 * scaleMul);
    }

    const headR = 7.2 * scaleMul;
    ctx.fillStyle = av.skin || '#f1c29b';
    ctx.beginPath();
    ctx.arc(cx, headY, headR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx - 2.1 * scaleMul, headY + 0.5 * scaleMul, 1.15 * scaleMul, 0, Math.PI * 2);
    ctx.arc(cx + 2.3 * scaleMul, headY + 0.5 * scaleMul, 1.15 * scaleMul, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = av.hair || '#1e293b';
    ctx.beginPath();
    ctx.arc(cx, headY - 1.4 * scaleMul, headR * 1.03, Math.PI * 0.96, Math.PI * 2.04);
    ctx.fill();

    if (working || isSitting) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(cx + 11 * scaleMul, headY - 4 * scaleMul, 2.2 * scaleMul + Math.abs(workSwing) * 1.1 * scaleMul, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 0;

    if (nameLabel) {
      ctx.font = `bold ${Math.round(10.5 * Math.max(0.9, Math.min(1.25, scaleMul)))}px "Inter","Segoe UI",system-ui,sans-serif`;
      const tw = ctx.measureText(nameLabel).width + 12;
      const tagY = headY - headR - 11 * scaleMul;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      this.roundRect(ctx, cx - tw * 0.5, tagY - 7, tw, 15, 4, true, false);
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(nameLabel, cx, tagY + 3.5);
    }

    ctx.restore();
  }

  drawAvatar(ctx, npc, isHovered) {
    const av = npc.avatar || { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' };
    const zoomVal = this.cam && this.cam.zoom ? this.cam.zoom : 1;
    const compScale = zoomVal < 1 ? Math.min(1.45, 1 / Math.sqrt(zoomVal)) : 1;
    if (compScale !== 1) {
      ctx.save();
      ctx.translate(npc.x, npc.y);
      ctx.scale(compScale, compScale);
      ctx.translate(-npc.x, -npc.y);
      this._drawAvatarBody(ctx, npc, av, isHovered);
      ctx.restore();
      return;
    }
    this._drawAvatarBody(ctx, npc, av, isHovered);
  }

  _drawAvatarBody(ctx, npc, av, isHovered) {
    const phase = npc._phase || 0;
    const stride = Math.sin(phase);
    const working = Boolean(npc._working);
    const workSwing = working ? Math.sin(this.t * 5.2) : 0;
    const bob = npc._walking ? Math.abs(Math.cos(phase)) * 2.1 : (working ? Math.abs(workSwing) * 1.1 : 0);

    const footY = npc.y + 17;
    const hipY = npc.y + 6 - bob;
    const shY = npc.y - 6 - bob;
    const headY = npc.y - 16 - bob;

    ctx.save();
    if (isHovered) { ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 12; }

    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.beginPath(); ctx.ellipse(npc.x + 3, footY + 2, 15, 5, 0, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = av.pants; ctx.lineWidth = 4.8; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(npc.x - 4, hipY); ctx.lineTo(npc.x - 4 - stride * 5, footY);
    ctx.moveTo(npc.x + 4, hipY); ctx.lineTo(npc.x + 4 + stride * 5, footY);
    ctx.stroke();

    ctx.fillStyle = av.shirt;
    this.roundRect(ctx, npc.x - 10.5, shY - 2, 21, 13, 5.5, true, false);
    ctx.strokeStyle = isHovered ? '#ffffff' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = isHovered ? 2.2 : 1.3;
    this.roundRect(ctx, npc.x - 10.5, shY - 2, 21, 13, 5.5, false, true);

    const lArmX = working ? npc.x - 12 + workSwing * 4.2 : npc.x - 12 + stride * 4.2;
    const lArmY = working ? shY + 5 - Math.abs(workSwing) * 4 : shY + 7 - stride * 2;
    const rArmX = working ? npc.x + 12 - workSwing * 4.2 : npc.x + 12 - stride * 4.2;
    const rArmY = working ? shY + 5 - Math.abs(workSwing) * 4 : shY + 7 + stride * 2;

    ctx.strokeStyle = av.shirt; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(npc.x - 10, shY + 2); ctx.lineTo(lArmX, lArmY);
    ctx.moveTo(npc.x + 10, shY + 2); ctx.lineTo(rArmX, rArmY);
    ctx.stroke();

    ctx.fillStyle = av.skin;
    ctx.beginPath();
    ctx.arc(lArmX, lArmY, 2.6, 0, Math.PI * 2);
    ctx.arc(rArmX, rArmY, 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = av.skin; ctx.beginPath(); ctx.arc(npc.x, headY, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = av.hair; ctx.beginPath(); ctx.arc(npc.x, headY - 1.5, 7.2, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();

    ctx.shadowBlur = 0;
    ctx.font = 'bold 10.5px sans-serif';
    const tw = ctx.measureText(npc.name).width + 12;
    const tagY = headY - 18;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    this.roundRect(ctx, npc.x - tw * 0.5, tagY - 7, tw, 15, 4, true, false);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(npc.name, npc.x, tagY + 3.5);

    ctx.restore();
  }

  _getFloor1InteractiveSpots3D(room, x0, y0, x1, y1) {
    if (!room) return [];
    if (room.id === 'floor1_corridor') {
      const OFFICE_PEOPLE = ['Елена — инженер-расчётчик', 'Дмитрий — геомеханик-аналитик', 'Алексей — специалист БД испытаний', 'Ольга — ведущий инженер качества'];
      return [
        { id: 'plan_1_09', num: 'Б2 1.09', title: 'Пом. 1.09', area: '21.8 м²', desc: 'Левое крыло: служебное помещение у торца. Доступ по согласованию с администрацией.', x: 36, y: 62, w: 66, h: 145, targetRoomId: null, accent: 'blue' },
        { id: 'plan_1_wc', num: 'Б2 С/У', title: 'Санблок (С/У)', area: 'служебное', desc: 'Санитарно-бытовой узел в левой части этажа.', x: 106, y: 62, w: 58, h: 145, targetRoomId: null, accent: 'blue' },
        { id: 'plan_stairs_2f', num: '2 ЭТАЖ', title: 'Лестница на 2 этаж', area: 'переход', desc: 'Подняться на 2 этаж в Спортивный зал.', x: 36, y: 372, w: 86, h: 155, targetRoomId: 'sports_hall', accent: 'orange', direct: true },

        { id: 'plan_1_08', num: 'Б2 1.08', title: 'Чайхона', area: '59.9 м²', desc: 'Кухонька (К), кофемашина, рабочее место Сани с 3D-принтером и паяльной станцией, офис Максима с двумя мониторами и спуск в прессовый зал.', occupants: ['Саня — электронщик', 'Максим — офис'], minigames: ['printer', 'solder'], x: 128, y: 372, w: 168, h: 155, targetRoomId: 'floor1_suite', accent: 'orange' },
        { id: 'plan_1_07', num: 'Б2 1.07', title: 'Кабинет со штангой', area: '64.4 м²', desc: 'Кабинет со штангой и внутренним отсеком: можно размяться и пообщаться с Эдуардычем.', occupants: ['Эдуардыч — инженер-геотехник'], minigames: ['barbell'], x: 302, y: 372, w: 112, h: 155, targetRoomId: 'floor1_gym_office', accent: 'orange' },
        { id: 'plan_1_06', num: 'Б2 1.06', title: 'Большой офис (4 ПК)', area: '64.5 м²', desc: 'Просторный зал: четыре рабочих места с двумя мониторами у каждого — расчёты, геомеханика, база испытаний и контроль качества.', occupants: OFFICE_PEOPLE, x: 420, y: 372, w: 112, h: 155, targetRoomId: 'floor1_openspace', accent: 'blue' },
        { id: 'plan_1_05', num: 'Б2 1.05', title: 'Пом. 1.05', area: '47.8 м²', desc: 'Нижний ряд вдоль коридора: служебное помещение.', x: 538, y: 372, w: 84, h: 155, targetRoomId: null, accent: 'blue' },
        { id: 'plan_1_04', num: 'Б2 1.04', title: 'Пом. 1.04', area: '69.7 м²', desc: 'Нижний ряд вдоль коридора: служебное помещение.', x: 628, y: 372, w: 92, h: 155, targetRoomId: null, accent: 'blue' },
        { id: 'plan_1_03', num: 'Б2 1.03', title: 'Пом. 1.03', area: '99.1 м²', desc: 'Нижний ряд: просторный служебный зал.', x: 726, y: 372, w: 104, h: 155, targetRoomId: null, accent: 'blue' },
        { id: 'plan_1_02_01', num: 'Б2 1.02–01', title: 'Правый блок (1.02 / 1.01)', area: '67.4 + 47.6 м²', desc: 'Правое крыло нижнего ряда: служебные помещения.', x: 836, y: 372, w: 84, h: 155, targetRoomId: null, accent: 'blue' },

        { id: 'plan_1_10', num: 'Б2 1.10', title: 'Кабинет «Гвозди»', area: '16.9 м²', desc: 'Кабинет Александра (Евгенича): пообщаться и испытать стальной гвоздь на излом.', occupants: ['Александр (Евгенич) — инженер'], minigames: ['nails'], x: 232, y: 62, w: 82, h: 145, targetRoomId: 'floor1_nails', accent: 'orange' },
        { id: 'plan_1_11', num: 'Б2 1.11', title: 'Пом. 1.11', area: '59.2 м²', desc: 'Верхний ряд: служебное помещение.', x: 320, y: 62, w: 92, h: 145, targetRoomId: null, accent: 'blue' },
        { id: 'plan_1_12', num: 'Б2 1.12', title: 'Пом. 1.12', area: '20.1 м²', desc: 'Верхний ряд: служебное помещение.', x: 418, y: 62, w: 66, h: 145, targetRoomId: null, accent: 'blue' },
        { id: 'plan_1_13', num: 'Б2 1.13', title: 'Большой офис (1.13)', area: '54.9 м²', desc: 'Верхний ряд: часть большого офиса с рабочими местами и двумя мониторами на каждом столе.', occupants: OFFICE_PEOPLE, x: 490, y: 62, w: 96, h: 145, targetRoomId: 'floor1_openspace', accent: 'blue' },
        { id: 'plan_1_14', num: 'Б2 1.14', title: 'Пом. 1.14', area: '95.6 м²', desc: 'Верхний ряд: служебное помещение.', x: 592, y: 62, w: 112, h: 145, targetRoomId: null, accent: 'blue' },
        { id: 'plan_1_15_17', num: 'Б2 1.15–17', title: 'Блок 1.15 / 1.16 / 1.17', area: '16.7 / 39.4 / 19.0 м²', desc: 'Верхний ряд: служебные помещения.', x: 710, y: 62, w: 96, h: 145, targetRoomId: null, accent: 'blue' },
        { id: 'plan_1_18', num: 'Б2 1.18', title: 'Радиомикроскопия', area: '101.4 м²', desc: 'Кабинет с двухметровым радиомикроскопом: фокусировка шлифов и определение минералов.', occupants: ['Юлия — ведущий специалист радиомикроскопии'], minigames: ['microscope'], x: 812, y: 62, w: 108, h: 145, targetRoomId: 'xray_lab', accent: 'blue' }
      ];
    }
    if (room.id === 'floor1_suite') {
      return [
        { id: 'ch_stairs', num: 'Вниз', title: 'Спуск в прессовый зал', desc: 'Лестница ведёт на −1 этаж в прессовый зал геотехники', x: 495, y: 95, w: 190, h: 130, targetRoomId: 'press_hall', accent: 'orange', direct: true },
        { id: 'ch_printer', num: '3D', title: '3D-принтер (Саня)', desc: 'Калибровка стола, нагрев сопла и печать держателя датчика', x: 150, y: 368, w: 44, h: 40, minigame: 'printer', accent: 'blue' },
        { id: 'ch_solder', num: 'Пайка', title: 'Паяльная станция (Саня)', desc: 'Пайка пяти контактов платы и прозвонка цепи', x: 214, y: 368, w: 50, h: 34, minigame: 'solder', accent: 'orange' }
      ];
    }
    if (room.id === 'floor1_nails') {
      return [
        { id: 'nails_bench', num: 'Гвозди', title: 'Стенд «Сломай гвоздь»', desc: 'Мини-игра с Александром (Евгеничем)', x: 265, y: 265, w: 120, h: 74, minigame: 'nails', accent: 'orange' }
      ];
    }
    if (room.id === 'floor1_gym_office') {
      return [
        { id: 'barbell_rack', num: 'Штанга', title: 'Стойка со штангой (Эдуардыч)', desc: 'Мини-игра подхода со штангой', x: 515, y: 225, w: 130, h: 95, minigame: 'barbell', accent: 'orange' }
      ];
    }
    return [];
  }

  hitTestFloor1Full3D(sx, sy, room) {
    if (!room) return null;
    const x0 = 28, y0 = 36;
    const x1 = room.width || 740;
    const y1 = room.id === 'floor1_corridor' ? 548 : (this.canvas.height - 20);
    const spots = this._getFloor1InteractiveSpots3D(room, x0, y0, x1, y1);
    if (!spots.length) return null;

    const isIso = this.isIsoActive(room);
    if (!isIso) {
      const wp = this.screenToWorld(sx, sy, room);
      for (let i = spots.length - 1; i >= 0; i--) {
        const s = spots[i];
        if (wp.x >= s.x && wp.x <= s.x + s.w && wp.y >= s.y && wp.y <= s.y + s.h) {
          return { kind: 'spot3d', data: s };
        }
      }
      return null;
    }

    const polyHit = (pts) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i].x, yi = pts[i].y;
        const xj = pts[j].x, yj = pts[j].y;
        if (((yi > sy) !== (yj > sy)) && (sx < (xj - xi) * (sy - yi) / ((yj - yi) || 1e-6) + xi)) {
          inside = !inside;
        }
      }
      return inside;
    };

    for (let i = spots.length - 1; i >= 0; i--) {
      const s = spots[i];
      for (const zCheck of [34, 16, 7, 1]) {
        const pts = [
          this.worldToScreen(s.x, s.y, room, zCheck),
          this.worldToScreen(s.x + s.w, s.y, room, zCheck),
          this.worldToScreen(s.x + s.w, s.y + s.h, room, zCheck),
          this.worldToScreen(s.x, s.y + s.h, room, zCheck)
        ];
        if (polyHit(pts)) return { kind: 'spot3d', data: s };
      }
    }
    return null;
  }

  _drawDeskWithDualMonitors3D(ctx, room, x, y, w, h, label) {
    for (const [lx, ly] of [[x + 4, y + 4], [x + w - 8, y + 4], [x + 4, y + h - 8], [x + w - 8, y + h - 8]]) {
      this._drawIsoPrism(ctx, room, lx, ly, 4, 4, 0, 16, '#475569', '#334155', '#1e293b', null, 0.96);
    }
    this._drawIsoPrism(ctx, room, x, y, w, h, 16, 4, '#f8fafc', '#cbd5e1', '#94a3b8', '#475569', 0.99);

    for (const mx of [x + 12, x + 44]) {
      this._drawIsoPrism(ctx, room, mx + 8, y + 7, 8, 5, 20, 3, '#334155', '#1e293b', '#0f172a', null, 0.98);
      this._drawIsoPrism(ctx, room, mx, y + 5, 24, 4, 23, 15, '#0f172a', '#1e293b', '#334155', '#0284c7', 0.99);
      this._drawIsoPrism(ctx, room, mx + 2, y + 6, 20, 2, 25, 11, '#38bdf8', '#0284c7', '#0369a1', '#e0f2fe', 0.99);
    }

    this._drawIsoPrism(ctx, room, x + 22, y + 18, 28, 10, 20, 2.5, '#e2e8f0', '#64748b', '#475569', '#1e293b', 0.98);
    this._drawIsoPrism(ctx, room, x + w - 22, y + 6, 15, 26, 20, 19, '#f1f5f9', '#64748b', '#475569', '#1e293b', 0.99);
    this._drawIsoPrism(ctx, room, x + w - 18, y + 10, 6, 3, 35, 3, '#22c55e', '#16a34a', '#15803d', null, 0.99);

    const chX = x + w * 0.5 - 11;
    const chY = y + h + 4;
    this._drawIsoPrism(ctx, room, chX, chY, 22, 18, 0, 10, '#1e293b', '#0f172a', '#334155', '#64748b', 0.98);
    this._drawIsoPrism(ctx, room, chX, chY + 12, 22, 5, 10, 14, '#0284c7', '#0369a1', '#1e3a8a', '#bae6fd', 0.99);

    if (label) {
      const lp = this.worldToScreen(x + w * 0.5, y + h * 0.5, room, 42);
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.font = '700 9px "Inter","Segoe UI",system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, lp.x, lp.y);
      ctx.restore();
    }
  }

  _drawBarbellSet3D(ctx, room, x, y) {
    this._drawIsoPrism(ctx, room, x - 15, y - 10, 150, 105, 8, 4, '#cbd5e1', '#64748b', '#475569', '#334155', 0.96);
    this._drawIsoPrism(ctx, room, x + 22, y + 18, 8, 10, 12, 28, '#334155', '#1e293b', '#0f172a', '#64748b', 0.99);
    this._drawIsoPrism(ctx, room, x + 90, y + 18, 8, 10, 12, 28, '#334155', '#1e293b', '#0f172a', '#64748b', 0.99);
    this._drawIsoPrism(ctx, room, x + 6, y + 21, 108, 4, 34, 4, '#f8fafc', '#94a3b8', '#64748b', '#334155', 0.99);
    for (const bx of [x + 14, x + 22, x + 94, x + 102]) {
      this._drawIsoPrism(ctx, room, bx, y + 15, 5, 16, 28, 16, '#ea580c', '#c2410c', '#9a3412', '#1e293b', 0.99);
    }
  }

  _drawNailsBench3D(ctx, room, x, y) {
    for (const [lx, ly] of [[x + 4, y + 4], [x + 112, y + 4], [x + 4, y + 66], [x + 112, y + 66]]) {
      this._drawIsoPrism(ctx, room, lx, ly, 4, 4, 8, 14, '#475569', '#334155', '#1e293b', null, 0.96);
    }
    this._drawIsoPrism(ctx, room, x, y, 120, 74, 22, 5, '#f3eadc', '#cbb799', '#b8a182', '#7c552d', 0.99);
    for (let k = 0; k < 6; k++) {
      const gx = x + 16 + k * 16;
      this._drawIsoPrism(ctx, room, gx, y + 28, 4, 18, 27, 4, '#e2e8f0', '#64748b', '#475569', '#1e293b', 0.99);
      this._drawIsoPrism(ctx, room, gx - 1.5, y + 26, 7, 4, 31, 2, '#f97316', '#ea580c', '#c2410c', null, 0.99);
    }
  }

  _renderFloor1Full3D(ctx, room, x0, y0, x1, y1, wallH, hoveredItem) {
    const font = '"Inter","Segoe UI",system-ui,-apple-system,sans-serif';

    const drawBadge = (wx, wy, wz, text, bgCol, textCol, borderCol) => {
      const p = this.worldToScreen(wx, wy, room, wz);
      ctx.save();
      ctx.font = `700 9.5px ${font}`;
      const padX = 7;
      const tw = ctx.measureText(text).width + padX * 2;
      const th = 16;
      ctx.fillStyle = bgCol;
      this.roundRect(ctx, p.x - tw * 0.5, p.y - th * 0.5, tw, th, 4, true, false);
      if (borderCol) {
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = 1;
        this.roundRect(ctx, p.x - tw * 0.5, p.y - th * 0.5, tw, th, 4, false, true);
      }
      ctx.fillStyle = textCol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, p.x, p.y + 0.5);
      ctx.restore();
    };

    const drawWindow3D = (wx, wy, ww, wh, zB, hW) => {
      this._drawIsoPrism(ctx, room, wx, wy, ww, wh, zB, hW, '#e0f2fe', '#7dd3fc', '#38bdf8', '#0284c7', 0.85);
    };

    if (room.id === 'floor1_corridor') {
      // Внешние стены по краям этажа с окнами
      this._drawIsoPrism(ctx, room, 32, 56, 892, 6, 0, 24, '#f3eadc', '#cbb799', '#b8a182', 'rgba(30,58,138,0.3)', 0.98);
      for (const wx of [125, 290, 455, 620, 780]) {
        drawWindow3D(wx, 55, 44, 7, 7, 12);
      }
      this._drawIsoPrism(ctx, room, 32, 56, 6, 476, 0, 24, '#f3eadc', '#cbb799', '#b8a182', 'rgba(30,58,138,0.3)', 0.98);
      this._drawIsoPrism(ctx, room, 918, 56, 6, 476, 0, 24, '#f3eadc', '#cbb799', '#b8a182', 'rgba(30,58,138,0.3)', 0.98);
      // Передняя нижняя стена этажа — полупрозрачная с окнами
      this._drawIsoPrism(ctx, room, 32, 526, 892, 6, 0, 18, 'rgba(243,234,220,0.32)', 'rgba(203,183,153,0.25)', 'rgba(184,161,130,0.25)', 'rgba(30,58,138,0.2)', 0.32);
      for (const wx of [155, 345, 535, 725]) {
        drawWindow3D(wx, 525, 48, 7, 6, 10);
      }

      // Коридор (y: 212..366)
      this._drawIsoPrism(ctx, room, 36, 212, 884, 154, 0, 3, '#e0f2fe', '#bae6fd', '#93c5fd', 'rgba(30,58,138,0.25)', 0.96);

      // Зона отдыха (Д • *) — открыта в сторону коридора без смежной стены
      this._drawIsoPrism(ctx, room, 166, 62, 62, 148, 0, 3, '#f0f9ff', '#bfdbfe', '#93c5fd', '#60a5fa', 0.92);
      this._drawIsoPrism(ctx, room, 172, 74, 46, 16, 3, 11, '#dbeafe', '#60a5fa', '#2563eb', '#1d4ed8', 0.98);
      this._drawIsoPrism(ctx, room, 172, 90, 16, 40, 3, 11, '#dbeafe', '#60a5fa', '#2563eb', '#1d4ed8', 0.98);
      this._drawIsoPrism(ctx, room, 204, 108, 16, 16, 3, 9, '#f3eadc', '#cbb799', '#b8a182', '#7c552d', 0.98);
      this._drawIsoPrism(ctx, room, 206, 110, 12, 12, 12, 12, '#4ade80', '#22c55e', '#16a34a', '#15803d', 0.98);
      drawBadge(197, 50, 24, 'Д • *', 'rgba(239,246,255,0.95)', '#1e3a8a', '#60a5fa');

      // Кабинеты вдоль коридора: стены с дверями, боковые перегородки и полупрозрачные передние границы
      const spots = this._getFloor1InteractiveSpots3D(room, x0, y0, x1, y1);
      for (const s of spots) {
        const isOr = s.accent === 'orange';
        const isHov = hoveredItem && hoveredItem.id === s.id;
        const isSel = this.editMode && this.selectedId === s.id;
        const isTopRow = s.y < 212;
        const topC = isOr ? (isHov ? '#fed7aa' : '#fff7ed') : (isHov ? '#dbeafe' : '#ffffff');
        const leftC = isOr ? '#fdba74' : '#93c5fd';
        const rightC = isOr ? '#fb923c' : '#60a5fa';

        this._drawIsoPrism(ctx, room, s.x, s.y, s.w, s.h, 1, 6, topC, leftC, rightC, isSel ? '#facc15' : (isOr ? '#ea580c' : '#2563eb'), 0.96);

        const wallCorY = isTopRow ? (s.y + s.h - 4) : s.y;
        const doorW = Math.min(28, Math.max(16, s.w * 0.28));
        const doorX = s.x + s.w * 0.5 - doorW * 0.5;
        const leftSegW = Math.max(0, doorX - s.x);
        const rightSegW = Math.max(0, (s.x + s.w) - (doorX + doorW));
        if (leftSegW > 2) {
          this._drawIsoPrism(ctx, room, s.x, wallCorY, leftSegW, 4, 7, 22, '#f3eadc', '#cbb799', '#b8a182', 'rgba(30,58,138,0.28)', 0.97);
        }
        if (rightSegW > 2) {
          this._drawIsoPrism(ctx, room, doorX + doorW, wallCorY, rightSegW, 4, 7, 22, '#f3eadc', '#cbb799', '#b8a182', 'rgba(30,58,138,0.28)', 0.97);
        }
        this._drawIsoPrism(ctx, room, doorX, wallCorY, doorW, 4, 7, 22, '#d6ad7e', '#b88958', '#9c7348', '#7c552d', 0.99);

        this._drawIsoPrism(ctx, room, s.x, s.y, 4, s.h, 7, 22, '#f3eadc', '#cbb799', '#b8a182', 'rgba(30,58,138,0.28)', 0.97);
        this._drawIsoPrism(ctx, room, s.x + s.w - 4, s.y, 4, s.h, 7, 22, '#f3eadc', '#cbb799', '#b8a182', 'rgba(30,58,138,0.28)', 0.97);

        this._drawIsoPrism(ctx, room, s.x, s.y + s.h - 4, s.w, 4, 7, 14, 'rgba(243,234,220,0.32)', 'rgba(203,183,153,0.25)', 'rgba(184,161,130,0.25)', 'rgba(30,58,138,0.2)', 0.32);

        const badgeBg = isOr ? 'rgba(154, 52, 18, 0.92)' : 'rgba(15, 23, 42, 0.9)';
        const badgeBorder = isSel ? '#facc15' : (isHov ? '#38bdf8' : (isOr ? '#fdba74' : '#38bdf8'));
        drawBadge(s.x + s.w * 0.5, s.y + s.h * 0.5, 34, `${s.num} • ${s.title.split(' (')[0]}`, badgeBg, '#ffffff', badgeBorder);
      }

      for (const w of (room.walls || [])) {
        const wx = Math.min(w.x1, w.x2);
        const wy = Math.min(w.y1, w.y2);
        const ww = Math.max(6, Math.abs(w.x2 - w.x1) || (w.thickness || 6));
        const wh = Math.max(6, Math.abs(w.y2 - w.y1) || (w.thickness || 6));
        this._drawIsoPrism(ctx, room, wx, wy, ww, wh, 7, 22, '#f3eadc', '#cbb799', '#b8a182', '#1d4ed8', 0.96);
      }
    }

    if (room.id === 'floor1_suite') {
      // Общий пол Чайхоны
      this._drawIsoPrism(ctx, room, 60, 70, 840, 520, 0, 4, '#f4f7fd', '#cfd8e8', '#aebbd3', '#94a3b8', 0.98);

      // 1. Кухонька (левый верх)
      this._drawIsoPrism(ctx, room, 90, 90, 290, 180, 4, 3, '#fff7ed', '#fdba74', '#fb923c', '#ea580c', 0.95);
      this._drawIsoPrism(ctx, room, 110, 100, 250, 34, 7, 20, '#f3eadc', '#cbb799', '#b8a182', '#7c552d', 0.98); // столешница
      this._drawIsoPrism(ctx, room, 122, 106, 46, 22, 27, 3, '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb', 0.98);   // мойка
      this._drawIsoPrism(ctx, room, 250, 102, 34, 28, 27, 30, '#1e293b', '#334155', '#0f172a', '#475569', 0.98); // кофемашина
      this._drawIsoPrism(ctx, room, 254, 108, 12, 14, 30, 3, '#fb923c', '#f97316', '#ea580c', null, 0.98);
      this._drawIsoPrism(ctx, room, 300, 104, 50, 26, 27, 34, '#e2e8f0', '#94a3b8', '#64748b', '#475569', 0.98); // холодильник
      this._drawIsoPrism(ctx, room, 150, 170, 76, 44, 4, 16, '#ffffff', '#cbd5e1', '#94a3b8', '#64748b', 0.98);   // обеденный стол
      this._drawIsoPrism(ctx, room, 160, 224, 16, 16, 4, 14, '#1e293b', '#334155', '#0f172a', '#64748b', 0.98);
      this._drawIsoPrism(ctx, room, 200, 224, 16, 16, 4, 14, '#1e293b', '#334155', '#0f172a', '#64748b', 0.98);

      // 2. Спуск в прессовый зал (правый верх) — лестница вниз со ступенями и перилами
      this._drawIsoPrism(ctx, room, 495, 95, 190, 130, 4, 3, '#ffedd5', '#fdba74', '#fb923c', '#ea580c', 0.9);
      for (let i = 0; i < 6; i++) {
        const stepH = 18 - i * 2.6;
        this._drawIsoPrism(ctx, room, 512 + i * 26, 116, 24, 88, 4, stepH, i % 2 ? '#fed7aa' : '#ffedd5', '#ea580c', '#c2410c', '#9a3412', 0.98);
      }
      this._drawIsoPrism(ctx, room, 512, 108, 168, 5, 22, 4, '#7c2d12', '#9a3412', '#7c2d12', null, 0.95);
      this._drawIsoPrism(ctx, room, 512, 206, 168, 5, 22, 4, '#7c2d12', '#9a3412', '#7c2d12', null, 0.95);
      // стрелка вниз на лестнице
      const sp = this.worldToScreen(596, 160, room, 26);
      ctx.save();
      ctx.fillStyle = 'rgba(154,52,18,0.95)';
      this.roundRect(ctx, sp.x - 78, sp.y - 10, 156, 20, 10, true, false);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 10px "Inter","Segoe UI",system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('↓ СПУСК В ПРЕССОВЫЙ ЗАЛ', sp.x, sp.y + 3.5);
      ctx.restore();

      // 3. Зона Сани: верстак электронщика с 3D-принтером и паяльной станцией (левый низ)
      this._drawIsoPrism(ctx, room, 90, 300, 310, 260, 4, 3, '#f0f9ff', '#bae6fd', '#7dd3fc', '#0284c7', 0.95);
      // стеллаж с комплектующими на левой стене
      this._drawIsoPrism(ctx, room, 96, 318, 22, 100, 7, 46, '#cbd5e1', '#64748b', '#475569', '#334155', 0.98);
      for (let k = 0; k < 3; k++) {
        this._drawIsoPrism(ctx, room, 100, 326 + k * 28, 14, 18, 20 + k * 12, 8, ['#38bdf8', '#f59e0b', '#a78bfa'][k], '#475569', '#334155', null, 0.95);
      }
      // верстак
      this._drawIsoPrism(ctx, room, 136, 362, 228, 46, 7, 18, '#f3eadc', '#cbb799', '#b8a182', '#7c552d', 0.98);
      this._drawIsoPrism(ctx, room, 144, 408, 12, 12, 0, 10, '#475569', '#334155', '#1e293b', null, 0.98);
      this._drawIsoPrism(ctx, room, 344, 408, 12, 12, 0, 10, '#475569', '#334155', '#1e293b', null, 0.98);
      // 3D-принтер (портальный, с горячим соплом и печатаемой деталью)
      this._drawIsoPrism(ctx, room, 150, 368, 44, 34, 25, 6, '#1e293b', '#334155', '#0f172a', '#475569', 0.98); // основание
      this._drawIsoPrism(ctx, room, 152, 370, 6, 6, 31, 34, '#475569', '#334155', '#1e293b', null, 0.98);
      this._drawIsoPrism(ctx, room, 186, 370, 6, 6, 31, 34, '#475569', '#334155', '#1e293b', null, 0.98);
      this._drawIsoPrism(ctx, room, 150, 370, 44, 6, 62, 6, '#64748b', '#475569', '#334155', null, 0.98);
      this._drawIsoPrism(ctx, room, 168, 376, 12, 12, 47, 14, '#38bdf8', '#0284c7', '#0369a1', '#e0f2fe', 0.98);
      this._drawIsoPrism(ctx, room, 162, 390, 20, 10, 31, 8, this.t % 3 < 1.5 ? '#60a5fa' : '#3b82f6', '#2563eb', '#1d4ed8', null, 0.98);
      this._drawIsoPrism(ctx, room, 170, 392, 4, 4, 39, 3, '#fb923c', '#f97316', '#ea580c', null, 0.98);
      // паяльная станция (блок питания + подставка с паяльником)
      this._drawIsoPrism(ctx, room, 214, 368, 46, 32, 25, 14, '#ffedd5', '#fdba74', '#ea580c', '#9a3412', 0.98);
      this._drawIsoPrism(ctx, room, 218, 372, 18, 8, 39, 4, '#0f172a', '#1e293b', '#334155', '#38bdf8', 0.98);
      this._drawIsoPrism(ctx, room, 238, 372, 4, 4, 39, 14, '#e2e8f0', '#94a3b8', '#64748b', null, 0.98);
      this._drawIsoPrism(ctx, room, 234, 380, 10, 10, 39, 3, '#ea580c', '#c2410c', '#9a3412', null, 0.98);
      // табурет
      this._drawIsoPrism(ctx, room, 300, 430, 28, 28, 4, 14, '#1e293b', '#334155', '#0f172a', '#64748b', 0.98);
      // принтер/паяльник — кликабельные бейджи
      drawBadge(172, 356, 74, '3D-принтер', 'rgba(29,78,216,0.92)', '#ffffff', '#93c5fd');
      drawBadge(240, 356, 70, 'Пайка', 'rgba(154,52,18,0.92)', '#ffffff', '#fdba74');

      // 4. Офис Максима (правый низ) + лобби-переход
      this._drawIsoPrism(ctx, room, 70, 262, 770, 14, 4, 2, 'rgba(148,163,184,0.28)', 'rgba(148,163,184,0.24)', 'rgba(148,163,184,0.2)', null, 0.9);
      this._drawIsoPrism(ctx, room, 430, 290, 380, 290, 4, 3, '#ffffff', '#bfdbfe', '#93c5fd', '#1d4ed8', 0.95);
      this._drawDeskWithDualMonitors3D(ctx, room, 495, 380, 150, 46, '');
      this._drawIsoPrism(ctx, room, 760, 102, 24, 24, 4, 12, '#f3eadc', '#cbb799', '#b8a182', '#7c552d', 0.98); // растение в лобби
      this._drawIsoPrism(ctx, room, 764, 84, 16, 18, 16, 16, '#4ade80', '#22c55e', '#16a34a', '#15803d', 0.98);
      drawBadge(572, 362, 66, 'Максим • 2 монитора', 'rgba(15,23,42,0.88)', '#ffffff', '#60a5fa');
      drawBadge(200, 80, 28, 'Кухонька (К)', 'rgba(15,23,42,0.88)', '#ffffff', '#60a5fa');
      drawBadge(268, 80, 28, 'Кофе', 'rgba(154,52,18,0.9)', '#ffffff', '#fdba74');
      drawBadge(150, 250, 26, 'Зона Сани • Электроника', 'rgba(15,23,42,0.88)', '#ffffff', '#93c5fd');
    }

    if (room.id === 'floor1_nails') {
      this._drawIsoPrism(ctx, room, 120, 110, 460, 360, 0, 6, '#f0f9ff', '#bfdbfe', '#93c5fd', '#2563eb', 0.94);
      this._drawDeskWithDualMonitors3D(ctx, room, 175, 165, 130, 42, 'Рабочее место');
      this._drawNailsBench3D(ctx, room, 265, 265);
      drawBadge(325, 255, 36, 'Стенд: Сломай гвоздь (клик)', 'rgba(154,52,18,0.92)', '#ffffff', '#fdba74');
    }

    if (room.id === 'floor1_openspace') {
      this._drawIsoPrism(ctx, room, 90, 95, 760, 450, 0, 6, '#f8fafc', '#bfdbfe', '#93c5fd', '#2563eb', 0.94);
      const desks = [
        [150, 165, 'Рабочее место 1'],
        [490, 165, 'Рабочее место 2'],
        [150, 355, 'Рабочее место 3'],
        [490, 355, 'Рабочее место 4']
      ];
      for (const [dx, dy, lbl] of desks) {
        this._drawDeskWithDualMonitors3D(ctx, room, dx, dy, 136, 44, lbl);
      }
    }

    if (room.id === 'floor1_gym_office') {
      this._drawIsoPrism(ctx, room, 100, 100, 360, 420, 0, 6, '#f0f9ff', '#bfdbfe', '#93c5fd', '#2563eb', 0.94);
      this._drawDeskWithDualMonitors3D(ctx, room, 155, 175, 130, 42, 'Офисный стол');
      this._drawIsoPrism(ctx, room, 460, 100, 260, 420, 0, 6, '#fff7ed', '#fed7aa', '#fdba74', '#ea580c', 0.94);
      this._drawBarbellSet3D(ctx, room, 515, 225);
      drawBadge(580, 212, 42, 'Уголок со штангой (клик)', 'rgba(154,52,18,0.92)', '#ffffff', '#fdba74');
    }

    if (room.id === 'core_opening') {
      this._drawIsoPrism(ctx, room, x0 + 48, y0 + 54, 860, 165, 0, 10, '#fef3c7', '#d97706', '#b45309', '#92400e', 0.95);
      this._drawIsoPrism(ctx, room, x0 + 210, y0 + 340, 560, 125, 0, 12, '#e2e8f0', '#64748b', '#475569', '#334155', 0.95);
    }
  }

  _drawRichFigure(ctx, cx, footY, av, isLabCoat, phase, working, t, isHovered, nameLabel, s = 1, pose = 'stand', activity = 'idle') {
    const isSit = pose === 'sit_type';
    const isBar = pose === 'lift_barbell';
    if (isSit && (activity === 'idle' || activity === 'walk')) activity = 'typing';
    if (isBar && (activity === 'idle' || activity === 'walk')) activity = 'barbell';
    const walking = activity === 'walk' && !isSit && !isBar;
    const stride = (isSit || isBar) ? 0 : Math.sin(phase);
    const stepL = (isSit || isBar) ? 0 : Math.max(0, Math.cos(phase)) * 3.2 * s;
    const stepR = (isSit || isBar) ? 0 : Math.max(0, -Math.cos(phase)) * 3.2 * s;
    const bob = walking ? Math.abs(Math.cos(phase)) * 1.5 * s : Math.sin(t * 1.7) * 0.35 * s;
    const shirt = isLabCoat ? '#f8fafc' : (av.shirt || '#0284c7');
    const skin = av.skin || '#f1c29b';
    const hair = av.hair || '#1e293b';
    const pants = av.pants || '#0f172a';
    const shoe = '#111827';

    // Фазы действий
    const hp = (t % 1.3) / 1.3;
    let hammerAng = 0.35;
    if (hp < 0.5) hammerAng = 0.35 - (hp / 0.5) * 1.35;
    else if (hp < 0.62) hammerAng = -1.0 + ((hp - 0.5) / 0.12) * 1.75;
    else hammerAng = 0.75 - ((hp - 0.62) / 0.38) * 0.4;
    const hammerImpact = hp >= 0.5 && hp < 0.7;
    const lift = 0.5 + 0.5 * Math.sin(t * 2.3 - Math.PI / 2);

    // Геометрия
    const sitDrop = isSit ? 7.5 * s : 0;
    const lean = activity === 'microscope' ? 2.6 * s : (activity === 'soldering' || activity === 'nails' || activity === 'printer') ? 1.2 * s : 0;
    const hipDrop = isBar ? (1 - lift) * 2.2 * s : 0;
    const hipY = footY - 14.5 * s - bob + sitDrop + hipDrop;
    const shY = hipY - 13.5 * s;
    const neckY = shY - 2.8 * s;
    const headY = shY - 10.5 * s + (isSit ? Math.sin(t * 1.9) * 0.35 * s : 0);
    const headX = cx - lean;

    ctx.save();
    if (isHovered) { ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 15; }

    // Тень
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx + 2 * s, footY + 1.5 * s, (isSit ? 17 : 15) * s, 5.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Мебель для сидящей позы
    if (isSit) {
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath();
      ctx.moveTo(cx - 10 * s, footY + 1 * s); ctx.lineTo(cx + 8 * s, footY + 1 * s);
      ctx.moveTo(cx + 2 * s, footY + 1 * s); ctx.lineTo(cx + 2 * s, hipY + 3 * s);
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      this.roundRect(ctx, cx - 13 * s, shY - 5 * s, 8 * s, 21 * s, 3 * s, true, false);
      ctx.strokeStyle = 'rgba(91,140,255,0.75)';
      ctx.lineWidth = 1 * s;
      this.roundRect(ctx, cx - 13 * s, shY - 5 * s, 8 * s, 21 * s, 3 * s, false, true);
      ctx.fillStyle = '#cbb799';
      this.roundRect(ctx, cx - 26 * s, shY + 5.5 * s, 18 * s, 3.2 * s, 1.5 * s, true, false);
      ctx.fillStyle = '#0f172a';
      this.roundRect(ctx, cx - 26 * s, shY - 3 * s, 4 * s, 10 * s, 1.2 * s, true, false);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx - 25.2 * s, shY - 2 * s, 2.4 * s, 8 * s);
    }

    // Ноги
    const hipLX = cx - 4.5 * s;
    const hipRX = cx + 4.5 * s;
    let kneeLX, kneeLY, footLX, footLY, kneeRX, kneeRY, footRX, footRY;
    if (isSit) {
      kneeLX = cx + 6.5 * s; kneeLY = hipY + 1 * s; footLX = cx + 7.5 * s; footLY = footY;
      kneeRX = cx + 9 * s; kneeRY = hipY + 2 * s; footRX = cx + 10 * s; footRY = footY;
    } else if (isBar) {
      kneeLX = cx - 6.5 * s; kneeLY = footY - 7 * s; footLX = cx - 7.5 * s; footLY = footY;
      kneeRX = cx + 6.5 * s; kneeRY = footY - 7 * s; footRX = cx + 7.5 * s; footRY = footY;
    } else {
      footLX = cx - 4.8 * s - stride * 5.2 * s;
      footLY = footY - stepL;
      footRX = cx + 4.8 * s + stride * 5.2 * s;
      footRY = footY - stepR;
      kneeLX = (hipLX + footLX) * 0.5 - 1 * s; kneeLY = footY - 7.2 * s - bob * 0.5;
      kneeRX = (hipRX + footRX) * 0.5 + 1 * s; kneeRY = footY - 7.2 * s - bob * 0.5;
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = pants;
    ctx.lineWidth = 4.6 * s;
    ctx.beginPath();
    ctx.moveTo(hipLX, hipY); ctx.lineTo(kneeLX, kneeLY); ctx.lineTo(footLX, footLY);
    ctx.moveTo(hipRX, hipY); ctx.lineTo(kneeRX, kneeRY); ctx.lineTo(footRX, footRY);
    ctx.stroke();
    ctx.fillStyle = shoe;
    ctx.beginPath();
    ctx.ellipse(footLX + 1.6 * s, footLY + 0.8 * s, 4.2 * s, 2.1 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(footRX + 1.6 * s, footRY + 0.8 * s, 4.2 * s, 2.1 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Торс
    const torsoW = 20.5 * s, torsoH = 15 * s;
    const torsoX = cx - torsoW * 0.5 - lean * 0.5;
    const torsoY = shY - 1 * s;
    const tGrad = ctx.createLinearGradient(torsoX, torsoY, torsoX + torsoW, torsoY + torsoH);
    tGrad.addColorStop(0, shirt);
    tGrad.addColorStop(1, isLabCoat ? '#cbd5e1' : 'rgba(15,23,42,0.30)');
    ctx.fillStyle = shirt;
    this.roundRect(ctx, torsoX, torsoY, torsoW, torsoH, 5.5 * s, true, false);
    ctx.fillStyle = tGrad;
    this.roundRect(ctx, torsoX, torsoY, torsoW, torsoH, 5.5 * s, true, false);
    if (isLabCoat) {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.1 * s;
      ctx.beginPath();
      ctx.moveTo(cx - lean * 0.5, torsoY + 1 * s);
      ctx.lineTo(cx - lean * 0.5, torsoY + torsoH - 1 * s);
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(cx - 3.4 * s - lean * 0.5, torsoY);
      ctx.lineTo(cx - lean * 0.5, torsoY + 3.2 * s);
      ctx.lineTo(cx + 3.4 * s - lean * 0.5, torsoY);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
      ctx.lineWidth = 1.4 * s;
      ctx.beginPath();
      ctx.moveTo(torsoX + 2.5 * s, torsoY + torsoH - 3 * s);
      ctx.lineTo(torsoX + torsoW - 2.5 * s, torsoY + torsoH - 3 * s);
      ctx.stroke();
    }
    ctx.strokeStyle = isHovered ? '#38bdf8' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = (isHovered ? 2.1 : 1.2) * s;
    this.roundRect(ctx, torsoX, torsoY, torsoW, torsoH, 5.5 * s, false, true);

    // Шея и голова
    ctx.fillStyle = skin;
    ctx.fillRect(headX - 2.6 * s, neckY, 5.2 * s, 3.6 * s);
    const headR = 7.2 * s;
    ctx.beginPath(); ctx.arc(headX, headY, headR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a';
    const eyeShift = isSit ? 0.8 * s : (lean > 0 ? -0.8 * s : 0);
    ctx.beginPath();
    ctx.arc(headX - 2.1 * s + eyeShift, headY + 0.6 * s, 1.05 * s, 0, Math.PI * 2);
    ctx.arc(headX + 2.3 * s + eyeShift, headY + 0.6 * s, 1.05 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(headX, headY - 1.4 * s, headR * 1.04, Math.PI * 0.96, Math.PI * 2.04);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.arc(headX - 2.6 * s, headY - 3.6 * s, 2.2 * s, 0, Math.PI * 2); ctx.fill();

    // Руки
    const shLX = torsoX + 1.8 * s, shRX = torsoX + torsoW - 1.8 * s;
    const shY0 = shY + 1.5 * s;
    let elbL, handL, elbR, handR;
    const drawHand = (x, y, rot = 0) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.1 * s, 2.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-1.2 * s, -1.8 * s, 1.5 * s, 1.1 * s, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    const drawArm = (x0, y0, x1, y1, x2, y2) => {
      ctx.strokeStyle = shirt;
      ctx.lineWidth = 4 * s;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      ctx.strokeStyle = isLabCoat ? '#e2e8f0' : 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 4.4 * s;
      ctx.beginPath();
      ctx.moveTo(x2 - ux * 3.2 * s, y2 - uy * 3.2 * s);
      ctx.lineTo(x2 - ux * 1.2 * s, y2 - uy * 1.2 * s);
      ctx.stroke();
    };

    const act = isSit ? 'typing' : (isBar ? 'barbell' : activity);
    let prop = null;
    if (act === 'typing') {
      const tapL = Math.sin(t * 9.5);
      const tapR = Math.sin(t * 9.5 + 1.9);
      elbL = [cx - 5 * s, shY + 5.5 * s];
      handL = [cx - 8.5 * s + tapL * 0.6 * s, shY + 8.6 * s + Math.max(0, tapL) * 1.3 * s];
      elbR = [cx + 1.5 * s, shY + 5.5 * s];
      handR = [cx - 1.5 * s + tapR * 0.6 * s, shY + 9.2 * s + Math.max(0, tapR) * 1.3 * s];
    } else if (act === 'barbell') {
      const barY = shY - (2 + lift * 10) * s;
      const bend = 1 - lift;
      elbL = [cx - (12 + bend * 3) * s, (shY + barY) * 0.5 + (2 + bend * 3) * s];
      handL = [cx - 9 * s, barY];
      elbR = [cx + (12 + bend * 3) * s, (shY + barY) * 0.5 + (2 + bend * 3) * s];
      handR = [cx + 9 * s, barY];
      prop = { type: 'bar', y: barY };
    } else if (act === 'nails') {
      const pull = Math.sin(t * 3.2);
      elbL = [cx - 9 * s, shY + 6.5 * s];
      handL = [cx - 14 * s, shY + 10.5 * s];
      elbR = [cx + 3 * s, shY + 5.5 * s];
      handR = [cx - 7 * s, shY + 6.5 * s - pull * 2.2 * s];
      prop = { type: 'bendnail', pull };
    } else if (act === 'soldering') {
      const jx = Math.sin(t * 12) * 1.0 * s, jy = Math.cos(t * 14) * 0.7 * s;
      elbL = [cx - 9 * s, shY + 6.5 * s];
      handL = [cx - 12.5 * s, shY + 9.5 * s];
      elbR = [cx + 3 * s, shY + 5.5 * s];
      handR = [cx - 8 * s + jx, shY + 7.5 * s + jy];
      prop = { type: 'iron' };
    } else if (act === 'printer') {
      const px = Math.sin(t * 2.2) * 1.6 * s, py = Math.cos(t * 1.7) * 1.2 * s;
      elbL = [cx - 8 * s, shY + 7 * s];
      handL = [cx - 9 * s, shY + 11.5 * s];
      elbR = [cx + 3 * s, shY + 5.5 * s];
      handR = [cx - 9 * s + px, shY + 7 * s + py];
    } else if (act === 'microscope') {
      const ang = t * 3;
      elbL = [cx - 9 * s, shY + 7 * s];
      handL = [cx - 12 * s, shY + 11 * s];
      elbR = [cx + 2 * s, shY + 6 * s];
      handR = [cx - 11 * s + Math.cos(ang) * 1.4 * s, shY + 9.5 * s + Math.sin(ang) * 1.4 * s];
    } else if (act === 'work') {
      const m = Math.sin(t * 4.2);
      elbL = [cx - 9 * s, shY + 6.5 * s];
      handL = [cx - 6 * s, shY + 10.5 * s + m * 1.0 * s];
      elbR = [cx + 9 * s, shY + 6.5 * s];
      handR = [cx + 5 * s, shY + 10.5 * s - m * 1.0 * s];
      prop = { type: 'sample' };
    } else {
      elbL = [shLX - 2.5 * s + stride * 2.5 * s, shY + 6.5 * s];
      elbR = [shRX + 2.5 * s - stride * 2.5 * s, shY + 6.5 * s];
      handL = [elbL[0] - 0.5 * s + stride * 2.6 * s, shY + 11.8 * s - stride * 1.4 * s + Math.sin(t * 1.7) * 0.3 * s];
      handR = [elbR[0] + 0.5 * s - stride * 2.6 * s, shY + 11.8 * s + stride * 1.4 * s + Math.sin(t * 1.7) * 0.3 * s];
    }

    drawArm(shLX, shY0, elbL[0], elbL[1], handL[0], handL[1]);
    drawArm(shRX, shY0, elbR[0], elbR[1], handR[0], handR[1]);

    if (prop && prop.type === 'bar') {
      const barY = prop.y;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath(); ctx.moveTo(handL[0] - 9 * s, barY); ctx.lineTo(handR[0] + 9 * s, barY); ctx.stroke();
      for (const px of [handL[0] - 9 * s, handR[0] + 8 * s]) {
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(px - 1.8 * s, barY - 5.5 * s, 3.6 * s, 11 * s);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(px - 3.2 * s, barY - 4.2 * s, 1.4 * s, 8.4 * s);
      }
    } else if (prop && prop.type === 'hammer') {
      ctx.save();
      ctx.translate(handR[0], handR[1]);
      ctx.rotate(hammerAng);
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 2.2 * s;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-1 * s, -11 * s); ctx.stroke();
      ctx.fillStyle = '#64748b';
      this.roundRect(ctx, -7 * s, -14.5 * s, 12 * s, 5 * s, 1.4 * s, true, false);
      ctx.fillStyle = '#94a3b8';
      this.roundRect(ctx, -7 * s, -14.5 * s, 12 * s, 1.8 * s, 1 * s, true, false);
      ctx.restore();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath(); ctx.moveTo(cx - 20 * s, shY + 12.5 * s); ctx.lineTo(cx - 8 * s, shY + 12.5 * s); ctx.stroke();
      if (prop.impact && working) {
        ctx.fillStyle = 'rgba(251,191,36,0.9)';
        for (let i = 0; i < 4; i++) {
          const a = -Math.PI * 0.15 - i * 0.35;
          ctx.beginPath();
          ctx.arc(cx - 12 * s + Math.cos(a) * 5 * s, shY + 11 * s + Math.sin(a) * 5 * s, 1.1 * s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (prop && prop.type === 'bendnail') {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 22 * s, shY + 12 * s);
      ctx.lineTo(cx - 12 * s, shY + 12 * s);
      ctx.lineTo(handR[0] - 1 * s, handR[1] + 1 * s);
      ctx.stroke();
      if (Math.abs(prop.pull) > 0.86) {
        ctx.fillStyle = 'rgba(251,191,36,0.85)';
        ctx.beginPath(); ctx.arc(cx - 12 * s, shY + 12 * s, 1.6 * s, 0, Math.PI * 2); ctx.fill();
      }
    } else if (prop && prop.type === 'iron') {
      ctx.save();
      ctx.translate(handR[0], handR[1]);
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 2.4 * s;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(1 * s, 1.5 * s); ctx.lineTo(-3.4 * s, -3.6 * s); ctx.stroke();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath(); ctx.moveTo(-3.4 * s, -3.6 * s); ctx.lineTo(-7 * s, -7.4 * s); ctx.stroke();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath(); ctx.arc(-7 * s, -7.4 * s, 1.2 * s, 0, Math.PI * 2); ctx.fill();
      const smoke = (t * 0.8) % 1;
      ctx.fillStyle = `rgba(226,232,240,${0.45 * (1 - smoke)})`;
      ctx.beginPath();
      ctx.arc(-7 * s + Math.sin(smoke * 6) * 1.5 * s, -9 * s - smoke * 9 * s, 1.3 * s + smoke * 1.6 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (prop && prop.type === 'sample') {
      ctx.strokeStyle = '#a8a29e';
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath(); ctx.moveTo(handL[0], handL[1]); ctx.lineTo(handR[0], handR[1]); ctx.stroke();
      ctx.fillStyle = '#78716c';
      ctx.beginPath(); ctx.arc((handL[0] + handR[0]) * 0.5, (handL[1] + handR[1]) * 0.5, 2.2 * s, 0, Math.PI * 2); ctx.fill();
    }

    // Кисти
    drawHand(handL[0], handL[1], Math.PI * 0.5);
    drawHand(handR[0], handR[1], -Math.PI * 0.5);

    ctx.shadowBlur = 0;

    if (nameLabel) {
      ctx.font = `700 ${Math.round(10.5 * Math.max(0.9, Math.min(1.25, s)))}px "Inter","Segoe UI",system-ui,sans-serif`;
      const tw = ctx.measureText(nameLabel).width + 12;
      const tagY = headY - headR - 11 * s;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      this.roundRect(ctx, cx - tw * 0.5, tagY - 7, tw, 15, 5, true, false);
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 1;
      this.roundRect(ctx, cx - tw * 0.5, tagY - 7, tw, 15, 5, false, true);
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(nameLabel, cx, tagY + 3.5);
    }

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