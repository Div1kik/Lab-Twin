export function renderMiniGame(container, eq, onClose) {
  let rafId = null;
  let activeCleanup = null;

  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
  };

  const closeAll = () => {
    stopLoop();
    onClose();
  };

  container.innerHTML = `
    <div class="modal-header">
      <div>
        <div class="modal-title">${eq.gameTitle || eq.name}</div>
        <div class="modal-tag">${eq.gost || 'Лабораторный регламент'}</div>
      </div>
      <button id="mgClose">✕</button>
    </div>
    <div id="mgHint" class="modal-body" style="margin-bottom:8px;"></div>
    <div class="game-box" style="padding:10px;">
      <canvas id="mgCanvas" width="440" height="230" style="width:100%;height:auto;border-radius:8px;background:#0f172a;display:block;border:1px solid #334155;"></canvas>
      <div id="mgOptions" style="display:none;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px;"></div>
      <div id="mgStatus" style="margin-top:8px;font-family:monospace;font-size:12px;color:#7dd3fc;display:flex;justify-content:space-between;"></div>
      <div id="mgResult" style="margin-top:6px;font-size:13px;font-weight:700;min-height:20px;"></div>
    </div>
    <div class="modal-actions" style="margin-top:10px;display:flex;gap:8px;justify-content:flex-end;">
      <button id="mgSecondary" style="display:none;"></button>
      <button class="primary" id="mgPrimary" style="user-select:none;touch-action:none;">Удерживать</button>
      <button id="mgRestart" style="display:none;">Повторить</button>
    </div>
  `;

  const mgCloseBtn = container.querySelector('#mgClose');
  mgCloseBtn.onclick = (e) => { e.stopPropagation(); closeAll(); };
  mgCloseBtn.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); closeAll(); }, { passive: false });

  const canvas = container.querySelector('#mgCanvas');
  const ctx = canvas.getContext('2d');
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
    btn.onmousedown = down;
    btn.ontouchstart = down;
    window.addEventListener('mouseup', up);
    window.addEventListener('touchend', up);
    window.addEventListener('touchcancel', up);
    return () => {
      window.removeEventListener('mouseup', up);
      window.removeEventListener('touchend', up);
      window.removeEventListener('touchcancel', up);
    };
  };

  function drawRockCore(x, y, w, h, crackProgress = 0, tint = '#94a3b8') {
    ctx.save();
    ctx.fillStyle = tint;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);

    ctx.fillStyle = 'rgba(15,23,42,0.28)';
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(x + i * (w * 0.16), y - h * 0.22, 3, 3);
      ctx.fillRect(x - i * (w * 0.14), y + h * 0.18, 2, 3);
    }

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

  // ==================== 0. TEXTURE MATCHING (2M RADIO MICROSCOPE) ====================
  function drawMicroTexturePattern(targetCtx, kind, x, y, w, h) {
    targetCtx.save();
    targetCtx.fillStyle = '#0b1324';
    targetCtx.fillRect(x, y, w, h);
    targetCtx.beginPath();
    targetCtx.rect(x, y, w, h);
    targetCtx.clip();

    if (kind === 'layered') {
      // Слоистая текстура (алевролит / сланец)
      for (let row = 0; row < h; row += 11) {
        targetCtx.fillStyle = row % 22 === 0 ? '#38bdf8' : '#0284c7';
        targetCtx.globalAlpha = 0.55;
        targetCtx.fillRect(x, y + row, w, 5);
      }
      targetCtx.globalAlpha = 0.85;
      targetCtx.strokeStyle = '#bae6fd';
      targetCtx.lineWidth = 1.4;
      for (let row = 6; row < h; row += 16) {
        targetCtx.beginPath();
        targetCtx.moveTo(x, y + row);
        targetCtx.bezierCurveTo(x + w * 0.35, y + row - 4, x + w * 0.65, y + row + 4, x + w, y + row);
        targetCtx.stroke();
      }
    } else if (kind === 'granular') {
      // Зернисто-кристаллическая структура (габбро / гранитоид)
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
      // Микротрещиноватая зона (катаклазит / брекчия)
      targetCtx.strokeStyle = '#f87171';
      targetCtx.lineWidth = 2;
      targetCtx.beginPath();
      targetCtx.moveTo(x + 8, y + 6);
      targetCtx.lineTo(x + w * 0.45, y + h * 0.48);
      targetCtx.lineTo(x + w - 10, y + h - 8);
      targetCtx.moveTo(x + w * 0.45, y + h * 0.48);
      targetCtx.lineTo(x + w * 0.22, y + h - 10);
      targetCtx.moveTo(x + w * 0.58, y + 10);
      targetCtx.lineTo(x + w * 0.45, y + h * 0.48);
      targetCtx.stroke();
    } else {
      // Пористо-кавернозная текстура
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
    const catalog = [
      { id: 'layered', title: 'Слоистая (Алевролит)', code: 'TEX-01' },
      { id: 'granular', title: 'Кристаллическая (Габбро)', code: 'TEX-02' },
      { id: 'fractured', title: 'Микротрещиноватая', code: 'TEX-03' },
      { id: 'porous', title: 'Пористо-кавернозная', code: 'TEX-04' }
    ];
    let round = 1;
    let score = 0;
    const totalRounds = 3;
    let currentTarget = catalog[0];
    let locked = false;

    btnPrimary.style.display = 'none';
    btnSecondary.style.display = 'none';
    btnRestart.style.display = 'none';
    optionsEl.style.display = 'grid';
    resEl.textContent = '';

    const setupRound = () => {
      locked = false;
      const shuffled = [...catalog].sort(() => Math.random() - 0.5);
      currentTarget = shuffled[0];
      const choices = shuffled.slice(0, 3).sort(() => Math.random() - 0.5);

      hintEl.textContent = `Раунд ${round}/${totalRounds}: Определите эталонную микротекстуру, полученную со сканера радиомикроскопа (×400).`;
      statusEl.innerHTML = `<span>Увеличение: ×400 (Радиоскан)</span><span>Верно: ${score} / ${totalRounds}</span>`;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Left: microscope specimen view
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 24, 188, 182);
      drawMicroTexturePattern(ctx, currentTarget.id, 26, 26, 184, 178);

      // Crosshair reticle
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(120, 26); ctx.lineTo(120, 204);
      ctx.moveTo(26, 115); ctx.lineTo(210, 115);
      ctx.stroke();

      // Right: diagnostic telemetry panel
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('СКАН ОБРАЗЦА #RM-' + (100 + round), 232, 44);
      ctx.font = '11px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Датчик: Радиоволновой 2.0м', 232, 68);
      ctx.fillText('Разрешение: 0.8 мкм/пикс', 232, 88);
      ctx.fillText('Задача: Выберите совпадающую', 232, 118);
      ctx.fillText('текстуру из эталонной базы', 232, 134);
      ctx.fillText('ниже экрана сканера.', 232, 150);

      optionsEl.innerHTML = choices
        .map(
          (ch) => `
          <button type="button" data-tex="${ch.id}" style="background:#1e293b;color:#f8fafc;border:1px solid #38bdf8;border-radius:8px;padding:6px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;">
            <canvas width="110" height="54" data-preview="${ch.id}" style="border-radius:4px;border:1px solid #334155;"></canvas>
            <span style="font-size:11px;font-weight:700;">${ch.title}</span>
          </button>`
        )
        .join('');

      optionsEl.querySelectorAll('canvas[data-preview]').forEach((pv) => {
        const pCtx = pv.getContext('2d');
        drawMicroTexturePattern(pCtx, pv.dataset.preview, 0, 0, pv.width, pv.height);
      });

      optionsEl.querySelectorAll('button[data-tex]').forEach((btn) => {
        const pick = () => {
          if (locked) return;
          locked = true;
          const picked = btn.dataset.tex;
          if (picked === currentTarget.id) {
            score++;
            btn.style.borderColor = '#22c55e';
            btn.style.background = '#14532d';
            resEl.style.color = '#22c55e';
            resEl.textContent = `✔ Точное совпадение: ${currentTarget.title} (${currentTarget.code})`;
          } else {
            btn.style.borderColor = '#ef4444';
            btn.style.background = '#7f1d1d';
            resEl.style.color = '#f59e0b';
            resEl.textContent = `✖ Неверно. На снимке: ${currentTarget.title}`;
          }

          setTimeout(() => {
            if (round < totalRounds) {
              round++;
              setupRound();
            } else {
              optionsEl.style.display = 'none';
              resEl.style.color = score >= 2 ? '#22c55e' : '#f59e0b';
              resEl.textContent = `✔ Диагностика завершена! Верно определено текстур: ${score} из ${totalRounds}.`;
              btnRestart.style.display = 'inline-block';
            }
          }, 950);
        };
        btn.onclick = pick;
      });
    };

    setupRound();
    btnRestart.onclick = () => {
      stopLoop();
      startTextureMatch();
    };
  }

  // ==================== 1. UNIAXIAL COMPRESSION / DEFORMATION ====================
  function startCompression() {
    optionsEl.style.display = 'none';
    const isDeform = eq.id === 'press_deform';
    hintEl.textContent = isDeform
      ? 'Удерживайте подачу, поддерживая скорость нагружения в зелёной зоне ГОСТ 28985-91 для снятия E и ν.'
      : 'Удерживайте подачу пресса в оптимальном темпе (0.5–1.0 МПа/с) до разрушения образца (H=100 × Ø50 мм).';

    let load = 0;
    const targetStrength = 64 + Math.round(Math.random() * 24);
    let rate = 0;
    let holding = false;
    let done = false;
    let qualityHits = 0;
    let totalTicks = 0;
    const curve = [];

    btnPrimary.textContent = 'УДЕРЖИВАТЬ: ПОДАЧА НАГРУЗКИ';
    btnPrimary.style.display = 'inline-block';
    btnRestart.style.display = 'none';
    resEl.textContent = '';

    activeCleanup = bindHold(
      btnPrimary,
      () => { if (!done) holding = true; },
      () => { holding = false; }
    );

    const frame = () => {
      if (!done) {
        if (holding) {
          rate = Math.min(1.45, rate + 0.032);
        } else {
          rate = Math.max(0, rate - 0.045);
        }
        load += rate * 0.42;
        if (rate > 0.05) {
          totalTicks++;
          if (rate >= 0.5 && rate <= 1.05) qualityHits++;
          curve.push({ x: Math.min(1, load / targetStrength), y: Math.min(1, load / targetStrength) });
        }

        if (load >= targetStrength) {
          load = targetStrength;
          done = true;
          holding = false;
          const acc = totalTicks > 0 ? Math.round((qualityHits / totalTicks) * 100) : 70;
          const rc = targetStrength.toFixed(1);
          const eMod = (38 + (acc / 100) * 18).toFixed(1);
          resEl.style.color = acc >= 60 ? '#22c55e' : '#f59e0b';
          resEl.textContent = isDeform
            ? `✔ Разрушение при ${rc} МПа | E = ${eMod} ГПа, ν = 0.24 (Точность режима: ${acc}%)`
            : `✔ Образец разрушен! Предел прочности Rc = ${rc} МПа (Точность режима ГОСТ: ${acc}%)`;
          btnPrimary.style.display = 'none';
          btnRestart.style.display = 'inline-block';
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const px = 95;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(px - 52, 22, 104, 14);
      ctx.fillRect(px - 52, 194, 104, 16);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(px - 44, 36, 8, 158);
      ctx.fillRect(px + 36, 36, 8, 158);

      const platenDrop = Math.min(14, (load / targetStrength) * 14);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(px - 28, 52 + platenDrop, 56, 12);
      ctx.fillRect(px - 28, 178, 56, 14);

      const crack = done ? 1 : load > targetStrength * 0.82 ? 0.45 : 0;
      drawRockCore(px, 121 + platenDrop * 0.5, 48, 104 - platenDrop, crack, '#9ca3af');

      if (isDeform) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(px - 27, 104, 54, 32);
      }

      const gx = 185;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(gx, 28, 225, 22);
      ctx.fillStyle = 'rgba(34,197,94,0.35)';
      ctx.fillRect(gx + 225 * (0.5 / 1.45), 28, 225 * (0.55 / 1.45), 22);
      ctx.fillStyle = rate >= 0.5 && rate <= 1.05 ? '#22c55e' : '#f59e0b';
      ctx.fillRect(gx, 31, 225 * Math.min(1, rate / 1.45), 16);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '11px monospace';
      ctx.fillText(`Скорость нагружения: ${rate.toFixed(2)} МПа/с (норма 0.5–1.0)`, gx, 21);

      const cx = 185, cy = 68, cw = 225, ch = 136;
      ctx.fillStyle = '#0b1220';
      ctx.fillRect(cx, cy, cw, ch);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(cx, cy, cw, ch);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      curve.forEach((pt, idx) => {
        const vx = cx + 10 + pt.x * (cw - 20);
        const vy = cy + ch - 10 - pt.y * (ch - 22);
        if (idx === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      });
      ctx.stroke();

      statusEl.innerHTML = `<span>Нагрузка σ: ${load.toFixed(1)} / ${targetStrength} МПа</span><span>${done ? 'ГОТОВО' : holding ? 'НАГРУЖЕНИЕ...' : 'ПАУЗА'}</span>`;
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startCompression(); };
  }

  // ==================== 2. TRIAXIAL TXT ====================
  function startTriaxial() {
    optionsEl.style.display = 'none';
    hintEl.textContent = 'Этап 1: Накачайте давление обжима σ3 ≈ 5.0 МПа от маслостанции. Этап 2: Доведите осевое σ1 до разрушения.';
    let stage = 1;
    let sigma3 = 0;
    let sigma1 = 0;
    const targetSigma3 = 5.0;
    const peakSigma1 = 84 + Math.round(Math.random() * 14);
    let holding = false;

    btnPrimary.textContent = 'УДЕРЖИВАТЬ: ОБЖИМ В КАМЕРЕ (σ3)';
    btnPrimary.style.display = 'inline-block';
    btnSecondary.textContent = 'ЗАФИКСИРОВАТЬ σ3 → К ОСЕВОМУ';
    btnSecondary.style.display = 'inline-block';
    btnRestart.style.display = 'none';
    resEl.textContent = '';

    activeCleanup = bindHold(
      btnPrimary,
      () => { if (stage < 3) holding = true; },
      () => { holding = false; }
    );

    btnSecondary.onclick = () => {
      if (stage === 1 && sigma3 >= 1.5) {
        stage = 2;
        holding = false;
        btnSecondary.style.display = 'none';
        btnPrimary.textContent = 'УДЕРЖИВАТЬ: ОСЕВАЯ НАГРУЗКА (σ1)';
      }
    };

    const frame = () => {
      if (holding) {
        if (stage === 1) {
          sigma3 = Math.min(8.0, sigma3 + 0.06);
        } else if (stage === 2) {
          sigma1 = Math.min(peakSigma1, sigma1 + 0.55);
          if (sigma1 >= peakSigma1) {
            stage = 3;
            holding = false;
            const err = Math.abs(sigma3 - targetSigma3);
            const ok = err <= 0.8;
            resEl.style.color = ok ? '#22c55e' : '#f59e0b';
            resEl.textContent = ok
              ? `✔ Испытание ТХТ завершено: σ3 = ${sigma3.toFixed(1)} МПа, σ1 = ${sigma1.toFixed(1)} МПа (φ = 34°)`
              : `⚠ Отклонение обжима σ3 = ${sigma3.toFixed(1)} МПа (требовалось 5.0 МПа), σ1 = ${sigma1.toFixed(1)} МПа`;
            btnPrimary.style.display = 'none';
            btnRestart.style.display = 'inline-block';
          }
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const cx = 135, cy = 118;
      ctx.fillStyle = 'rgba(56, 189, 248, ' + Math.min(0.38, sigma3 / 14) + ')';
      ctx.fillRect(cx - 48, cy - 68, 96, 136);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 48, cy - 68, 96, 136);

      drawRockCore(cx, cy, 42, 92, stage === 3 ? 1 : 0, '#a8a29e');

      if (sigma3 > 0.2) {
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText('→', cx - 42, cy);
        ctx.fillText('←', cx + 28, cy);
      }

      const gx = 225;
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '11px monospace';
      ctx.fillText(`Боковой обжим σ3: ${sigma3.toFixed(1)} МПа (цель 5.0)`, gx, 42);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(gx, 48, 190, 18);
      ctx.fillStyle = 'rgba(34,197,94,0.35)';
      ctx.fillRect(gx + 190 * (4.2 / 8), 48, 190 * (1.6 / 8), 18);
      ctx.fillStyle = Math.abs(sigma3 - 5.0) <= 0.8 ? '#22c55e' : '#38bdf8';
      ctx.fillRect(gx, 50, 190 * (sigma3 / 8), 14);

      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(`Осевое напряжение σ1: ${sigma1.toFixed(1)} МПа`, gx, 102);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(gx, 108, 190, 18);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(gx, 110, 190 * (sigma1 / peakSigma1), 14);

      statusEl.innerHTML = `<span>Этап: ${stage === 1 ? '1/2 Обжим' : stage === 2 ? '2/2 Осевое сжатие' : 'Завершено'}</span><span>Маслостанция: АКТИВНА</span>`;
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startTriaxial(); };
  }

  // ==================== 3. SHEAR RIG ====================
  function startShear() {
    optionsEl.style.display = 'none';
    hintEl.textContent = 'Этап 1: Задайте нормальное прижатие σn ≈ 2.00 МПа. Этап 2: Удерживайте подачу сдвига до пикового среза.';
    let stage = 1;
    let sigmaN = 0;
    let tau = 0;
    let shiftX = 0;
    const peakTau = 13.5 + Math.round(Math.random() * 35) / 10;
    let holding = false;

    btnPrimary.textContent = 'УДЕРЖИВАТЬ: ПРИЖАТИЕ (σn)';
    btnPrimary.style.display = 'inline-block';
    btnSecondary.textContent = 'ЗАФИКСИРОВАТЬ σn → К СДВИГУ';
    btnSecondary.style.display = 'inline-block';
    btnRestart.style.display = 'none';
    resEl.textContent = '';

    activeCleanup = bindHold(
      btnPrimary,
      () => { if (stage < 3) holding = true; },
      () => { holding = false; }
    );

    btnSecondary.onclick = () => {
      if (stage === 1 && sigmaN >= 0.8) {
        stage = 2;
        holding = false;
        btnSecondary.style.display = 'none';
        btnPrimary.textContent = 'УДЕРЖИВАТЬ: СДВИГ КАРЕТКИ (τ)';
      }
    };

    const frame = () => {
      if (holding) {
        if (stage === 1) {
          sigmaN = Math.min(3.5, sigmaN + 0.03);
        } else if (stage === 2) {
          tau = Math.min(peakTau, tau + 0.14);
          shiftX = (tau / peakTau) * 24;
          if (tau >= peakTau) {
            stage = 3;
            holding = false;
            const ok = Math.abs(sigmaN - 2.0) <= 0.4;
            resEl.style.color = ok ? '#22c55e' : '#f59e0b';
            resEl.textContent = ok
              ? `✔ Срез по плоскости завершён! σn = ${sigmaN.toFixed(2)} МПа, τmax = ${tau.toFixed(1)} МПа`
              : `⚠ Срез завершён при σn = ${sigmaN.toFixed(2)} МПа (норма 2.00 МПа), τmax = ${tau.toFixed(1)} МПа`;
            btnPrimary.style.display = 'none';
            btnRestart.style.display = 'inline-block';
          }
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const cx = 145, cy = 128;
      ctx.fillStyle = '#475569';
      ctx.fillRect(cx - 54, cy + 4, 108, 34);
      drawRockCore(cx, cy + 16, 76, 26, 0, '#94a3b8');

      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(cx - 54 + shiftX, cy - 36, 108, 34);
      drawRockCore(cx + shiftX, cy - 16, 76, 26, 0, '#cbd5e1');

      ctx.strokeStyle = stage === 3 ? '#ef4444' : '#38bdf8';
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(cx - 65, cy);
      ctx.lineTo(cx + 85, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      const gx = 240;
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '11px monospace';
      ctx.fillText(`Нормальное σn: ${sigmaN.toFixed(2)} МПа (цель 2.00)`, gx, 48);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(gx, 54, 180, 16);
      ctx.fillStyle = 'rgba(34,197,94,0.35)';
      ctx.fillRect(gx + 180 * (1.6 / 3.5), 54, 180 * (0.8 / 3.5), 16);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(gx, 56, 180 * (sigmaN / 3.5), 12);

      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(`Касательное τ: ${tau.toFixed(1)} МПа`, gx, 106);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(gx, 112, 180, 16);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(gx, 114, 180 * (tau / peakTau), 12);

      statusEl.innerHTML = `<span>Смещение каретки: ${(shiftX * 0.2).toFixed(1)} мм</span><span>ГОСТ 21153.5-88</span>`;
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startShear(); };
  }

  // ==================== 4. ULTRASONIC Vp / Vs ====================
  function startUltrasonic() {
    optionsEl.style.display = 'none';
    hintEl.textContent = 'Нажмите «ЗАФИКСИРОВАТЬ ВСТУПЛЕНИЕ», когда курсор осциллографа совпадёт с пиком первой волны (зелёная метка).';
    let cursor = 0;
    let dir = 1;
    const target = 55 + Math.round(Math.random() * 20);
    let running = true;

    btnPrimary.textContent = 'ЗАФИКСИРОВАТЬ ВСТУПЛЕНИЕ ВОЛНЫ';
    btnPrimary.style.display = 'inline-block';
    btnSecondary.style.display = 'none';
    btnRestart.style.display = 'none';
    resEl.textContent = '';

    btnPrimary.onclick = () => {
      if (!running) return;
      running = false;
      const diff = Math.abs(cursor - target);
      const vp = Math.round(5120 - diff * 18);
      const vs = Math.round(2960 - diff * 11);
      const ok = diff <= 9;
      resEl.style.color = ok ? '#22c55e' : '#f59e0b';
      resEl.textContent = ok
        ? `✔ Сигнал зафиксирован: Vp = ${vp} м/с, Vs = ${vs} м/с (ГОСТ 21153.7-75)`
        : `⚠ Смещение фазы: Vp = ${vp} м/с, Vs = ${vs} м/с — повторите замер`;
      btnPrimary.style.display = 'none';
      btnRestart.style.display = 'inline-block';
    };

    const frame = () => {
      if (running) {
        cursor += dir * 1.35;
        if (cursor >= 100) { cursor = 100; dir = -1; }
        if (cursor <= 0) { cursor = 0; dir = 1; }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      drawRockCore(95, 115, 76, 44, 0, '#94a3b8');
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(43, 98, 14, 34);
      ctx.fillRect(133, 98, 14, 34);

      const ox = 175, oy = 32, ow = 242, oh = 164;
      ctx.fillStyle = '#06121e';
      ctx.fillRect(ox, oy, ow, oh);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(ox, oy, ow, oh);

      const tx = ox + (target / 100) * ow;
      ctx.fillStyle = 'rgba(34,197,94,0.22)';
      ctx.fillRect(tx - 16, oy, 32, oh);

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= ow; i += 3) {
        const pct = (i / ow) * 100;
        const amp = pct < target - 4 ? 2 : Math.sin((pct - target) * 0.48) * Math.exp(-(pct - target) * 0.04) * 52;
        const wy = oy + oh / 2 + amp;
        if (i === 0) ctx.moveTo(ox + i, wy);
        else ctx.lineTo(ox + i, wy);
      }
      ctx.stroke();

      const mx = ox + (cursor / 100) * ow;
      ctx.strokeStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(mx, oy);
      ctx.lineTo(mx, oy + oh);
      ctx.stroke();

      statusEl.innerHTML = `<span>Позиция метки: ${Math.round(cursor)} мкс</span><span>Датчики: ПРИЖАТЫ</span>`;
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startUltrasonic(); };
  }

  // ==================== 5. BRAZILIAN TENSILE / INDENTER ====================
  function startIndenter() {
    optionsEl.style.display = 'none';
    hintEl.textContent = 'Удерживайте подачу китайского пресса до диаметрального раскола диска по образующей (ГОСТ 21153.3-85).';
    let force = 0;
    const peakForce = Number((16.5 + Math.random() * 4.5).toFixed(1));
    let holding = false;
    let done = false;

    btnPrimary.textContent = 'УДЕРЖИВАТЬ: РАСТЯЖЕНИЕ (РАСКОЛ)';
    btnPrimary.style.display = 'inline-block';
    btnSecondary.style.display = 'none';
    btnRestart.style.display = 'none';
    resEl.textContent = '';

    activeCleanup = bindHold(
      btnPrimary,
      () => { if (!done) holding = true; },
      () => { holding = false; }
    );

    const frame = () => {
      if (!done && holding) {
        force = Math.min(peakForce, force + 0.16);
        if (force >= peakForce) {
          done = true;
          holding = false;
          const sigmaT = ((2 * peakForce * 1000) / (Math.PI * 50 * 35)).toFixed(2);
          resEl.style.color = '#22c55e';
          resEl.textContent = `✔ Раскол по диаметру при P = ${peakForce} кН | Прочность на растяжение σt = ${sigmaT} МПа`;
          btnPrimary.style.display = 'none';
          btnRestart.style.display = 'inline-block';
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const cx = 140, cy = 118;
      ctx.fillStyle = '#9ca3af';
      ctx.beginPath();
      ctx.arc(cx, cy, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#16a34a';
      ctx.fillRect(cx - 42, cy - 58, 84, 10);
      ctx.fillRect(cx - 42, cy + 48, 84, 10);

      if (done) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 46);
        ctx.lineTo(cx, cy + 46);
        ctx.stroke();
      }

      const gx = 225;
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '11px monospace';
      ctx.fillText(`Усилие раскола P: ${force.toFixed(1)} / ${peakForce} кН`, gx, 64);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(gx, 72, 190, 20);
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(gx, 75, 190 * (force / peakForce), 14);

      statusEl.innerHTML = `<span>Образец: диск Ø50 × 35 мм</span><span>${done ? 'ТРЕЩИНА ЗАФИКСИРОВАНА' : 'ГОСТ 21153.3-85'}</span>`;
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startIndenter(); };
  }

  // ==================== 6. PREP STATIONS ====================
  function startPrep() {
    optionsEl.style.display = 'none';
    const id = eq.id || '';
    const isSaw = id.includes('saw');
    const isGrinder = id.includes('grinder');
    const isBoxes = id.includes('boxes');
    const isCryo = id.includes('cryo');
    const isMix = id.includes('mix');

    hintEl.textContent = isBoxes
      ? 'Удерживайте инструмент, чтобы вскрыть керновый ящик и передать интервалы в журнал.'
      : isSaw
        ? 'Удерживайте подачу алмазного диска, чтобы отрезать цилиндр по зелёной разметке (не перегревайте рез).'
        : isGrinder
          ? 'Удерживайте торцешлифовальный круг до достижения допуска неплоскостности ≤ 0.05 мм.'
          : isCryo
            ? 'Удерживайте режим охлаждения, чтобы довести камеру до -18 °C для испытания мёрзлой породы.'
            : isMix
              ? 'Удерживайте привод перемешивания для получения однородной закладки.'
              : 'Удерживайте режим подготовки пробы до выхода на рабочий параметр.';

    let progress = 0;
    let heat = 0;
    let temp = 20;
    let holding = false;
    let done = false;

    btnPrimary.textContent = isBoxes
      ? 'УДЕРЖИВАТЬ: ВСКРЫТЬ ЯЩИК'
      : isSaw
        ? 'УДЕРЖИВАТЬ: ПОДАЧА ПИЛЫ'
        : isGrinder
          ? 'УДЕРЖИВАТЬ: ШЛИФОВКА ТОРЦОВ'
          : isCryo
            ? 'УДЕРЖИВАТЬ: ОХЛАЖДЕНИЕ (-18 °C)'
            : isMix
              ? 'УДЕРЖИВАТЬ: ЗАМЕС СМЕСИ'
              : 'УДЕРЖИВАТЬ: ВЫПОЛНИТЬ РЕЖИМ';

    btnPrimary.style.display = 'inline-block';
    btnSecondary.style.display = 'none';
    btnRestart.style.display = 'none';
    resEl.textContent = '';

    activeCleanup = bindHold(
      btnPrimary,
      () => { if (!done) holding = true; },
      () => { holding = false; }
    );

    const frame = () => {
      if (!done) {
        if (holding) {
          const sawFactor = isSaw && heat > 0.78 ? 0.45 : 1;
          progress = Math.min(1, progress + 0.011 * sawFactor);
          if (isSaw) heat = Math.min(1, heat + 0.012);
          if (isCryo) temp = Math.max(-18, temp - 0.35);
        } else {
          if (isSaw) heat = Math.max(0, heat - 0.022);
          if (isCryo) temp = Math.min(20, temp + 0.12);
        }

        if (progress >= 1) {
          done = true;
          holding = false;
          resEl.style.color = '#22c55e';
          resEl.textContent = isBoxes
            ? '✔ Ящик вскрыт! Интервалы глубин промаркированы и переданы на распил.'
            : isSaw
              ? '✔ Керн отрезан в размер H = 100.0 мм (Ø50.0 мм).'
              : isGrinder
                ? '✔ Торцы отшлифованы: неплоскостность 0.01 мм (допуск ≤ 0.05 мм).'
                : isCryo
                  ? '✔ Образец выдержан в криокамере при -18.0 °C.'
                  : isMix
                    ? '✔ Закладочная смесь перемешана до однородной консистенции.'
                    : `✔ Операция «${eq.name}» успешно завершена в допуске.`;
          btnPrimary.style.display = 'none';
          btnRestart.style.display = 'inline-block';
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (isBoxes) {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(110, 32, 220, 166);
        ctx.strokeStyle = '#f59e0b';
        ctx.strokeRect(110, 32, 220, 166);
        const bolts = [
          [128, 50], [312, 50], [128, 180], [312, 180]
        ];
        bolts.forEach(([bx, by], idx) => {
          const boltDone = progress >= (idx + 1) * 0.25;
          ctx.fillStyle = boltDone ? '#22c55e' : '#cbd5e1';
          ctx.beginPath();
          ctx.arc(bx, by, 7, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (isSaw) {
        drawRockCore(220, 145, 190, 44, 0, '#9ca3af');
        ctx.strokeStyle = '#22c55e';
        ctx.beginPath();
        ctx.moveTo(190, 95);
        ctx.lineTo(190, 175);
        ctx.stroke();

        const bladeY = 74 + progress * 72;
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(190, bladeY, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = heat > 0.78 ? '#ef4444' : '#38bdf8';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(310, 34, 104, 14);
        ctx.fillStyle = heat > 0.78 ? '#ef4444' : '#38bdf8';
        ctx.fillRect(310, 34, 104 * heat, 14);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '10px monospace';
        ctx.fillText(`Нагрев диска: ${Math.round(heat * 100)}%`, 310, 26);
      } else if (isCryo) {
        ctx.fillStyle = '#082f49';
        ctx.fillRect(100, 34, 240, 160);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(100, 34, 240, 160);
        drawRockCore(220, 114, 96, 52, 0, temp <= -10 ? '#bae6fd' : '#94a3b8');
        ctx.fillStyle = '#7dd3fc';
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`t°: ${temp.toFixed(1)} °C / -18.0 °C`, 220, 182);
        ctx.textAlign = 'left';
      } else {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(220, 115, 72, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.stroke();
        drawRockCore(220, 115, 92, 46, 0, '#9ca3af');
      }

      statusEl.innerHTML = `<span>Прогресс операции: ${Math.round(progress * 100)}%</span><span>${eq.gost || ''}</span>`;
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startPrep(); };
  }

  switch (eq.gameType) {
    case 'texture_match':
      startTextureMatch();
      break;
    case 'triaxial':
      startTriaxial();
      break;
    case 'shear':
      startShear();
      break;
    case 'ultrasonic':
      startUltrasonic();
      break;
    case 'indenter':
      startIndenter();
      break;
    case 'prep':
      startPrep();
      break;
    case 'compression':
    default:
      startCompression();
      break;
  }
}