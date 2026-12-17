// Мини-игры лабораторных стендов Lab-Twin.
// Каждая игра соответствует прибору и методике ГОСТ:
//   compression — одноосное сжатие (итальянский / русский пресс, контроль скорости нагружения)
//   deform      — пресс деформаций: тензодатчики, диаграмма σ–ε, модуль E и коэффициент Пуассона ν
//   shear       — сдвиговый прибор: обжатие нормальным усилием, затем сдвиг по плоскости до пика τ
//   triaxial    — ТХТ: обжимное давление в камере, затем осевое нагружение до разрушения
//   ultrasonic  — стенд Vp/Vs: фиксация времён прихода продольной и поперечной волн на осциллографе
//   indenter    — китайский пресс: бразильский метод (растяжение диска) / сферический индентор
//   texture_match, prep — радиомикроскоп и пробоподготовка (остальные залы)

export function renderMiniGame(container, eq, onClose) {
  let rafId = null;
  let activeCleanup = null;

  const stopLoop = () => {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (activeCleanup) { activeCleanup(); activeCleanup = null; }
  };
  const closeAll = () => {
    stopLoop();
    if (typeof onClose === 'function') onClose();
  };

  container.innerHTML = `
    <div class="modal-header">
      <div>
        <div class="modal-title">${eq.gameTitle || eq.name}</div>
        <div class="modal-tag">${eq.gost || 'Лабораторный регламент'}</div>
      </div>
      <button type="button" id="mgClose">✕</button>
    </div>
    <div id="mgHint" class="modal-body" style="margin-bottom:8px;"></div>
    <div class="game-box" style="padding:10px;">
      <canvas id="mgCanvas" width="480" height="240" style="width:100%;height:auto;border-radius:10px;background:#0d1730;display:block;border:1px solid #334155;"></canvas>
      <div id="mgOptions" style="display:none;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px;"></div>
      <div id="mgStatus" style="margin-top:8px;font-family:monospace;font-size:12px;color:#7dd3fc;display:flex;justify-content:space-between;gap:10px;"></div>
      <div id="mgResult" style="margin-top:6px;font-size:13px;font-weight:700;min-height:20px;"></div>
    </div>
    <div class="modal-actions" style="margin-top:10px;display:flex;gap:8px;justify-content:flex-end;">
      <button type="button" id="mgSecondary" style="display:none;"></button>
      <button type="button" class="primary" id="mgPrimary" style="user-select:none;touch-action:none;">Удерживать</button>
      <button type="button" id="mgRestart" style="display:none;">Повторить</button>
    </div>
  `;

  const mgCloseBtn = container.querySelector('#mgClose');
  mgCloseBtn.onclick = (e) => { e.stopPropagation(); closeAll(); };
  mgCloseBtn.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); closeAll(); }, { passive: false });

  const canvas = container.querySelector('#mgCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const hintEl = container.querySelector('#mgHint');
  const optionsEl = container.querySelector('#mgOptions');
  const statusEl = container.querySelector('#mgStatus');
  const resEl = container.querySelector('#mgResult');
  const btnPrimary = container.querySelector('#mgPrimary');
  const btnSecondary = container.querySelector('#mgSecondary');
  const btnRestart = container.querySelector('#mgRestart');

  const bindHold = (btn, onDown, onUp) => {
    const down = (e) => { e.preventDefault(); onDown(); };
    const up = (e) => { if (e) e.preventDefault(); onUp(); };
    btn.addEventListener('pointerdown', down);
    btn.ontouchstart = down;
    window.addEventListener('pointerup', up);
    window.addEventListener('touchend', up);
    window.addEventListener('touchcancel', up);
    return () => {
      btn.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('touchend', up);
      window.removeEventListener('touchcancel', up);
    };
  };

  // Реальный шаг времени между кадрами (не зависит от частоты экрана: 30/60/120 Гц).
  let lastFrameTs = 0;
  const tickDt = (ts) => {
    const d = lastFrameTs ? Math.min(0.1, Math.max(0.001, (ts - lastFrameTs) / 1000)) : 1 / 60;
    lastFrameTs = ts || 0;
    return d;
  };

  const resetButtons = () => {
    btnPrimary.style.display = 'inline-block';
    btnSecondary.style.display = 'none';
    btnRestart.style.display = 'none';
    optionsEl.style.display = 'none';
    optionsEl.innerHTML = '';
    resEl.textContent = '';
    resEl.style.color = '#f8fafc';
  };

  function bgGrid() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0d1730');
    g.addColorStop(1, '#091020');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(148,163,184,0.10)';
    ctx.lineWidth = 1;
    for (let x = 20; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 20; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }
  function txt(text, x, y, color = '#e2e8f0', size = 11, align = 'left', weight = 600) {
    ctx.save();
    ctx.font = `${weight} ${size}px "Inter","Segoe UI",system-ui,sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    ctx.restore();
  }
  function rrect(x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function gauge(x, y, w, h, frac, zoneA, zoneB, color = '#38bdf8') {
    rrect(x, y, w, h, h / 2, 'rgba(148,163,184,0.16)', 'rgba(148,163,184,0.3)');
    if (zoneA !== undefined) {
      ctx.fillStyle = 'rgba(52,211,153,0.32)';
      rrect(x + w * zoneA, y, w * (zoneB - zoneA), h, 4, 'rgba(52,211,153,0.32)', 'rgba(52,211,153,0.7)');
    }
    if (frac > 0) rrect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2, color, null);
  }
  // Явная шкала со зелёной зоной: трек, яркая зона с подписью, заполнение и стрелка-указатель.
  function rateBar(x, y, w, h, frac, zoneA, zoneB, label) {
    ctx.save();
    rrect(x, y, w, h, h / 2, 'rgba(148,163,184,0.16)', 'rgba(148,163,184,0.35)');
    const zx = x + w * zoneA, zw = w * (zoneB - zoneA);
    ctx.fillStyle = 'rgba(52,211,153,0.42)';
    rrect(zx, y, zw, h, 4, 'rgba(52,211,153,0.42)', '#34d399');
    ctx.strokeStyle = '#34d399'; ctx.lineWidth = 1.8;
    rrect(zx, y, zw, h, 4, null, '#34d399');
    if (frac > 0) {
      const inZone = frac >= zoneA && frac <= zoneB;
      rrect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2, inZone ? '#22d3ee' : (frac > zoneB ? '#f97316' : '#38bdf8'), null);
    }
    // стрелка-указатель
    const px = x + w * Math.max(0, Math.min(1, frac));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(px, y - 2); ctx.lineTo(px - 5, y - 10); ctx.lineTo(px + 5, y - 10); ctx.closePath(); ctx.fill();
    if (label) {
      ctx.font = '800 9px "Inter","Segoe UI",system-ui,sans-serif';
      ctx.fillStyle = '#6ee7b7';
      ctx.textAlign = 'center';
      ctx.fillText(label, zx + zw / 2, y + h + 12);
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }

  function drawRockCore(x, y, w, h, crackProgress = 0, tint = '#94a3b8') {
    ctx.save();
    const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, '#57534e'); g.addColorStop(0.5, tint); g.addColorStop(1, '#44403c');
    ctx.fillStyle = g;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);
    if (crackProgress > 0) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 4, y - h / 2);
      ctx.lineTo(x + 5, y - h * 0.1);
      if (crackProgress > 0.5) {
        ctx.lineTo(x - 6, y + h * 0.22);
        ctx.lineTo(x + 3, y + h / 2);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // ============================================================ ОДНООСНОЕ СЖАТИЕ
  function startCompression() {
    resetButtons();
    hintEl.textContent = 'Удерживай кнопку и веди нагружение в «зелёной» зоне скорости 0.5–1.0 МПа/с. При превышении скорости образец разрушается не по методике — снижается оценка испытания.';
    const targetRc = 62 + Math.round(Math.random() * 26);
    let load = 0;
    let rate = 0;
    let holding = false;
    let done = false;
    let tIn = 0, tAll = 0;

    btnPrimary.textContent = 'УДЕРЖИВАТЬ: ПОДАЧА НАГРУЗКИ';
    activeCleanup = bindHold(btnPrimary, () => { if (!done) holding = true; }, () => { holding = false; });

    const frame = (ts) => {
      const dt = tickDt(ts);
      if (!done) {
        rate = holding ? Math.min(1.6, rate + dt * 2.2) : Math.max(0, rate - dt * 2.8);
        load += rate * dt * 15;
        tAll += dt;
        if (rate >= 0.45 && rate <= 1.1) tIn += dt;
        if (rate > 1.42) load += rate * dt * 7; // перегрузка приближает хрупкое разрушение
        if (load >= targetRc) {
          load = targetRc;
          done = true;
          holding = false;
          const acc = tAll > 1 ? Math.round((tIn / tAll) * 100) : 100;
          resEl.style.color = acc >= 70 ? '#22c55e' : '#f59e0b';
          resEl.textContent = `✔ Образец разрушен: Rc = ${targetRc.toFixed(1)} МПа. Скорость в норме ${acc}% времени.`;
          btnPrimary.style.display = 'none';
          btnRestart.style.display = 'inline-block';
        }
      }

      bgGrid();
      // Пресс: рама, верхняя траверса, плиты
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(58, 214); ctx.lineTo(58, 34); ctx.lineTo(202, 34); ctx.lineTo(202, 214); ctx.stroke();
      const drop = (load / targetRc) * 26;
      rrect(84, 58 + drop, 92, 14, 4, '#64748b', '#334155');
      rrect(108, 72 + drop, 12, 40, 3, '#94a3b8', '#475569');
      rrect(84, 198, 92, 14, 4, '#334155', '#0f172a');
      drawRockCore(130, 148 + drop / 2, 46, 78 - drop, done ? 1 : (load > targetRc * 0.82 ? 0.55 : 0), '#a8a29e');
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(64, 40); ctx.lineTo(64, 208); ctx.stroke();

      // Цифровое табло
      rrect(236, 26, 220, 86, 10, 'rgba(7,12,23,0.7)', 'rgba(91,140,255,0.35)');
      txt('НАПРЯЖЕНИЕ σ', 252, 48, '#93a4c3', 10, 'left', 700);
      txt(`${load.toFixed(1)} МПа`, 252, 76, done ? '#f87171' : '#eef4ff', 22, 'left', 800);
      txt('СКОРОСТЬ НАГРУЖЕНИЯ', 252, 96, '#93a4c3', 9, 'left', 700);
      txt(`${rate.toFixed(2)} МПа/с`, 442, 96, rate >= 0.5 && rate <= 1.0 ? '#34d399' : (rate > 1.1 ? '#f87171' : '#fbbf24'), 12, 'right', 800);

      // Шкала скорости с явной зелёной зоной
      const gx = 236, gy = 132, gw = 224, gh = 16;
      rateBar(gx, gy, gw, gh, rate / 1.6, 0.5 / 1.6, 1.0 / 1.6, 'ЗЕЛЁНАЯ ЗОНА 0.5–1.0 МПа/с');
      txt('0', gx, gy + 44, '#64748b', 9);
      txt('1.6', gx + gw, gy + 44, '#64748b', 9, 'right');
      txt(rate >= 0.5 && rate <= 1.0 ? '✔ ДЕРЖИ В ЗОНЕ' : (rate > 1.0 ? '⚠ СЛИШКОМ БЫСТРО — ОТПУСТИ' : 'ДЕРЖИ КНОПКУ, ПОКА СТРЕЛКА НЕ ВОЙДЁТ В ЗОНУ'), gx, gy + 58, rate >= 0.5 && rate <= 1.0 ? '#34d399' : (rate > 1.0 ? '#f87171' : '#fbbf24'), 9, 'left', 700);

      // Диаграмма σ–деформация
      ctx.strokeStyle = 'rgba(148,163,184,0.4)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(236, 190); ctx.lineTo(470, 190); ctx.moveTo(236, 190); ctx.lineTo(236, 166); ctx.stroke();
      txt('деформация ε', 352, 208, '#64748b', 9, 'center');

      statusEl.innerHTML = `<span>Испытание: ${eq.name}</span><span>${done ? 'ОБРАЗЕЦ РАЗРУШЕН' : (holding ? (rate > 1.1 ? '⚠ СЛИШКОМ БЫСТРО' : 'НАГРУЖЕНИЕ') : 'ПАУЗА')}</span>`;
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startCompression(); };
  }

  // ============================================================ ПРЕСС ДЕФОРМАЦИЙ (E, ν)
  function startDeform() {
    resetButtons();
    hintEl.textContent = 'На образец наклеены тензодатчики: осевой и поперечный. Нагружай образец в зоне 0.5–1.0 МПа/с до 45 МПа — прибор снимет диаграмму σ–ε и рассчитает модуль упругости E и коэффициент Пуассона ν.';
    const targetLoad = 45;
    const E_VAL = 58 + Math.round(Math.random() * 14); // ГПа
    const NU = 0.2 + Math.round(Math.random() * 8) / 100;
    let load = 0, rate = 0, holding = false, done = false;
    let tIn = 0, tAll = 0;
    const ptsA = [], ptsL = [];

    btnPrimary.textContent = 'УДЕРЖИВАТЬ: НАГРУЖЕНИЕ С ТЕНЗОМЕТРИЕЙ';
    activeCleanup = bindHold(btnPrimary, () => { if (!done) holding = true; }, () => { holding = false; });

    const frame = (ts) => {
      const dt = tickDt(ts);
      if (!done) {
        rate = holding ? Math.min(1.6, rate + dt * 2.2) : Math.max(0, rate - dt * 2.8);
        load = Math.min(targetLoad, load + rate * dt * 13);
        tAll += dt;
        if (rate >= 0.45 && rate <= 1.1) tIn += dt;
        const epsA = (load / E_VAL) * 6.2e-3;         // усл. осевая деформация
        const epsL = -epsA * NU;                      // поперечная
        ptsA.push({ x: Math.min(1, epsA / 0.0048), y: load / targetLoad });
        ptsL.push({ x: Math.min(1, -epsL / 0.0048), y: load / targetLoad });
        if (ptsA.length > 160) { ptsA.shift(); ptsL.shift(); }
        if (load >= targetLoad - 0.05) {
          done = true; holding = false;
          const acc = tAll > 1 ? Math.round((tIn / tAll) * 100) : 100;
          resEl.style.color = acc >= 70 ? '#22c55e' : '#f59e0b';
          resEl.textContent = `✔ E = ${E_VAL} ГПа, ν = ${NU.toFixed(2)} (σ = 45 МПа, в зоне ${acc}% времени)`;
          btnPrimary.style.display = 'none';
          btnRestart.style.display = 'inline-block';
        }
      }
      bgGrid();
      // Образец с тензодатчиками
      rrect(68, 58, 96, 132, 8, 'rgba(7,12,23,0.6)', 'rgba(91,140,255,0.3)');
      drawRockCore(116, 124, 44, 104, 0, '#b8b3a8');
      // датчики
      ctx.fillStyle = '#f97316'; ctx.fillRect(98, 96, 10, 26); ctx.fillRect(126, 96, 10, 26);
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(98, 96); ctx.lineTo(74, 74); ctx.moveTo(126, 96); ctx.lineTo(150, 74); ctx.stroke();
      txt('тензодатчики', 116, 70, '#fb923c', 9, 'center', 700);

      // Табло
      rrect(196, 22, 264, 74, 10, 'rgba(7,12,23,0.7)', 'rgba(91,140,255,0.35)');
      txt('σ, МПа', 210, 44, '#93a4c3', 10, 'left', 700);
      txt(load.toFixed(1), 210, 76, '#eef4ff', 24, 'left', 800);
      txt('E, ГПа', 300, 44, '#93a4c3', 10, 'left', 700);
      txt(done ? String(E_VAL) : '—', 300, 76, done ? '#34d399' : '#64748b', 24, 'left', 800);
      txt('ν', 366, 44, '#93a4c3', 10, 'left', 700);
      txt(done ? NU.toFixed(2) : '—', 366, 76, done ? '#34d399' : '#64748b', 24, 'left', 800);
      rateBar(210, 96, 236, 12, rate / 1.6, 0.5 / 1.6, 1.0 / 1.6, 'ЗЕЛЁНАЯ ЗОНА СКОРОСТИ');

      // Диаграмма σ–ε (осевая — синяя, поперечная — оранжевая)
      const gx = 196, gy = 214, gw = 264, gh = 104;
      ctx.strokeStyle = 'rgba(148,163,184,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(gx, gy - gh); ctx.lineTo(gx, gy); ctx.lineTo(gx + gw, gy); ctx.stroke();
      txt('σ', gx - 10, gy - gh + 8, '#93a4c3', 10, 'right', 700);
      txt('ε', gx + gw, gy + 14, '#93a4c3', 10, 'right', 700);
      const plot = (pts, color) => {
        if (pts.length < 2) return;
        ctx.strokeStyle = color; ctx.lineWidth = 2;
        ctx.beginPath();
        pts.forEach((p, i) => {
          const px = gx + p.x * gw * 0.92;
          const py = gy - p.y * gh * 0.92;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.stroke();
      };
      plot(ptsA, '#38bdf8');
      plot(ptsL, '#f97316');
      txt('осевая ε↕', gx + 8, gy - gh + 12, '#38bdf8', 9, 'left', 700);
      txt('поперечная ε↔', gx + 8, gy - gh + 24, '#f97316', 9, 'left', 700);
      if (done) {
        ctx.fillStyle = 'rgba(52,211,153,0.14)';
        ctx.fillRect(gx + 140, gy - gh + 4, 116, 30);
        rrect(gx + 140, gy - gh + 4, 116, 30, 6, null, 'rgba(52,211,153,0.6)');
        txt('E = Δσ/ε', gx + 148, gy - gh + 16, '#a7f3d0', 9, 'left', 700);
        txt(`ν = -ε⊥/ε∥`, gx + 148, gy - gh + 28, '#a7f3d0', 9, 'left', 700);
      }

      statusEl.innerHTML = `<span>${eq.name}</span><span>${done ? 'ОБРАБОТКА ЗАВЕРШЕНА' : (holding ? (rate > 1.1 ? '⚠ БЫСТРО' : 'НАГРУЖЕНИЕ') : 'ПАУЗА')}</span>`;
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startDeform(); };
  }

  // ============================================================ СДВИГ
  function startShear() {
    resetButtons();
    hintEl.textContent = 'Этап 1: создай нормальное обжатие σn = 2.0 МПа. Этап 2: нагружай касательным усилием — сдвиг пойдёт по заданной плоскости; зафиксируй пик τ и разрушение.';
    const TAU_MAX = 6.4 + Math.round(Math.random() * 24) / 10;
    const SIG_N = 2.0;
    let stage = 'normal';
    let normal = 0, shear = 0, holding = false, done = false;
    let shearDisp = 0;

    btnPrimary.textContent = 'УДЕРЖИВАТЬ: ОБЖАТЬ ОБРАЗЕЦ';
    activeCleanup = bindHold(btnPrimary, () => { if (!done) holding = true; }, () => { holding = false; });

    const frame = (ts) => {
      const dt = tickDt(ts);
      if (!done) {
        if (stage === 'normal') {
          normal = holding ? Math.min(2.45, normal + dt * 1.1) : Math.max(0, normal - dt * 0.7);
          if (normal >= 1.75 && normal <= 2.45 && !holding) {
            // отпустил рукоятку — давление зафиксировано
            normal = SIG_N;
            stage = 'shear';
            btnPrimary.textContent = 'УДЕРЖИВАТЬ: СДВИГАЮЩЕЕ УСИЛИЕ';
          }
        } else if (stage === 'shear') {
          if (holding) {
            shear = Math.min(TAU_MAX * 1.2, shear + dt * 2.4);
            shearDisp = Math.min(1, shearDisp + dt * 0.45);
          } else {
            shear = Math.max(0, shear - dt * 0.45);
          }
          if (shear >= TAU_MAX) {
            shear = TAU_MAX;
            done = true; holding = false;
            resEl.style.color = '#22c55e';
            resEl.textContent = `✔ Сдвиг по плоскости завершён: τпред = ${TAU_MAX.toFixed(1)} МПа при σn = ${SIG_N.toFixed(1)} МПа`;
            btnPrimary.style.display = 'none';
            btnRestart.style.display = 'inline-block';
          }
        }
      }
      bgGrid();
      // Сдвиговый прибор: неподвижная нижняя обойма + верхняя обойма, сдвигающаяся вправо
      const slide = done ? 26 : shearDisp * 20;
      rrect(40, 180, 200, 44, 6, '#1e293b', '#475569');
      rrect(40, 176, 200, 8, 3, '#64748b', '#334155');
      ctx.save();
      ctx.translate(slide, 0);
      rrect(64, 98, 152, 78, 6, '#334155', '#64748b');
      // образец в обойме (разрез по плоскости сдвига)
      ctx.fillStyle = '#a8a29e'; ctx.fillRect(84, 112, 110, 30);
      ctx.fillStyle = '#78716c'; ctx.fillRect(84, 142, 110, 30);
      ctx.strokeStyle = done ? '#ef4444' : '#334155'; ctx.lineWidth = 1.5;
      ctx.strokeRect(84, 112, 110, 60);
      // шток сдвига
      rrect(216, 122, 50, 16, 4, '#64748b', '#334155');
      ctx.restore();
      // нормальный шток сверху
      rrect(118, 48, 12, 46, 3, '#94a3b8', '#475569');
      rrect(100, 38, 48, 14, 4, '#64748b', '#334155');
      // Явная зона нормального обжатия
      if (stage === 'normal') {
        rateBar(152, 10, 220, 12, normal / 2.6, 1.75 / 2.6, 2.45 / 2.6, 'ЗЕЛЁНАЯ ЗОНА σn 1.75–2.45 МПа · отпусти в зоне');
        txt(normal > 2.45 ? '⚠ ПЕРЕЖАЛ — ОТПУСТИ КНОПКУ' : 'ЭТАП 1: ОБОЖМИ ДО ЗЕЛЁНОЙ ЗОНЫ И ОТПУСТИ', 262, 160, normal > 2.45 ? '#f87171' : '#7dd3fc', 10, 'center', 700);
      } else if (!done) {
        txt('ЭТАП 2: ДЕРЖИ СДВИГ ДО ПИКА τ', 262, 160, '#fbbf24', 10, 'center', 700);
      }
      // стрелки нагрузок
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
      const aLen = 10 + normal * 8;
      ctx.beginPath(); ctx.moveTo(124, 64); ctx.lineTo(124, 64 + aLen); ctx.stroke();
      txt(`σn = ${normal.toFixed(1)} МПа`, 170, 62, '#7dd3fc', 11, 'left', 700);
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath(); ctx.moveTo(272, 130); ctx.lineTo(272, 130); ctx.stroke();
      txt(`τ = ${shear.toFixed(1)} МПа`, 270, 108, '#fbbf24', 12, 'left', 800);

      // График τ–u
      const gx = 300, gy = 200, gw = 160, gh = 120;
      ctx.strokeStyle = 'rgba(148,163,184,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(gx, gy - gh); ctx.lineTo(gx, gy); ctx.lineTo(gx + gw, gy); ctx.stroke();
      txt('τ', gx - 8, gy - gh + 10, '#93a4c3', 10, 'right', 700);
      txt('u', gx + gw, gy + 14, '#93a4c3', 10, 'right', 700);
      ctx.strokeStyle = done ? '#f87171' : '#f59e0b'; ctx.lineWidth = 2;
      ctx.beginPath();
      const n = 30;
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * shearDisp;
        const tau = shear * Math.sin(Math.min(1, u) * Math.PI * 0.62) / Math.sin(Math.PI * 0.62);
        const px = gx + u * gw * 0.92;
        const py = gy - (tau / (TAU_MAX * 1.2)) * gh * 0.92;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      if (done) txt('пик τ', gx + gw * 0.75, gy - gh * 0.84, '#f87171', 10, 'center', 700);

      statusEl.innerHTML = `<span>${eq.name}</span><span>${done ? 'ПЛОСКОСТЬ СДВИГА РАЗРУШЕНА' : stage === 'normal' ? 'ЭТАП 1: ОБЖАТИЕ' : 'ЭТАП 2: СДВИГ'}</span>`;
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startShear(); };
  }

  // ============================================================ ТХТ (ТРЁХОСНОЕ СЖАТИЕ)
  function startTriaxial() {
    resetButtons();
    hintEl.textContent = 'Выбери обжимное давление в камере (σ3). Затем удерживай кнопку нагружения — доведи осевое напряжение σ1 до разрушения образца. По результату построится круг Мора.';
    const options = [5, 10, 20];
    let sigma3 = null;
    let sigma1 = 0, rate = 0, holding = false, done = false;
    let targetSigma1 = 0;
    const RcBase = 70;
    btnPrimary.style.display = 'none';

    optionsEl.style.display = 'grid';
    optionsEl.innerHTML = options.map((p) => `<button type="button" data-pc="${p}" style="background:rgba(91,140,255,0.14);color:#dbe7ff;border:1px solid rgba(91,140,255,0.5);border-radius:10px;padding:9px 6px;font-weight:700;cursor:pointer;">σ3 = ${p} МПа</button>`).join('');
    optionsEl.querySelectorAll('[data-pc]').forEach((b) => {
      b.onclick = () => {
        if (sigma3 !== null) return;
        sigma3 = Number(b.dataset.pc);
        targetSigma1 = Math.round(RcBase + 2.15 * sigma3);
        optionsEl.style.display = 'none';
        btnPrimary.style.display = 'inline-block';
        btnPrimary.textContent = `УДЕРЖИВАТЬ: ОСЕВОЕ НАГРУЖЕНИЕ (σ3 = ${sigma3} МПа)`;
      };
    });
    activeCleanup = bindHold(btnPrimary, () => { if (!done && sigma3 !== null) holding = true; }, () => { holding = false; });

    const frame = (ts) => {
      const dt = tickDt(ts);
      if (sigma3 !== null && !done) {
        rate = holding ? Math.min(1.5, rate + dt * 2.2) : Math.max(0, rate - dt * 2.6);
        sigma1 += rate * dt * 13;
        if (sigma1 >= targetSigma1) {
          sigma1 = targetSigma1; done = true; holding = false;
          resEl.style.color = '#22c55e';
          resEl.textContent = `✔ Разрушение: σ1 = ${targetSigma1} МПа при σ3 = ${sigma3} МПа. Круг Мора построен.`;
          btnPrimary.style.display = 'none';
          btnRestart.style.display = 'inline-block';
        }
      }
      bgGrid();
      // Камера высокого давления
      rrect(52, 78, 150, 136, 14, '#1e293b', '#475569');
      rrect(60, 86, 134, 120, 10, 'rgba(56,189,248,0.12)', 'rgba(56,189,248,0.45)');
      // поршень
      const push = sigma3 ? Math.min(1, sigma1 / (targetSigma1 || 1)) * 18 : 0;
      rrect(108, 46 + push, 24, 42, 4, '#94a3b8', '#475569');
      rrect(96, 34 + push, 48, 14, 4, '#64748b', '#334155');
      // образец в камере
      drawRockCore(120, 150, 36, 62, done ? 1 : (sigma3 && sigma1 > targetSigma1 * 0.86 ? 0.6 : 0), '#a8a29e');
      txt('масло станции', 80, 204, '#7dd3fc', 9, 'left', 700);
      txt(sigma3 ? `σ3 = ${sigma3} МПа` : 'выберите σ3 →', 120, 66, '#93a4c3', 10, 'center');

      // Табло
      rrect(226, 24, 236, 66, 10, 'rgba(7,12,23,0.7)', 'rgba(91,140,255,0.35)');
      txt('Осевое σ1', 240, 46, '#93a4c3', 10, 'left', 700);
      txt(sigma3 ? `${sigma1.toFixed(0)} МПа` : '—', 240, 76, done ? '#f87171' : '#eef4ff', 22, 'left', 800);
      txt('Обжим σ3', 352, 46, '#93a4c3', 10, 'left', 700);
      txt(sigma3 ? `${sigma3} МПа` : '—', 352, 76, '#7dd3fc', 22, 'left', 800);
      txt('скорость', 448, 46, '#93a4c3', 9, 'right', 700);
      txt(`${rate.toFixed(2)}`, 448, 76, rate >= 0.45 && rate <= 1.1 ? '#34d399' : '#fbbf24', 14, 'right', 800);
      // Зелёная зона скорости нагружения
      rateBar(226, 100, 236, 12, rate / 1.5, 0.45 / 1.5, 1.1 / 1.5, 'ЗЕЛЁНАЯ ЗОНА СКОРОСТИ 0.45–1.1');

      // Круг Мора
      const gx = 226, gy = 226, gw = 236, gh = 96;
      ctx.strokeStyle = 'rgba(148,163,184,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(gx, gy - gh + 10); ctx.lineTo(gx, gy); ctx.lineTo(gx + gw, gy); ctx.stroke();
      txt('τ', gx - 6, gy - gh + 18, '#93a4c3', 10, 'right', 700);
      txt('σ', gx + gw, gy + 14, '#93a4c3', 10, 'right', 700);
      if (sigma3 !== null) {
        const maxS = Math.max(targetSigma1, 100);
        const toX = (s) => gx + (s / maxS) * gw * 0.92;
        const cx = (toX(sigma1) + toX(sigma3)) / 2;
        const r = (toX(sigma1) - toX(sigma3)) / 2;
        ctx.strokeStyle = done ? '#f87171' : '#38bdf8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, gy - 36, Math.min(40, Math.max(3, r)), 0, Math.PI * 2); ctx.stroke();
        txt('σ3', toX(sigma3), gy - 64, '#7dd3fc', 10, 'center', 700);
        txt('σ1', toX(sigma1), gy - 64, '#fda4af', 10, 'center', 700);
        // огибающая прочности (наклонная линия)
        ctx.strokeStyle = 'rgba(251,191,36,0.75)'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(toX(0), gy - 6); ctx.lineTo(gx + gw, gy - 86); ctx.stroke(); ctx.setLineDash([]);
        txt('паспорт прочности', gx + gw - 6, gy - 88, 'rgba(251,191,36,0.9)', 9, 'right', 700);
      }
      statusEl.innerHTML = `<span>${eq.name}</span><span>${done ? 'ОБРАЗЕЦ РАЗРУШЕН' : sigma3 === null ? 'ВЫБОР σ3' : (holding ? 'НАГРУЖЕНИЕ' : 'ПАУЗА')}</span>`;
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startTriaxial(); };
  }

  // ============================================================ УЛЬТРАЗВУК Vp / Vs
  function startUltrasonic() {
    resetButtons();
    hintEl.textContent = 'Поставь импульс. На осциллограмме сначала придёт продольная волна P, затем поперечная S. Нажимай «Зафиксировать P» и «Зафиксировать S», когда измерительный курсор совпадёт с началом соответствующего импульса.';
    const L = 0.1; // 100 мм база прозвучивания
    const tP = 19 + Math.round(Math.random() * 5); // мкс
    const tS = Math.round(tP * 1.62);
    const TMAX = 46;
    let cursor = 0;
    let cursorDir = 1;
    let launched = false;
    let lockP = null;
    let lockS = null;
    let done = false;

    btnPrimary.textContent = '⚡ Подать импульс';
    btnSecondary.textContent = '📍 Зафиксировать P';
    btnSecondary.style.display = 'none';
    btnRestart.style.display = 'none';

    btnPrimary.onclick = () => {
      if (done) return;
      if (!launched) { launched = true; cursor = 0; cursorDir = 1; btnPrimary.textContent = 'Ход курсора: вкл'; }
      btnPrimary.style.display = 'none';
      btnSecondary.style.display = 'inline-block';
    };
    btnSecondary.onclick = () => {
      if (!launched || done) return;
      if (lockP === null) {
        if (Math.abs(cursor - tP) <= 1.5) {
          lockP = cursor;
          btnSecondary.textContent = '📍 Зафиксировать S';
          resEl.style.color = '#22c55e';
          resEl.textContent = `P-волна зафиксирована: tP = ${tP} мкс`;
        } else {
          resEl.style.color = '#f59e0b';
          resEl.textContent = cursor < tP ? 'Курсор раньше первого импульса — подожди.' : 'Первый импульс уже прошёл — попробуй ещё раз.';
        }
      } else if (lockS === null) {
        if (Math.abs(cursor - tS) <= 2.2) {
          lockS = cursor;
          done = true;
          const Vp = Math.round((L / (tP * 1e-6)) / 10) * 10;
          const Vs = Math.round((L / (tS * 1e-6)) / 10) * 10;
          resEl.style.color = '#22c55e';
          resEl.textContent = `✔ Vp = ${Vp} м/с, Vs = ${Vs} м/с, Vp/Vs = ${(Vp / Vs).toFixed(2)}`;
          btnSecondary.style.display = 'none';
          btnRestart.style.display = 'inline-block';
        } else {
          resEl.style.color = '#f59e0b';
          resEl.textContent = cursor < tS ? 'Ещё рано: поперечная волна приходит позже продольной.' : 'Импульс S уже прошёл — попробуй ещё раз.';
        }
      }
    };

    const frame = (ts) => {
      const dt = tickDt(ts);
      if (launched && !done) {
        cursor += cursorDir * dt * 10.5;
        if (cursor > TMAX) { cursor = TMAX; cursorDir = -1; }
        if (cursor < 0) { cursor = 0; cursorDir = 1; }
      }
      bgGrid();
      // Стенд: образец между двумя преобразователями
      rrect(56, 70, 368, 176, 12, 'rgba(7,12,23,0.65)', 'rgba(91,140,255,0.35)');
      txt('ОСЦИЛЛОГРАФ • СТЕНД Vp / Vs • база L = 100 мм', 68, 92, '#93a4c3', 10, 'left', 700);

      // Сетка осциллографа
      const gx = 70, gy = 104, gw = 340, gh = 112;
      ctx.strokeStyle = 'rgba(148,163,184,0.22)'; ctx.lineWidth = 1;
      for (let i = 0; i <= 10; i++) { const x = gx + (gw / 10) * i; ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x, gy + gh); ctx.stroke(); }
      for (let i = 0; i <= 4; i++) { const y = gy + (gh / 4) * i; ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); ctx.stroke(); }
      txt('0', gx, gy + gh + 14, '#64748b', 9);
      txt(`${TMAX} мкс`, gx + gw, gy + gh + 14, '#64748b', 9, 'right');

      // Осциллограмма
      ctx.save();
      ctx.beginPath(); ctx.rect(gx, gy, gw, gh); ctx.clip();
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      const baseY = gy + gh * 0.62;
      for (let px = 0; px <= gw; px += 1.5) {
        const t = (px / gw) * TMAX;
        let v = 0;
        if (launched) {
          if (t >= 1.5 && t < 6) v += Math.sin((t - 1.5) * 11) * 16 * Math.exp(-(t - 1.5) * 0.5);
          if (t >= tP) v += Math.sin((t - tP) * 14) * 30 * Math.exp(-(t - tP) * 0.55);
          if (t >= tS) v += Math.sin((t - tS) * 8) * 20 * Math.exp(-(t - tS) * 0.4);
        }
        const py = baseY - v;
        if (px === 0) ctx.moveTo(gx + px, py); else ctx.lineTo(gx + px, py);
      }
      ctx.stroke();

      // Явная зелёная зона фиксации текущей волны
      if (launched && !done) {
        const bandT = lockP === null ? tP : tS;
        const tol = lockP === null ? 1.5 : 2.2;
        const bx0 = gx + ((bandT - tol) / TMAX) * gw;
        const bx1 = gx + ((bandT + tol) / TMAX) * gw;
        ctx.fillStyle = 'rgba(52,211,153,0.30)';
        ctx.fillRect(bx0, gy, bx1 - bx0, gh);
        ctx.strokeStyle = 'rgba(52,211,153,0.9)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(bx0, gy, bx1 - bx0, gh);
        ctx.font = '800 9px "Inter","Segoe UI",system-ui,sans-serif';
        ctx.fillStyle = '#6ee7b7';
        ctx.textAlign = 'center';
        ctx.fillText(lockP === null ? 'ЗОНА P' : 'ЗОНА S', (bx0 + bx1) / 2, gy + 12);
      }

      // Курсор
      if (launched && !done) {
        const cx0 = gx + (cursor / TMAX) * gw;
        ctx.strokeStyle = 'rgba(251,191,36,0.9)';
        ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(cx0, gy); ctx.lineTo(cx0, gy + gh); ctx.stroke();
        ctx.setLineDash([]);
        txt(`${cursor.toFixed(1)} мкс`, cx0, gy - 4, '#fbbf24', 10, 'center', 700);
      }
      ctx.restore();

      // Метки зафиксированных импульсов
      const mark = (t, label, col) => {
        const mx = gx + (t / TMAX) * gw;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(mx, gy); ctx.lineTo(mx - 5, gy - 10); ctx.lineTo(mx + 5, gy - 10); ctx.closePath(); ctx.fill();
        txt(label, mx, gy + gh - 6, col, 10, 'center', 700);
      };
      if (lockP !== null) mark(tP, `P ${tP} мкс`, '#38bdf8');
      if (lockS !== null) mark(tS, `S ${tS} мкс`, '#f97316');
      if (!launched) txt('Нажми «Подать импульс»', gx + gw / 2, gy + gh / 2, '#64748b', 12, 'center', 600);

      // Преобразователи снизу иллюстрацией
      ctx.fillStyle = '#475569'; ctx.fillRect(150, 250, 18, 12); ctx.fillRect(310, 250, 18, 12);
      txt('излучатель', 159, 236, '#64748b', 9, 'center');
      txt('приёмник', 319, 236, '#64748b', 9, 'center');

      statusEl.innerHTML = `<span>${eq.name}</span><span>${done ? 'Vp/Vs ОПРЕДЕЛЕНЫ' : (launched ? (lockP === null ? 'ЖДУ P-ВОЛНУ' : 'ЖДУ S-ВОЛНУ') : 'ОЖИДАНИЕ ИМПУЛЬСА')}</span>`;
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startUltrasonic(); };
  }

  // ============================================================ БРАЗИЛЬСКИЙ МЕТОД / ИНДЕНТОР
  function startIndenter() {
    resetButtons();
    hintEl.textContent = 'Бразильский метод (растяжение диска): удерживай подачу пресса, пока диск керна не расколется по диаметру. Предел прочности при растяжении Rt рассчитается из разрушающей нагрузки.';
    const Rt = 8.2 + Math.round(Math.random() * 34) / 10;
    const Pmax = 44 + Math.round(Math.random() * 60) / 10; // кН
    let load = 0, rate = 0, holding = false, done = false;

    btnPrimary.textContent = 'УДЕРЖИВАТЬ: ПОДАЧА ПРЕССА';
    activeCleanup = bindHold(btnPrimary, () => { if (!done) holding = true; }, () => { holding = false; });

    const frame = (ts) => {
      const dt = tickDt(ts);
      if (!done) {
        rate = holding ? Math.min(2.2, rate + dt * 2.8) : Math.max(0, rate - dt * 3.4);
        load += rate * dt * 11;
        if (load >= Pmax) {
          load = Pmax; done = true; holding = false;
          resEl.style.color = '#22c55e';
          resEl.textContent = `✔ Диск расколот по диаметру: P = ${Pmax.toFixed(1)} кН, Rt = ${Rt.toFixed(1)} МПа`;
          btnPrimary.style.display = 'none';
          btnRestart.style.display = 'inline-block';
        }
      }
      bgGrid();
      const frac = load / Pmax;
      // Пресс: нижняя и верхняя плиты + сферический индентор
      rrect(64, 190, 180, 18, 5, '#334155', '#0f172a');
      const topDrop = 26 + frac * 26;
      rrect(124, topDrop - 26, 60, 14, 4, '#64748b', '#334155');
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath(); ctx.arc(154, topDrop - 12, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(154, topDrop - 44); ctx.lineTo(154, topDrop - 22); ctx.stroke();

      // Диск керна
      const cx = 154, cy = 140, r = 46;
      if (!done) {
        ctx.fillStyle = '#a8a29e';
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#57534e'; ctx.lineWidth = 2; ctx.stroke();
        // зарождающаяся вертикальная трещина
        if (frac > 0.7) {
          ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
          const cl = (frac - 0.7) / 0.3 * 34;
          ctx.beginPath(); ctx.moveTo(cx, cy - cl); ctx.lineTo(cx + 2, cy); ctx.lineTo(cx - 1, cy + cl); ctx.stroke();
        }
      } else {
        // две половинки диска, раздвинутые в стороны
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(cx + side * 15, cy);
          ctx.fillStyle = '#a8a29e';
          ctx.beginPath();
          ctx.arc(0, 0, r, side > 0 ? -Math.PI / 2 : Math.PI / 2, side > 0 ? Math.PI / 2 : Math.PI * 1.5);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#57534e'; ctx.lineWidth = 2; ctx.stroke();
          ctx.restore();
        }
      }
      txt('керн (диск)', cx, 206, '#93a4c3', 9, 'center');

      // Табло
      rrect(272, 26, 190, 74, 10, 'rgba(7,12,23,0.7)', 'rgba(91,140,255,0.35)');
      txt('НАГРУЗКА P, кН', 286, 46, '#93a4c3', 10, 'left', 700);
      txt(load.toFixed(1), 286, 76, done ? '#f87171' : '#eef4ff', 24, 'left', 800);
      txt('Rt, МПа', 392, 46, '#93a4c3', 10, 'left', 700);
      txt(done ? Rt.toFixed(1) : '—', 392, 76, done ? '#34d399' : '#64748b', 24, 'left', 800);
      gauge(286, 86, 162, 7, frac, undefined, undefined, done ? '#f87171' : '#38bdf8');
      txt('ДЕРЖИ ПОДАЧУ — ДИСК РАСКОЛЕТСЯ ПО ДИАМЕТРУ', 140, 236, done ? '#34d399' : '#fbbf24', 9, 'center', 700);

      // Формула методики
      rrect(272, 116, 190, 100, 10, 'rgba(7,12,23,0.5)', 'rgba(148,163,184,0.25)');
      txt('Бразильский тест', 286, 138, '#93a4c3', 10, 'left', 700);
      txt('Rt = 2P / (π · D · t)', 286, 162, '#dbe7ff', 14, 'left', 700);
      txt('D = 42 мм, t = 21 мм', 286, 184, '#64748b', 10, 'left', 600);
      txt('трещина — по оси нагружения', 286, 202, '#64748b', 9, 'left', 600);

      statusEl.innerHTML = `<span>${eq.name}</span><span>${done ? 'РАСКОЛ ПО ДИАМЕТРУ' : (holding ? 'ПОДАЧА ПРЕССА' : 'ПАУЗА')}</span>`;
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startIndenter(); };
  }

  // ============================================================ ПРОЧЕЕ (пробоподготовка, микротекстуры)
  function drawMicroTexturePattern(targetCtx, kind, x, y, w, h) {
    targetCtx.save();
    targetCtx.fillStyle = '#0b1324';
    targetCtx.fillRect(x, y, w, h);
    targetCtx.beginPath();
    targetCtx.rect(x, y, w, h);
    targetCtx.clip();

    if (kind === 'layered') {
      for (let row = 0; row < h; row += 11) {
        targetCtx.fillStyle = row % 22 === 0 ? '#38bdf8' : '#0284c7';
        targetCtx.globalAlpha = 0.55;
        targetCtx.fillRect(x, y + row, w, 5);
      }
    } else if (kind === 'granular') {
      const cols = ['#38bdf8', '#f59e0b', '#a855f7', '#cbd5e1'];
      for (let i = 0; i < 38; i++) {
        const gx = x + ((i * 37) % Math.max(12, w - 10)) + 5;
        const gy = y + ((i * 53) % Math.max(12, h - 10)) + 5;
        targetCtx.fillStyle = cols[i % cols.length];
        targetCtx.globalAlpha = 0.72;
        targetCtx.beginPath();
        targetCtx.arc(gx, gy, 4 + (i % 4), 0, Math.PI * 2);
        targetCtx.fill();
      }
    } else if (kind === 'fractured') {
      targetCtx.strokeStyle = '#f87171';
      targetCtx.lineWidth = 2;
      targetCtx.beginPath();
      targetCtx.moveTo(x + 8, y + 6);
      targetCtx.lineTo(x + w * 0.45, y + h * 0.48);
      targetCtx.lineTo(x + w - 10, y + h - 8);
      targetCtx.stroke();
    } else {
      targetCtx.fillStyle = '#22c55e';
      for (let i = 0; i < 16; i++) {
        const px = x + ((i * 47) % Math.max(14, w - 16)) + 8;
        const py = y + ((i * 29) % Math.max(14, h - 16)) + 8;
        targetCtx.globalAlpha = 0.65;
        targetCtx.beginPath();
        targetCtx.ellipse(px, py, 6 + (i % 4), 4 + (i % 3), 0.3, 0, Math.PI * 2);
        targetCtx.fill();
      }
    }
    targetCtx.restore();
  }

  function startTextureMatch() {
    resetButtons();
    const catalog = [
      { id: 'layered', title: 'Слоистая (Алевролит)', code: 'TEX-01' },
      { id: 'granular', title: 'Кристаллическая (Габбро)', code: 'TEX-02' },
      { id: 'fractured', title: 'Микротрещиноватая', code: 'TEX-03' },
      { id: 'porous', title: 'Пористо-кавернозная', code: 'TEX-04' }
    ];
    let round = 1, score = 0;
    const totalRounds = 3;
    let currentTarget = catalog[0];
    let locked = false;

    btnPrimary.style.display = 'none';
    optionsEl.style.display = 'grid';

    const setupRound = () => {
      locked = false;
      const shuffled = [...catalog].sort(() => Math.random() - 0.5);
      currentTarget = shuffled[0];
      const choices = shuffled.slice(0, 3).sort(() => Math.random() - 0.5);

      hintEl.textContent = `Раунд ${round}/${totalRounds}: выберите совпадающую микротекстуру со сканера радиомикроскопа.`;
      statusEl.innerHTML = `<span>Увеличение: ×400</span><span>Верно: ${score}/${totalRounds}</span>`;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#0d1730'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 26, 200, 190);
      drawMicroTexturePattern(ctx, currentTarget.id, 38, 28, 196, 186);

      optionsEl.innerHTML = choices.map((ch) => `
        <button type="button" data-tex="${ch.id}" style="background:#1e293b;color:#f8fafc;border:1px solid #38bdf8;border-radius:8px;padding:6px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;">
          <canvas width="110" height="54" data-preview="${ch.id}" style="border-radius:4px;border:1px solid #334155;"></canvas>
          <span style="font-size:11px;font-weight:700;">${ch.title}</span>
        </button>
      `).join('');
      optionsEl.querySelectorAll('canvas[data-preview]').forEach((pv) => {
        drawMicroTexturePattern(pv.getContext('2d'), pv.dataset.preview, 0, 0, pv.width, pv.height);
      });
      optionsEl.querySelectorAll('button[data-tex]').forEach((btn) => {
        btn.onclick = () => {
          if (locked) return;
          locked = true;
          if (btn.dataset.tex === currentTarget.id) {
            score++;
            resEl.style.color = '#22c55e';
            resEl.textContent = `✔ Верно: ${currentTarget.title} (${currentTarget.code})`;
          } else {
            resEl.style.color = '#f59e0b';
            resEl.textContent = `✖ Эталон: ${currentTarget.title}`;
          }
          setTimeout(() => {
            if (round < totalRounds) { round++; setupRound(); }
            else {
              optionsEl.style.display = 'none';
              resEl.style.color = score >= 2 ? '#22c55e' : '#f59e0b';
              resEl.textContent = `✔ Итог: ${score} из ${totalRounds} совпадений.`;
              btnRestart.style.display = 'inline-block';
            }
          }, 850);
        };
      });
    };
    setupRound();
    btnRestart.onclick = () => { stopLoop(); startTextureMatch(); };
  }

  function startPrep() {
    resetButtons();
    hintEl.textContent = 'Удерживай режим подготовки пробы до выхода на рабочий параметр.';
    let progress = 0;
    let holding = false;
    let done = false;
    btnPrimary.textContent = 'УДЕРЖИВАТЬ: ВЫПОЛНИТЬ РЕЖИМ';
    activeCleanup = bindHold(btnPrimary, () => { if (!done) holding = true; }, () => { holding = false; });

    const frame = () => {
      if (!done && holding) {
        progress = Math.min(1, progress + 0.012);
        if (progress >= 1) {
          done = true; holding = false;
          resEl.style.color = '#22c55e';
          resEl.textContent = `✔ Операция «${eq.name}» завершена.`;
          btnPrimary.style.display = 'none';
          btnRestart.style.display = 'inline-block';
        }
      }
      bgGrid();
      drawRockCore(W / 2, H / 2, 120, 56, 0, '#9ca3af');
      gauge(80, 196, W - 160, 14, progress, undefined, undefined, '#38bdf8');
      txt(`${Math.round(progress * 100)}%`, W / 2, 50, '#eef4ff', 18, 'center', 800);
      statusEl.innerHTML = `<span>Прогресс: ${Math.round(progress * 100)}%</span><span>${eq.gost || ''}</span>`;
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startPrep(); };
  }

  switch (eq.gameType) {
    case 'deform': startDeform(); break;
    case 'shear': startShear(); break;
    case 'triaxial': startTriaxial(); break;
    case 'ultrasonic': startUltrasonic(); break;
    case 'indenter': startIndenter(); break;
    case 'texture_match': startTextureMatch(); break;
    case 'prep': startPrep(); break;
    case 'compression':
    default: startCompression(); break;
  }
}
