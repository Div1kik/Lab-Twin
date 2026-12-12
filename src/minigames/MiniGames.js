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
      <canvas id="mgCanvas" width="440" height="230" style="width:100%;height:auto;border-radius:8px;background:#0f172a;display:block;border:1px solid #334155;"></canvas>
      <div id="mgOptions" style="display:none;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px;"></div>
      <div id="mgStatus" style="margin-top:8px;font-family:monospace;font-size:12px;color:#7dd3fc;display:flex;justify-content:space-between;"></div>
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

  // ==================== 1 ЭТАЖ: 3D-ПРИНТЕР (printer) ====================
  function startPrinter() {
    optionsEl.style.display = 'none';
    hintEl.textContent = 'Удерживайте экструзию для печати слоёв оснастки. Следите за температурой сопла (норма 200–225 °C).';
    let progress = 0;
    let nozzleTemp = 205;
    let holding = false;
    let done = false;
    let goodTicks = 0;
    let ticks = 0;

    btnPrimary.textContent = 'УДЕРЖИВАТЬ: ЭКСТРУЗИЯ СЛОЁВ';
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
          nozzleTemp = Math.min(255, nozzleTemp + 0.55);
          const tempOk = nozzleTemp >= 198 && nozzleTemp <= 228;
          ticks++;
          if (tempOk) goodTicks++;
          progress = Math.min(1, progress + (tempOk ? 0.0085 : 0.0045));
        } else {
          nozzleTemp = Math.max(185, nozzleTemp - 0.35);
        }
        if (progress >= 1) {
          done = true;
          holding = false;
          const acc = ticks ? Math.round((goodTicks / ticks) * 100) : 85;
          resEl.style.color = acc >= 65 ? '#22c55e' : '#f59e0b';
          resEl.textContent = `✔ Деталь напечатана (слоёв: ${Math.round(progress * 120)}/120, точность режима: ${acc}%)`;
          btnPrimary.style.display = 'none';
          btnRestart.style.display = 'inline-block';
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const bedX = 110, bedY = 185, bedW = 160, bedH = 12;
      ctx.fillStyle = '#334155';
      ctx.fillRect(bedX, bedY, bedW, bedH);

      const totalH = 92;
      const curH = totalH * progress;
      const printX = 145, printW = 90;
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(printX, bedY - curH, printW, curH);

      const nozzleY = bedY - curH - 12;
      const nozzleX = printX + (printW - 20) * (0.5 + 0.5 * Math.sin(progress * 38));
      ctx.fillStyle = nozzleTemp > 228 ? '#ef4444' : '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(nozzleX, nozzleY);
      ctx.lineTo(nozzleX + 20, nozzleY);
      ctx.lineTo(nozzleX + 10, nozzleY + 12);
      ctx.closePath();
      ctx.fill();

      const gx = 305;
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '11px monospace';
      ctx.fillText(`Сопло: ${nozzleTemp.toFixed(0)} °C (198–228)`, gx, 52);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(gx, 60, 110, 16);
      ctx.fillStyle = nozzleTemp >= 198 && nozzleTemp <= 228 ? '#22c55e' : '#f59e0b';
      ctx.fillRect(gx, 62, 110 * Math.min(1, (nozzleTemp - 170) / 90), 12);

      statusEl.innerHTML = `<span>Слой: ${Math.round(progress * 120)}/120</span><span>${done ? 'ГОТОВО' : (holding ? 'ПЕЧАТЬ...' : 'ОЖИДАНИЕ')}</span>`;
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startPrinter(); };
  }

  // ==================== 1 ЭТАЖ: ПАЯЛЬНАЯ СТАНЦИЯ (solder) ====================
  function startSolder() {
    optionsEl.style.display = 'none';
    hintEl.textContent = 'Шаг 1: Прогрейте жало до 320–350 °C. Шаг 2: Зафиксируйте пайку, когда температура в зелёной зоне.';
    let temp = 240;
    let dir = 1;
    let holding = false;
    let done = false;
    let jointProgress = 0;

    btnPrimary.textContent = 'УДЕРЖИВАТЬ: ПОДАЧА ПРИПОЯ И ПРОГРЕВ';
    btnPrimary.style.display = 'inline-block';
    btnSecondary.textContent = 'ЗАПАЯТЬ КОНТАКТ';
    btnSecondary.style.display = 'inline-block';
    btnRestart.style.display = 'none';
    resEl.textContent = '';

    activeCleanup = bindHold(
      btnPrimary,
      () => { if (!done) holding = true; },
      () => { holding = false; }
    );

    const finishJoint = () => {
      if (done) return;
      const inZone = temp >= 315 && temp <= 355;
      if (inZone) {
        jointProgress = Math.min(1, jointProgress + 0.5);
        if (jointProgress >= 1) {
          done = true;
          holding = false;
          resEl.style.color = '#22c55e';
          resEl.textContent = `✔ Контактная площадка пропаяна ровно (${temp.toFixed(0)} °C). Прозвонка ОК.`;
          btnPrimary.style.display = 'none';
          btnSecondary.style.display = 'none';
          btnRestart.style.display = 'inline-block';
        } else {
          resEl.style.color = '#38bdf8';
          resEl.textContent = `Контакт подхвачен (${Math.round(jointProgress * 100)}%) — нажмите «ЗАПАЯТЬ КОНТАКТ» ещё раз.`;
        }
      } else {
        resEl.style.color = '#f59e0b';
        resEl.textContent = `Температура ${temp.toFixed(0)} °C вне зоны 315–355 °C — подстройте нагрев!`;
      }
    };

    btnSecondary.onclick = finishJoint;

    const frame = () => {
      if (!done) {
        if (holding) {
          temp = Math.min(410, temp + 1.4);
        } else {
          temp += dir * 0.65;
          if (temp >= 375) dir = -1;
          if (temp <= 255) dir = 1;
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(75, 130, 180, 56);
      ctx.strokeStyle = '#10b981';
      ctx.strokeRect(75, 130, 180, 56);

      ctx.fillStyle = jointProgress >= 1 ? '#22c55e' : '#eab308';
      ctx.beginPath();
      ctx.arc(165, 158, 12 + jointProgress * 4, 0, Math.PI * 2);
      ctx.fill();

      const tipY = 142 - (done ? 18 : 0);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(230, 60);
      ctx.lineTo(170, tipY);
      ctx.stroke();

      const gx = 285;
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '11px monospace';
      ctx.fillText(`Жало: ${temp.toFixed(0)} °C (315–355)`, gx, 60);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(gx, 68, 130, 18);
      ctx.fillStyle = 'rgba(34,197,94,0.35)';
      ctx.fillRect(gx + 130 * ((315 - 220) / 200), 68, 130 * (40 / 200), 18);
      const pos = Math.max(0, Math.min(1, (temp - 220) / 200));
      ctx.fillStyle = temp >= 315 && temp <= 355 ? '#22c55e' : '#f97316';
      ctx.fillRect(gx + pos * 126, 66, 4, 22);

      statusEl.innerHTML = `<span>Пайка: ${Math.round(jointProgress * 100)}%</span><span>${temp >= 315 && temp <= 355 ? 'ЗОНА ОК' : 'РЕГУЛИРОВКА'}</span>`;
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startSolder(); };
  }

  // ==================== 1 ЭТАЖ: СЛОМАЙ ГВОЗДЬ (nails) ====================
  function startNails() {
    optionsEl.style.display = 'none';
    hintEl.textContent = 'Евгенич: «Бери за шляпку и за остриё — удерживай усилие, чтобы согнуть и сломать гвоздь!»';
    let bend = 0;
    let holding = false;
    let done = false;

    btnPrimary.textContent = 'УДЕРЖИВАТЬ: ГНУТЬ ГВОЗДЬ';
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
          bend = Math.min(1, bend + 0.0095);
        } else {
          bend = Math.max(0, bend - 0.004);
        }
        if (bend >= 1) {
          done = true;
          holding = false;
          resEl.style.color = '#22c55e';
          resEl.textContent = '✔ Гвоздь сломан пополам! Евгенич кивает: «Крепко, по-рабочему!»';
          btnPrimary.style.display = 'none';
          btnRestart.style.display = 'inline-block';
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cx = 220, cy = 115;
      const angle = bend * 0.95;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-angle);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-90, -4, 90, 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-96, -9, 6, 18);
      ctx.restore();

      ctx.save();
      ctx.translate(cx + bend * 8, cy + bend * 6);
      ctx.rotate(angle);
      ctx.fillStyle = done ? '#ef4444' : '#cbd5e1';
      ctx.fillRect(0, -4, 90, 8);
      ctx.restore();

      statusEl.innerHTML = `<span>Усталость металла: ${Math.round(bend * 100)}%</span><span>${done ? 'СЛОМАН' : (holding ? 'УСИЛИЕ...' : 'ПАУЗА')}</span>`;
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startNails(); };
  }

  // ==================== 1 ЭТАЖ: ПОДХОД СО ШТАНГОЙ (barbell) ====================
  function startBarbell() {
    optionsEl.style.display = 'none';
    hintEl.textContent = 'Эдуардыч: «Удерживай жим вверх до полного выпрямления, затем отпусти для опускания. Нужно 5 повторений!»';
    let reps = 0;
    const targetReps = 5;
    let lift = 0;
    let reachedTop = false;
    let holding = false;
    let done = false;

    btnPrimary.textContent = 'УДЕРЖИВАТЬ: ЖИМ ВВЕРХ';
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
          lift = Math.min(1, lift + 0.032);
          if (lift >= 0.96) reachedTop = true;
        } else {
          lift = Math.max(0, lift - 0.028);
          if (lift <= 0.04 && reachedTop) {
            reps++;
            reachedTop = false;
            if (reps >= targetReps) {
              done = true;
              holding = false;
              resEl.style.color = '#22c55e';
              resEl.textContent = `✔ Подход выполнен: ${targetReps}/${targetReps} чистых повторений! Эдуардыч одобряет.`;
              btnPrimary.style.display = 'none';
              btnRestart.style.display = 'inline-block';
            }
          }
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cx = 220;
      const yBottom = 165;
      const yTop = 62;
      const barY = yBottom - (yBottom - yTop) * lift;

      ctx.fillStyle = '#475569';
      ctx.fillRect(cx - 55, yTop - 6, 8, yBottom - yTop + 24);
      ctx.fillRect(cx + 47, yTop - 6, 8, yBottom - yTop + 24);

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - 115, barY);
      ctx.lineTo(cx + 115, barY);
      ctx.stroke();

      ctx.fillStyle = '#ea580c';
      for (const bx of [cx - 95, cx - 80, cx + 68, cx + 83]) {
        ctx.fillRect(bx, barY - 16, 12, 32);
      }

      statusEl.innerHTML = `<span>Повторения: ${reps} / ${targetReps}</span><span>${done ? 'ПОДХОД ЗАВЕРШЁН' : (holding ? 'ЖИМ...' : 'ОПУСКАНИЕ')}</span>`;
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startBarbell(); };
  }

  // ==================== БАЗОВЫЕ МИНИ-ИГРЫ (0..6) ====================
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

      hintEl.textContent = `Раунд ${round}/${totalRounds}: Выберите совпадающую микротекстуру со сканера радиомикроскопа.`;
      statusEl.innerHTML = `<span>Увеличение: ×400</span><span>Верно: ${score}/${totalRounds}</span>`;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 24, 188, 182);
      drawMicroTexturePattern(ctx, currentTarget.id, 26, 26, 184, 178);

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
            if (round < totalRounds) {
              round++;
              setupRound();
            } else {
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

  function startCompression() {
    optionsEl.style.display = 'none';
    hintEl.textContent = 'Удерживайте подачу пресса в зелёной зоне (0.5–1.0 МПа/с) до разрушения образца.';
    let load = 0;
    const targetStrength = 64 + Math.round(Math.random() * 24);
    let rate = 0;
    let holding = false;
    let done = false;

    btnPrimary.textContent = 'УДЕРЖИВАТЬ: ПОДАЧА НАГРУЗКИ';
    btnPrimary.style.display = 'inline-block';
    btnSecondary.style.display = 'none';
    btnRestart.style.display = 'none';
    resEl.textContent = '';

    activeCleanup = bindHold(btnPrimary, () => { if (!done) holding = true; }, () => { holding = false; });

    const frame = () => {
      if (!done) {
        rate = holding ? Math.min(1.45, rate + 0.032) : Math.max(0, rate - 0.045);
        load += rate * 0.42;
        if (load >= targetStrength) {
          load = targetStrength;
          done = true;
          holding = false;
          resEl.style.color = '#22c55e';
          resEl.textContent = `✔ Разрушение при Rc = ${targetStrength.toFixed(1)} МПа`;
          btnPrimary.style.display = 'none';
          btnRestart.style.display = 'inline-block';
        }
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawRockCore(105, 118, 50, 100, done ? 1 : (load > targetStrength * 0.8 ? 0.5 : 0));
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(185, 45, 220, 20);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(185, 47, 220 * (load / targetStrength), 16);
      statusEl.innerHTML = `<span>σ: ${load.toFixed(1)} / ${targetStrength} МПа</span><span>${done ? 'ГОТОВО' : (holding ? 'НАГРУЖЕНИЕ' : 'ПАУЗА')}</span>`;
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startCompression(); };
  }

  function startPrep() {
    optionsEl.style.display = 'none';
    hintEl.textContent = 'Удерживайте режим подготовки пробы до выхода на рабочий параметр.';
    let progress = 0;
    let holding = false;
    let done = false;

    btnPrimary.textContent = 'УДЕРЖИВАТЬ: ВЫПОЛНИТЬ РЕЖИМ';
    btnPrimary.style.display = 'inline-block';
    btnSecondary.style.display = 'none';
    btnRestart.style.display = 'none';
    resEl.textContent = '';

    activeCleanup = bindHold(btnPrimary, () => { if (!done) holding = true; }, () => { holding = false; });

    const frame = () => {
      if (!done && holding) {
        progress = Math.min(1, progress + 0.012);
        if (progress >= 1) {
          done = true;
          holding = false;
          resEl.style.color = '#22c55e';
          resEl.textContent = `✔ Операция «${eq.name}» завершена.`;
          btnPrimary.style.display = 'none';
          btnRestart.style.display = 'inline-block';
        }
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawRockCore(220, 115, 96, 48, 0, '#9ca3af');
      statusEl.innerHTML = `<span>Прогресс: ${Math.round(progress * 100)}%</span><span>${eq.gost || ''}</span>`;
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    btnRestart.onclick = () => { stopLoop(); startPrep(); };
  }

  switch (eq.gameType) {
    case 'printer':
      startPrinter();
      break;
    case 'solder':
      startSolder();
      break;
    case 'nails':
      startNails();
      break;
    case 'barbell':
      startBarbell();
      break;
    case 'texture_match':
      startTextureMatch();
      break;
    case 'prep':
      startPrep();
      break;
    case 'triaxial':
    case 'shear':
    case 'ultrasonic':
    case 'indenter':
    case 'compression':
    default:
      startCompression();
      break;
  }
}
