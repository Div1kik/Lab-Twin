export class LabRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.t = 0;
    this.prevPos = new Map();
    this.walkPhase = new Map();

    // Free camera with pan, zoom, yaw (rotation) and pitch (tilt)
    this.cam = {
      x: 0,
      y: 0,
      zoom: 1.0,
      yaw: -0.06,
      pitch: 0.92
    };
    this._dragMode = null; // 'pan' | 'orbit' | null
    this._dragStart = { x: 0, y: 0 };
    this._camStart = { x: 0, y: 0, yaw: 0, pitch: 0 };
    this._spaceDown = false;
    this._bindCamera();
  }

  _bindCamera() {
    if (!this.canvas || this._bound) return;
    this._bound = true;

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') this._spaceDown = true;
      if (e.key === 'q' || e.key === 'Q' || e.key === 'й' || e.key === 'Й') {
        this.cam.yaw = Math.max(-0.38, this.cam.yaw - 0.04);
      }
      if (e.key === 'e' || e.key === 'E' || e.key === 'у' || e.key === 'У') {
        this.cam.yaw = Math.min(0.38, this.cam.yaw + 0.04);
      }
      if (e.key === 'z' || e.key === 'Z' || e.key === 'я' || e.key === 'Я') {
        this.cam.pitch = Math.max(0.68, this.cam.pitch - 0.04);
      }
      if (e.key === 'x' || e.key === 'X' || e.key === 'ч' || e.key === 'Ч') {
        this.cam.pitch = Math.min(1.15, this.cam.pitch + 0.04);
      }
      if (e.key === 'r' || e.key === 'R' || e.key === 'к' || e.key === 'К') {
        this.resetCamera();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') this._spaceDown = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0 && e.shiftKey) {
        this._dragMode = 'orbit';
      } else if (e.button === 2 || e.button === 1 || (e.button === 0 && this._spaceDown)) {
        this._dragMode = 'pan';
      } else {
        this._dragMode = null;
        return;
      }
      this._dragStart = { x: e.clientX, y: e.clientY };
      this._camStart = {
        x: this.cam.x,
        y: this.cam.y,
        yaw: this.cam.yaw,
        pitch: this.cam.pitch
      };
      this.canvas.style.cursor = 'grabbing';
      e.preventDefault();
    });

    window.addEventListener('mousemove', (e) => {
      if (!this._dragMode) return;
      const dx = e.clientX - this._dragStart.x;
      const dy = e.clientY - this._dragStart.y;
      if (this._dragMode === 'pan') {
        this.cam.x = this._camStart.x + dx;
        this.cam.y = this._camStart.y + dy;
      } else if (this._dragMode === 'orbit') {
        this.cam.yaw = Math.max(-0.4, Math.min(0.4, this._camStart.yaw + dx * 0.003));
        this.cam.pitch = Math.max(0.68, Math.min(1.15, this._camStart.pitch + dy * 0.003));
      }
    });

    window.addEventListener('mouseup', () => {
      if (this._dragMode) {
        this._dragMode = null;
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
    this.cam.yaw = -0.06;
    this.cam.pitch = 0.92;
  }

  // Projects world coordinates (x, y, z) using free camera pan, zoom, yaw and pitch
  project(x, y, z = 0, width = 1040, height = 560) {
    const cx = width * 0.5;
    const cy = height * 0.52;
    const dx = x - cx;
    const dy = y - cy;

    const cosY = Math.cos(this.cam.yaw);
    const sinY = Math.sin(this.cam.yaw);
    const rx = dx * cosY - dy * sinY;
    const ry = (dx * sinY + dy * cosY) * this.cam.pitch;

    const liftZ = z * (0.65 + (1.15 - this.cam.pitch) * 0.75);
    const sx = cx + rx - liftZ * 0.16;
    const sy = cy + ry - liftZ * 0.82;

    return {
      x: cx + (sx - cx) * this.cam.zoom + this.cam.x,
      y: cy + (sy - cy) * this.cam.zoom + this.cam.y
    };
  }

  _normalizeLayout(equipmentList) {
    // Place shear device along a wall and mount its monitor on the wall nearby
    const shear = equipmentList.find((e) => e.id === 'shear_device');
    if (shear) {
      shear.x = 58;
      shear.y = 330;
    }
    const shearPc = equipmentList.find((e) => e.id === 'shear_pc' || e.name.toLowerCase().includes('пк сдвига'));
    if (shearPc) {
      shearPc.x = 34;
      shearPc.y = 265;
    }
  }

  render(room, equipmentList, staffList, hoveredItem) {
    this.t += 0.04;
    this._normalizeLayout(equipmentList);

    const ctx = this.ctx;
    const { width, height } = this.canvas;

    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = '#222831';
    ctx.fillRect(0, 0, width, height);

    const x0 = 32, x1 = width - 32;
    const y0 = 42, y1 = height - 22;

    const p00 = this.project(x0, y0, 0, width, height);
    const p10 = this.project(x1, y0, 0, width, height);
    const p11 = this.project(x1, y1, 0, width, height);
    const p01 = this.project(x0, y1, 0, width, height);

    const wallH = 26;
    const w00 = this.project(x0, y0, wallH, width, height);
    const w10 = this.project(x1, y0, wallH, width, height);
    const w01 = this.project(x0, y1, wallH, width, height);
    const w11 = this.project(x1, y1, wallH, width, height);

    // Volumetric back wall & left wall
    ctx.fillStyle = '#55606e';
    ctx.beginPath();
    ctx.moveTo(p00.x, p00.y); ctx.lineTo(p10.x, p10.y); ctx.lineTo(w10.x, w10.y); ctx.lineTo(w00.x, w00.y);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = '#46505c';
    ctx.beginPath();
    ctx.moveTo(p00.x, p00.y); ctx.lineTo(p01.x, p01.y); ctx.lineTo(w01.x, w01.y); ctx.lineTo(w00.x, w00.y);
    ctx.closePath(); ctx.fill();

    // Wall top rim
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w01.x, w01.y); ctx.lineTo(w00.x, w00.y); ctx.lineTo(w10.x, w10.y);
    ctx.stroke();

    // Wall-mounted monitor bracket next to shear device
    if (room.id === 'press_hall') {
      const mBase = this.project(34, 295, 14, width, height);
      const mScreen = this.project(46, 295, 18, width, height);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(mBase.x, mBase.y); ctx.lineTo(mScreen.x, mScreen.y); ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(mScreen.x - 6, mScreen.y - 10, 12, 16);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(mScreen.x - 4, mScreen.y - 8, 8, 11);
    }

    // Floor surface
    const floorGrad = ctx.createLinearGradient(0, p00.y, 0, p01.y);
    if (room.id === 'core_opening') {
      floorGrad.addColorStop(0, '#8b939e');
      floorGrad.addColorStop(1, '#b6bcc4');
    } else {
      floorGrad.addColorStop(0, '#939087');
      floorGrad.addColorStop(1, '#bfbbae');
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p00.x, p00.y); ctx.lineTo(p10.x, p10.y); ctx.lineTo(p11.x, p11.y); ctx.lineTo(p01.x, p01.y);
    ctx.closePath();
    ctx.fillStyle = floorGrad;
    ctx.fill();
    ctx.clip();

    // Perspective floor grid
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.1)';
    ctx.lineWidth = 1;
    for (let gx = x0 + 48; gx < x1; gx += 48) {
      const a = this.project(gx, y0, 0, width, height);
      const b = this.project(gx, y1, 0, width, height);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let gy = y0 + 48; gy < y1; gy += 48) {
      const a = this.project(x0, gy, 0, width, height);
      const b = this.project(x1, gy, 0, width, height);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    // Core opening trays & marking sheets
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
        }
      }
    }

    // Floor drainage trough in sample_prep
    if (room.id === 'sample_prep') {
      const d1 = this.project(70, 268, 0, width, height);
      const d2 = this.project(780, 268, 0, width, height);
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(d1.x, d1.y); ctx.lineTo(d2.x, d2.y); ctx.stroke();
    }

    // Zones
    for (const z of room.zones || []) {
      const z1 = this.project(z.x, z.y, 0, width, height);
      const z2 = this.project(z.x + z.w, z.y, 0, width, height);
      const z3 = this.project(z.x + z.w, z.y + z.h, 0, width, height);
      const z4 = this.project(z.x, z.y + z.h, 0, width, height);
      ctx.beginPath();
      ctx.moveTo(z1.x, z1.y); ctx.lineTo(z2.x, z2.y); ctx.lineTo(z3.x, z3.y); ctx.lineTo(z4.x, z4.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(51, 65, 85, 0.24)'; ctx.fill();
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.6; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
      z.label.split('\n').forEach((line, idx) => ctx.fillText(line, (z1.x + z3.x) * 0.5, z3.y - 20 + idx * 12));
    }

    ctx.restore();

    // Room floor outline
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p00.x, p00.y); ctx.lineTo(p10.x, p10.y); ctx.lineTo(p11.x, p11.y); ctx.lineTo(p01.x, p01.y);
    ctx.closePath(); ctx.stroke();

    // Volumetric internal walls
    for (const w of room.walls || []) {
      const hW = 22;
      const a0 = this.project(w.x1, w.y1, 0, width, height);
      const b0 = this.project(w.x2, w.y2, 0, width, height);
      const a1 = this.project(w.x1, w.y1, hW, width, height);
      const b1 = this.project(w.x2, w.y2, hW, width, height);

      ctx.fillStyle = '#475569';
      ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(b0.x, b0.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(a1.x, a1.y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(b1.x, b1.y); ctx.stroke();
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
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.6; ctx.stroke();
      for (let i = 1; i < 6; i++) {
        const sy = s.y + (s.h / 6) * i;
        const a = this.project(s.x, sy, i * 2.2, width, height);
        const b = this.project(s.x + s.w, sy, i * 2.2, width, height);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
      s.label.split('\n').forEach((line, idx) => ctx.fillText(line, (sp1.x + sp2.x) * 0.5, sp1.y - 14 + idx * 12));
    }

    // Smooth walk phase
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
      if (item.kind === 'eq') this.drawVolumetricInstrument(ctx, item.data, isHovered, width, height);
      else this.drawAvatar25D(ctx, item.data, isHovered, width, height);
    }

    // Camera HUD
    const zoomPct = Math.round(this.cam.zoom * 100);
    const yawDeg = Math.round((this.cam.yaw * 180) / Math.PI);
    const pitchPct = Math.round(this.cam.pitch * 100);
    const hudText = `Камера ${zoomPct}% · Поворот ${yawDeg}° · Наклон ${pitchPct}% · ПКМ/Wheel/Shift+ЛКМ/Q,E,Z,X/R`;
    ctx.font = '10px sans-serif';
    const hudW = ctx.measureText(hudText).width + 14;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    this.roundRect(ctx, 12, height - 26, hudW, 18, 4, true, false);
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.fillText(hudText, 19, height - 14);
  }

  getInstrumentTheme(eq) {
    if (eq.id === 'italian_press' || eq.id === 'shear_device') {
      return { top: '#f8fafc', side: '#cbd5e1', frame: '#0284c7', accent: '#38bdf8', dark: '#1e293b' };
    }
    if (eq.id === 'russian_press') {
      return { top: '#94a3b8', side: '#64748b', frame: '#334155', accent: '#cbd5e1', dark: '#1e293b' };
    }
    if (eq.id === 'chinese_press' || eq.id === 'txt_stand' || eq.id === 'deform_press') {
      return { top: '#e7decb', side: '#c8bca6', frame: '#15803d', accent: '#22c55e', dark: '#292524' };
    }
    return { top: '#e2e8f0', side: '#94a3b8', frame: '#475569', accent: '#38bdf8', dark: '#0f172a' };
  }

  drawVolumetricInstrument(ctx, eq, isHovered, width, height) {
    ctx.save();
    const { x, y, w, h } = eq;
    const th = this.getInstrumentTheme(eq);
    const zH = eq.id.includes('press') || eq.id === 'txt_stand' ? 18 : (eq.id.includes('table') || eq.id.includes('rack') ? 9 : 13);

    const p00 = this.project(x, y, 0, width, height);
    const p10 = this.project(x + w, y, 0, width, height);
    const p11 = this.project(x + w, y + h, 0, width, height);
    const p01 = this.project(x, y + h, 0, width, height);

    const t00 = this.project(x, y, zH, width, height);
    const t10 = this.project(x + w, y, zH, width, height);
    const t11 = this.project(x + w, y + h, zH, width, height);
    const t01 = this.project(x, y + h, zH, width, height);

    // Contact shadow on floor
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.beginPath();
    ctx.moveTo(p00.x + 5, p00.y + 5); ctx.lineTo(p10.x + 7, p10.y + 5);
    ctx.lineTo(p11.x + 7, p11.y + 7); ctx.lineTo(p01.x + 5, p01.y + 7);
    ctx.closePath(); ctx.fill();

    // Front vertical 2.5D thickness wall
    ctx.fillStyle = th.side;
    ctx.beginPath();
    ctx.moveTo(p01.x, p01.y); ctx.lineTo(p11.x, p11.y); ctx.lineTo(t11.x, t11.y); ctx.lineTo(t01.x, t01.y);
    ctx.closePath(); ctx.fill();

    // Top face
    ctx.fillStyle = th.top;
    ctx.beginPath();
    ctx.moveTo(t00.x, t00.y); ctx.lineTo(t10.x, t10.y); ctx.lineTo(t11.x, t11.y); ctx.lineTo(t01.x, t01.y);
    ctx.closePath(); ctx.fill();

    if (isHovered) {
      ctx.shadowColor = th.accent;
      ctx.shadowBlur = 13;
    }
    ctx.strokeStyle = isHovered ? '#ffffff' : (eq.interactive ? th.frame : '#475569');
    ctx.lineWidth = isHovered ? 2.5 : 1.7;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Top mechanical details
    const mid = this.project(x + w * 0.5, y + h * 0.5, zH + 1, width, height);
    if (eq.id.includes('press') || eq.id === 'txt_stand' || eq.id === 'deform_press') {
      const cL = this.project(x + Math.min(16, w * 0.16), y + h * 0.5, zH + 2, width, height);
      const cR = this.project(x + w - Math.min(16, w * 0.16), y + h * 0.5, zH + 2, width, height);
      ctx.strokeStyle = th.frame; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cL.x, cL.y - 5); ctx.lineTo(cL.x, cL.y + 5); ctx.moveTo(cR.x, cR.y - 5); ctx.lineTo(cR.x, cR.y + 5); ctx.stroke();
      ctx.fillStyle = th.dark; ctx.fillRect(mid.x - 5, mid.y - 5, 10, 10);
    } else if (eq.id === 'shear_device') {
      const sL = this.project(x + 10, y + h * 0.5, zH + 2, width, height);
      const sR = this.project(x + w - 10, y + h * 0.5, zH + 2, width, height);
      ctx.strokeStyle = th.frame; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sL.x, sL.y); ctx.lineTo(sR.x, sR.y); ctx.stroke();
      ctx.fillStyle = th.frame; ctx.fillRect(mid.x - 9, mid.y - 5, 18, 10);
    } else if (eq.id.includes('saw')) {
      ctx.fillStyle = th.dark; ctx.beginPath(); ctx.arc(mid.x, mid.y, 9, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2; ctx.stroke();
    }

    if (eq.interactive) {
      const badge = this.project(x + w - 10, y + 10, zH + 2, width, height);
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(badge.x, badge.y, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('\u25b6', badge.x + 0.5, badge.y + 2.6);
    }

    // Caption
    ctx.font = eq.interactive ? 'bold 10.5px sans-serif' : '9.5px sans-serif';
    const tw = ctx.measureText(eq.name).width + 10;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    this.roundRect(ctx, mid.x - tw * 0.5, mid.y - 7, tw, 14, 4, true, false);
    ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center';
    ctx.fillText(eq.name, mid.x, mid.y + 3);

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

    ctx.fillStyle = av.skin; ctx.beginPath(); ctx.arc(head.x, head.y, 6.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = av.hair; ctx.beginPath(); ctx.arc(head.x, head.y - 1.4, 6.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();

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