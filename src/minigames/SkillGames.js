// Интерактивные мини-игры профессий Lab-Twin.
// Каждая игра — самостоятельный canvas-модуль, привязанный к реальному прибору/занятию:
//   nails      — стенд «Сломай гвоздь» (молоток + зона точного удара)
//   barbell    — жим штанги (удерживай в верхней точке)
//   printer    — 3D-принтер (калибровка стола → нагрев сопла → печать)
//   solder     — паяльная станция (температура жала + пайка контактов)
//   microscope — радиомикроскоп (фокусировка → определение минерала)
//
// Использование: const game = mountSkillGame(kind, container, { onComplete }); game.destroy();

const FONT = '"Inter","Segoe UI",system-ui,-apple-system,sans-serif';

function hexToRgba(hex, a) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return `rgba(91,140,255,${a})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function setupCanvas(canvas, w, h) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = '100%';
  canvas.style.maxWidth = `${w}px`;
  canvas.style.height = 'auto';
  canvas.style.aspectRatio = `${w} / ${h}`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function pointerPos(canvas, ev, w, h) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * w,
    y: ((ev.clientY - rect.top) / Math.max(1, rect.height)) * h
  };
}

function createLoop(step) {
  let raf = null;
  let last = 0;
  let alive = true;
  const tick = (ts) => {
    if (!alive) return;
    const dt = last ? Math.min(0.1, Math.max(0.001, (ts - last) / 1000)) : 0.016;
    last = ts;
    step(dt, ts / 1000);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return {
    stop() {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
    }
  };
}

function drawPanelBg(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0d1730');
  g.addColorStop(1, '#091020');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(148,163,184,0.12)';
  ctx.lineWidth = 1;
  for (let x = 20; x < w; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 20; y < h; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
}

function drawText(ctx, text, x, y, opts = {}) {
  ctx.save();
  ctx.font = `${opts.weight || 600} ${opts.size || 12}px ${FONT}`;
  ctx.fillStyle = opts.color || '#e2e8f0';
  ctx.textAlign = opts.align || 'left';
  ctx.textBaseline = opts.baseline || 'alphabetic';
  ctx.fillText(text, x, y);
  ctx.restore();
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function buildShell(container, { hint }) {
  container.innerHTML = `
    <div class="sg-wrap">
      <canvas class="sg-canvas"></canvas>
      <div class="sg-hud"></div>
      <div class="sg-hint">${hint || ''}</div>
    </div>
  `;
  return {
    canvas: container.querySelector('.sg-canvas'),
    hud: container.querySelector('.sg-hud')
  };
}

// ============================================================ ГВОЗДЬ
function startNails(container, opts) {
  const W = 520, H = 260;
  const { canvas, hud } = buildShell(container, {
    hint: 'Кликни по полю или нажми «Ударить», когда бегунок окажется в зелёной зоне — удар будет точным и сильнее согнёт гвоздь.'
  });
  const ctx = setupCanvas(canvas, W, H);

  hud.innerHTML = `
    <div class="sg-row">
      <div class="sg-stat"><span>Усталость металла</span><b id="sgNailsFat">0%</b></div>
      <div class="sg-stat"><span>Ударов</span><b id="sgNailsHits">0</b></div>
      <button type="button" class="sg-btn sg-btn--primary" id="sgNailsHit">🔨 Ударить</button>
    </div>
    <div class="sg-meter"><i id="sgNailsBar" style="width:0%"></i></div>
  `;
  const elFat = hud.querySelector('#sgNailsFat');
  const elHits = hud.querySelector('#sgNailsHits');
  const elBar = hud.querySelector('#sgNailsBar');
  const btnHit = hud.querySelector('#sgNailsHit');

  let fatigue = 0;
  let hits = 0;
  let targetCenter = 0.5;
  let strikeAnim = 0;
  let lastQuality = '';
  let lastQualityT = -10;
  let broken = false;
  let done = false;
  let time = 0;

  function newTarget() {
    targetCenter = 0.18 + Math.random() * 0.64;
  }
  newTarget();

  function strike() {
    if (broken) return;
    const marker = 0.5 + 0.46 * Math.sin(time * 5.4);
    const dist = Math.abs(marker - targetCenter);
    const precise = dist < 0.09;
    const good = dist < 0.17;
    const add = precise ? 26 : good ? 17 : 9;
    fatigue = Math.min(100, fatigue + add);
    hits += 1;
    strikeAnim = 0.22;
    lastQuality = precise ? 'Точный удар!' : good ? 'Хороший удар' : 'Скользящий удар';
    lastQualityT = time;
    if (fatigue >= 100) {
      broken = true;
      if (!done) {
        done = true;
        opts.onComplete?.(`Гвоздь сломан за ${hits} удар(ов)! Александр (Евгенич) одобрительно кивает.`);
      }
    } else {
      newTarget();
    }
    elFat.textContent = `${Math.round(fatigue)}%`;
    elHits.textContent = String(hits);
    elBar.style.width = `${fatigue}%`;
  }

  btnHit.addEventListener('click', strike);
  canvas.addEventListener('click', strike);

  function render(dt, t) {
    time = t;
    if (strikeAnim > 0) strikeAnim = Math.max(0, strikeAnim - dt);
    drawPanelBg(ctx, W, H);

    // Тиски
    ctx.save();
    const clampG = ctx.createLinearGradient(0, 92, 0, 168);
    clampG.addColorStop(0, '#64748b'); clampG.addColorStop(1, '#1e293b');
    ctx.fillStyle = clampG;
    roundRectPath(ctx, 44, 92, 78, 76, 8); ctx.fill();
    ctx.fillStyle = '#0f172a';
    roundRectPath(ctx, 112, 110, 18, 40, 4); ctx.fill();
    ctx.fillStyle = '#94a3b8';
    roundRectPath(ctx, 52, 104, 10, 52, 3); ctx.fill();
    drawText(ctx, 'СТАЛЬ', 62, 188, { size: 10, color: '#64748b', weight: 700 });
    ctx.restore();

    // Гвоздь
    const baseX = 128, baseY = 130;
    const total = 250;
    const bend = Math.min(88, fatigue * 0.88);
    const rad = (bend * Math.PI) / 180;
    const seg1 = total * 0.42;
    const seg2 = total * 0.58;
    const elbowX = baseX + seg1;
    const elbowY = baseY;

    ctx.save();
    ctx.lineCap = 'round';
    if (!broken) {
      const endX = elbowX + Math.cos(rad) * seg2;
      const endY = elbowY + Math.sin(rad) * seg2;
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(elbowX, elbowY); ctx.lineTo(endX, endY); ctx.stroke();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(baseX, baseY - 1.6); ctx.lineTo(elbowX, elbowY - 1.6); ctx.lineTo(endX, endY - 1.6); ctx.stroke();
      // шляпка
      ctx.fillStyle = '#cbd5e1';
      roundRectPath(ctx, baseX - 12, baseY - 9, 12, 18, 3); ctx.fill();
      // трещины
      const cracks = Math.floor(fatigue / 22);
      for (let i = 0; i < cracks; i++) {
        const cx0 = elbowX - 10 + i * 6;
        ctx.strokeStyle = 'rgba(15,23,42,0.75)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx0, elbowY - 5);
        ctx.lineTo(cx0 + 3, elbowY - 1);
        ctx.lineTo(cx0 - 1, elbowY + 3);
        ctx.lineTo(cx0 + 2, elbowY + 6);
        ctx.stroke();
      }
    } else {
      // обломки
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(elbowX, elbowY); ctx.stroke();
      const drop = Math.min(40, (time - lastQualityT) * 120);
      const endX = elbowX + Math.cos(rad) * seg2 * 0.9 + 18;
      const endY = elbowY + Math.sin(rad) * seg2 + drop;
      ctx.beginPath(); ctx.moveTo(elbowX + 6, elbowY + 2); ctx.lineTo(endX, endY); ctx.stroke();
      // искры
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + time;
        const r = 14 + ((time * 70 + i * 13) % 34);
        ctx.fillStyle = `rgba(251,191,36,${Math.max(0, 1 - r / 48)})`;
        ctx.beginPath();
        ctx.arc(elbowX + Math.cos(ang) * r, elbowY + Math.sin(ang) * r, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Молоток
    ctx.save();
    const restAng = -0.95;
    const swing = strikeAnim > 0 ? Math.sin((1 - strikeAnim / 0.22) * Math.PI) : 0;
    const hammerAng = restAng + swing * 1.55;
    const pivotX = 380, pivotY = 78;
    ctx.translate(pivotX, pivotY);
    ctx.rotate(hammerAng);
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 96); ctx.stroke();
    ctx.fillStyle = '#64748b';
    roundRectPath(ctx, -20, 88, 40, 22, 5); ctx.fill();
    ctx.fillStyle = '#94a3b8';
    roundRectPath(ctx, -20, 88, 40, 8, 4); ctx.fill();
    ctx.restore();

    // Шкала точности
    const bx = 60, by = 222, bw = 400, bh = 16;
    ctx.fillStyle = 'rgba(148,163,184,0.16)';
    roundRectPath(ctx, bx, by, bw, bh, 8); ctx.fill();
    const tx = bx + targetCenter * bw - 28;
    ctx.fillStyle = 'rgba(52,211,153,0.35)';
    roundRectPath(ctx, tx, by, 56, bh, 8); ctx.fill();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, tx, by, 56, bh, 8); ctx.stroke();
    const marker = 0.5 + 0.46 * Math.sin(time * 5.4);
    const mx = bx + marker * bw;
    ctx.fillStyle = '#f8fafc';
    roundRectPath(ctx, mx - 3, by - 5, 6, bh + 10, 3); ctx.fill();
    drawText(ctx, 'зона удара', bx + bw/2, by + 34, { size: 10, color: '#64748b', align: 'center' });

    if (time - lastQualityT < 1.2 && lastQuality) {
      ctx.globalAlpha = Math.max(0, 1 - (time - lastQualityT) / 1.2);
      drawText(ctx, lastQuality, W / 2, 44, { size: 15, weight: 800, color: broken ? '#34d399' : '#fbbf24', align: 'center' });
      ctx.globalAlpha = 1;
    }
    if (broken) {
      drawText(ctx, '💥 ГВОЗДЬ СЛОМАН!', W / 2, 26, { size: 16, weight: 800, color: '#34d399', align: 'center' });
    }
  }

  const loop = createLoop(render);
  return { destroy() { loop.stop(); } };
}

// ============================================================ ШТАНГА
function startBarbell(container, opts) {
  const W = 520, H = 260;
  const { canvas, hud } = buildShell(container, {
    hint: 'Зажми и удерживай кнопку (или ПРОБЕЛ / палец на поле), чтобы выжать штангу. Удержи её в верхней зоне около секунды, затем плавно опусти.'
  });
  const ctx = setupCanvas(canvas, W, H);
  const GOAL = 5;

  hud.innerHTML = `
    <div class="sg-row">
      <div class="sg-stat"><span>Повторы</span><b id="sgBarReps">0 / ${GOAL}</b></div>
      <div class="sg-stat"><span>Фиксация вверху</span><b id="sgBarLock">0%</b></div>
      <button type="button" class="sg-btn sg-btn--primary" id="sgBarHold">🏋️ Держать (выжимать)</button>
    </div>
    <div class="sg-meter"><i id="sgBarBar" style="width:0%"></i></div>
  `;
  const elReps = hud.querySelector('#sgBarReps');
  const elLock = hud.querySelector('#sgBarLock');
  const elBar = hud.querySelector('#sgBarBar');
  const btnHold = hud.querySelector('#sgBarHold');

  let height = 0; // 0 — штанга у груди, 1 — вверху
  let holding = false;
  let lockTimer = 0;
  let reps = 0;
  let atTop = false;
  let done = false;
  let flash = 0;

  const setHold = (v) => { holding = v; btnHold.classList.toggle('sg-btn--active', v); };
  btnHold.addEventListener('pointerdown', (e) => { e.preventDefault(); setHold(true); });
  window.addEventListener('pointerup', () => setHold(false));
  btnHold.addEventListener('pointercancel', () => setHold(false));
  canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); setHold(true); });
  canvas.addEventListener('pointerup', () => setHold(false));
  const onKeyDown = (e) => { if (e.code === 'Space') { e.preventDefault(); setHold(true); } };
  const onKeyUp = (e) => { if (e.code === 'Space') setHold(false); };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function update(dt) {
    if (done) { height += (0 - height) * Math.min(1, dt * 3); return; }
    if (holding) height = Math.min(1, height + dt * 0.85);
    else height = Math.max(0, height - dt * 1.25);
    if (flash > 0) flash -= dt;

    const inZone = height >= 0.78 && height <= 1;
    if (inZone && !atTop) lockTimer = Math.min(1, lockTimer + dt / 0.65);
    else if (!inZone) lockTimer = Math.max(0, lockTimer - dt * 2.2);

    if (lockTimer >= 1 && !atTop) {
      atTop = true;
      reps += 1;
      flash = 0.9;
      elReps.textContent = `${reps} / ${GOAL}`;
      if (reps >= GOAL) {
        done = true;
        opts.onComplete?.(`Подход выполнен: ${GOAL} повторений! Эдуардыч ставит штангу на стойку.`);
      }
    }
    if (atTop && height < 0.18) { atTop = false; lockTimer = 0; }
    if (!atTop && reps < GOAL) {
      elLock.textContent = `${Math.round(inZone ? lockTimer * 100 : 0)}%`;
      elBar.style.width = `${inZone ? lockTimer * 100 : 0}%`;
    } else if (atTop) {
      elLock.textContent = 'Опускай ↓';
      elBar.style.width = '100%';
    }
  }

  function render() {
    drawPanelBg(ctx, W, H);

    // Помост и стойка
    ctx.fillStyle = 'rgba(148,163,184,0.12)';
    roundRectPath(ctx, 60, 226, 400, 16, 8); ctx.fill();
    ctx.fillStyle = '#475569';
    roundRectPath(ctx, 104, 52, 10, 180, 4); ctx.fill();
    roundRectPath(ctx, 406, 52, 10, 180, 4); ctx.fill();
    // верхняя зона
    const topBarY = 84;
    ctx.fillStyle = 'rgba(52,211,153,0.14)';
    roundRectPath(ctx, 118, topBarY - 16, 284, 32, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(52,211,153,0.6)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, 118, topBarY - 16, 284, 32, 8); ctx.stroke();
    ctx.setLineDash([]);
    drawText(ctx, 'зона фиксации', 260, topBarY - 22, { size: 10, color: '#34d399', align: 'center' });

    const lowBarY = 172;
    const barY = lowBarY + (topBarY - lowBarY) * height;

    // Атлет
    const cx = 260;
    const footY = 224;
    const crouch = (1 - height) * 7;
    const hipY = footY - 44 + crouch;
    const shY = hipY - 26;
    const headY = shY - 15;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // ноги
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(cx - 12, hipY); ctx.lineTo(cx - 18, footY);
    ctx.moveTo(cx + 12, hipY); ctx.lineTo(cx + 18, footY);
    ctx.stroke();
    // торс
    const torsoG = ctx.createLinearGradient(cx - 18, shY, cx + 18, hipY);
    torsoG.addColorStop(0, '#16a34a'); torsoG.addColorStop(1, '#15803d');
    ctx.fillStyle = torsoG;
    roundRectPath(ctx, cx - 18, shY - 6, 36, 34, 12); ctx.fill();
    // голова
    ctx.fillStyle = '#f1c29b';
    ctx.beginPath(); ctx.arc(cx, headY, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#292524';
    ctx.beginPath(); ctx.arc(cx, headY - 2.6, 12.2, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    // руки к грифу
    const gripY = barY;
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx - 16, shY + 2); ctx.lineTo(cx - 44, (shY + gripY) * 0.5 - 2); ctx.lineTo(cx - 44, gripY);
    ctx.moveTo(cx + 16, shY + 2); ctx.lineTo(cx + 44, (shY + gripY) * 0.5 - 2); ctx.lineTo(cx + 44, gripY);
    ctx.stroke();
    ctx.fillStyle = '#f1c29b';
    ctx.beginPath();
    ctx.arc(cx - 44, gripY, 5.4, 0, Math.PI * 2);
    ctx.arc(cx + 44, gripY, 5.4, 0, Math.PI * 2);
    ctx.fill();

    // Гриф и блины
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx - 96, barY); ctx.lineTo(cx + 96, barY); ctx.stroke();
    for (const side of [-1, 1]) {
      const px = cx + side * 84;
      ctx.fillStyle = '#ea580c';
      roundRectPath(ctx, px - 7, barY - 20, 14, 40, 4); ctx.fill();
      ctx.fillStyle = '#f97316';
      roundRectPath(ctx, px - 14, barY - 16, 8, 32, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      roundRectPath(ctx, px - 7, barY - 20, 14, 40, 4); ctx.stroke();
    }

    // Прогресс фиксации
    if (!done && lockTimer > 0) {
      ctx.strokeStyle = 'rgba(52,211,153,0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, headY - 34, 12, -Math.PI / 2, Math.PI * 1.5); ctx.stroke();
      ctx.strokeStyle = '#34d399';
      ctx.beginPath(); ctx.arc(cx, headY - 34, 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lockTimer); ctx.stroke();
    }
    if (flash > 0) {
      ctx.globalAlpha = Math.min(1, flash / 0.4);
      drawText(ctx, `✔ Повтор ${reps}`, W / 2, 34, { size: 16, weight: 800, color: '#34d399', align: 'center' });
      ctx.globalAlpha = 1;
    }
    if (done) {
      drawText(ctx, '💪 Подход завершён!', W / 2, 34, { size: 16, weight: 800, color: '#34d399', align: 'center' });
    }
  }

  const loop = createLoop((dt) => { update(dt); render(); });
  return {
    destroy() {
      loop.stop();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    }
  };
}

// ============================================================ 3D-ПРИНТЕР
function startPrinter(container, opts) {
  const W = 520, H = 260;
  const { canvas, hud } = buildShell(container, {
    hint: 'Три этапа: выставь зазор сопла → прогрей сопло точно до 215°C → дождись печати детали.'
  });
  const ctx = setupCanvas(canvas, W, H);

  let stage = 'bed'; // bed | heat | print
  let zOffset = 82;   // 0..100, цель 44..56
  let temp = 22;      // °C
  let heating = false;
  let printProgress = 0;
  let done = false;
  let message = 'Выстави зазор сопла над столом: 0.10–0.15 мм.';
  let messageTone = 'info';

  function renderHud() {
    if (stage === 'bed') {
      hud.innerHTML = `
        <div class="sg-row">
          <label class="sg-slider-label">Зазор сопло–стол
            <input type="range" min="0" max="100" value="${Math.round(zOffset)}" id="sgPrOffset" class="sg-slider" />
          </label>
          <button type="button" class="sg-btn sg-btn--primary" id="sgPrCheck">Проверить зазор</button>
        </div>
        <div class="sg-msg sg-msg--${messageTone}">${message}</div>
      `;
      const inp = hud.querySelector('#sgPrOffset');
      inp.addEventListener('input', () => { zOffset = Number(inp.value); });
      hud.querySelector('#sgPrCheck').addEventListener('click', () => {
        if (zOffset >= 44 && zOffset <= 56) {
          stage = 'heat';
          temp = 22;
          message = 'Стол откалиброван (0.12 мм). Теперь прогрей сопло до 215°C: зажми «Нагрев» и отпусти в зелёной зоне.';
          messageTone = 'ok';
          renderHud();
        } else if (zOffset < 44) {
          message = 'Сопло слишком близко к столу — пластик будет вдавливаться. Подними его чуть выше.';
          messageTone = 'warn';
          renderHud();
        } else {
          message = 'Сопло слишком далеко — первый слой не прилипнет. Опусти его ближе.';
          messageTone = 'warn';
          renderHud();
        }
      });
    } else if (stage === 'heat') {
      hud.innerHTML = `
        <div class="sg-row">
          <div class="sg-stat"><span>Температура сопла</span><b id="sgPrTemp">${Math.round(temp)}°C</b></div>
          <div class="sg-stat"><span>Цель</span><b>215°C</b></div>
          <button type="button" class="sg-btn sg-btn--primary" id="sgPrHeat">🔥 Держать нагрев</button>
        </div>
        <div class="sg-msg sg-msg--${messageTone}">${message}</div>
      `;
      const btn = hud.querySelector('#sgPrHeat');
      const setHeat = (v) => { heating = v; btn.classList.toggle('sg-btn--active', v); };
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); setHeat(true); });
      window.addEventListener('pointerup', () => setHeat(false));
      btn.addEventListener('pointercancel', () => setHeat(false));
    } else if (stage === 'print') {
      hud.innerHTML = `
        <div class="sg-row">
          <div class="sg-stat"><span>Печать держателя датчика</span><b id="sgPrPct">0%</b></div>
          <div class="sg-stat"><span>Слой</span><b id="sgPrLayer">0 / 12</b></div>
        </div>
        <div class="sg-meter"><i id="sgPrBar" style="width:0%"></i></div>
        <div class="sg-msg sg-msg--ok">Сопло 215°C — печать идёт. Не выключай питание.</div>
      `;
    } else if (stage === 'done') {
      hud.innerHTML = `
        <div class="sg-row">
          <div class="sg-stat"><span>Результат</span><b>Деталь напечатана</b></div>
        </div>
        <div class="sg-msg sg-msg--ok">${message}</div>
      `;
    }
  }
  renderHud();

  let heatHoldTimer = 0;
  function update(dt) {
    if (stage === 'heat' && !done) {
      if (heating) temp = Math.min(260, temp + dt * 85);
      else temp = Math.max(22, temp - dt * 34);
      const elT = hud.querySelector('#sgPrTemp');
      if (elT) elT.textContent = `${Math.round(temp)}°C`;
      if (temp >= 208 && temp <= 222) {
        heatHoldTimer += dt;
        if (heatHoldTimer >= 0.45) {
          temp = 215;
          heating = false;
          stage = 'print';
          printProgress = 0;
          renderHud();
        }
      } else {
        heatHoldTimer = 0;
        if (temp > 230) {
          message = 'Перегрев! Отпусти нагрев, пластик начнёт гореть.';
          messageTone = 'warn';
        } else {
          message = 'Зажми «Нагрев» и отпусти, когда температура войдёт в зелёную зону 210–220°C.';
          messageTone = 'info';
        }
        const elMsg = hud.querySelector('.sg-msg');
        if (elMsg) {
          elMsg.textContent = message;
          elMsg.className = `sg-msg sg-msg--${messageTone}`;
        }
      }
    } else if (stage === 'print' && !done) {
      printProgress = Math.min(1, printProgress + dt / 4.5);
      const pct = Math.round(printProgress * 100);
      const layer = Math.min(12, Math.ceil(printProgress * 12));
      const elPct = hud.querySelector('#sgPrPct');
      const elLayer = hud.querySelector('#sgPrLayer');
      const elBar = hud.querySelector('#sgPrBar');
      if (elPct) elPct.textContent = `${pct}%`;
      if (elLayer) elLayer.textContent = `${layer} / 12`;
      if (elBar) elBar.style.width = `${pct}%`;
      if (printProgress >= 1) {
        done = true;
        stage = 'done';
        message = 'Держатель датчика напечатан: 12 слоёв, сопло 215°C, PLA. Саня забирает деталь со стола.';
        renderHud();
        opts.onComplete?.(message);
      }
    }
  }

  function render(t) {
    drawPanelBg(ctx, W, H);
    // Корпус принтера
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(92, 214); ctx.lineTo(92, 42); ctx.lineTo(428, 42); ctx.lineTo(428, 214);
    ctx.stroke();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(92, 50); ctx.lineTo(428, 50); ctx.stroke();

    // Стол
    ctx.fillStyle = '#1e293b';
    roundRectPath(ctx, 112, 190, 296, 16, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 1;
    for (let gx = 124; gx < 404; gx += 20) {
      ctx.beginPath(); ctx.moveTo(gx, 192); ctx.lineTo(gx, 204); ctx.stroke();
    }

    const bedScreenY = 190;

    if (stage === 'bed') {
      // Зазор сопло-стол: чем больше zOffset, тем дальше сопло
      const gapPx = 4 + (zOffset / 100) * 44;
      const nozzleY = bedScreenY - gapPx;
      // зона цели
      const zoneY = bedScreenY - (4 + 0.5 * 44);
      ctx.fillStyle = 'rgba(52,211,153,0.16)';
      roundRectPath(ctx, 320, zoneY - 7, 84, 14, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(52,211,153,0.65)';
      ctx.lineWidth = 1.2;
      roundRectPath(ctx, 320, zoneY - 7, 84, 14, 6); ctx.stroke();
      drawText(ctx, 'цель', 362, zoneY - 12, { size: 10, color: '#34d399', align: 'center' });

      // сопло
      drawNozzle(ctx, 260, nozzleY);
      const gapMm = (0.02 + (zOffset / 100) * 0.36).toFixed(2);
      drawText(ctx, `Зазор ≈ ${gapMm} мм`, 260, 232, { size: 13, weight: 800, color: zOffset >= 44 && zOffset <= 56 ? '#34d399' : '#fbbf24', align: 'center' });
    } else if (stage === 'heat' || stage === 'print' || stage === 'done') {
      // сопло в рабочей позиции
      const hot = Math.max(0, Math.min(1, (temp - 22) / 193));
      const nozzleY = 150;
      drawNozzle(ctx, 260, nozzleY, hot);
      if (stage === 'heat') {
        drawText(ctx, `${Math.round(temp)}°C`, 260, 86, { size: 22, weight: 800, color: hot > 0.85 ? '#fb923c' : '#93c5fd', align: 'center' });
        // шкала температуры
        const bx = 150, bw = 220, by = 222;
        ctx.fillStyle = 'rgba(148,163,184,0.16)';
        roundRectPath(ctx, bx, by, bw, 16, 8); ctx.fill();
        ctx.fillStyle = 'rgba(52,211,153,0.35)';
        const z0 = bx + bw * (208 / 260), z1 = bx + bw * (222 / 260);
        roundRectPath(ctx, z0, by, z1 - z0, 16, 6); ctx.fill();
        ctx.fillStyle = '#fb923c';
        const fw = Math.max(3, bw * (temp / 260));
        roundRectPath(ctx, bx, by, fw, 16, 8); ctx.fill();
        ctx.fillStyle = '#fff';
        roundRectPath(ctx, bx + bw * (temp / 260) - 2, by - 4, 4, 24, 2); ctx.fill();
      } else {
        // печать
        const layers = 12;
        const built = Math.ceil(printProgress * layers);
        for (let i = 0; i < built; i++) {
          const ly = 188 - i * 7;
          const shrink = i * 0.6;
          ctx.fillStyle = i === built - 1 ? '#60a5fa' : '#3b82f6';
          roundRectPath(ctx, 228 + shrink, ly - 6, 64 - shrink * 2, 6, 2); ctx.fill();
        }
        // головка с соплом над верхним слоем
        const nozzleX = 260 + Math.sin(t * 9) * 22;
        drawNozzle(ctx, nozzleX, 186 - built * 7 - 6, 1);
        drawText(ctx, `215°C • слой ${built}/12`, 260, 232, { size: 11, color: '#93c5fd', align: 'center' });
      }
    }
    if (stage === 'done') {
      const built = 12;
      for (let i = 0; i < built; i++) {
        const ly = 188 - i * 7;
        const shrink = i * 0.6;
        ctx.fillStyle = '#3b82f6';
        roundRectPath(ctx, 228 + shrink, ly - 6, 64 - shrink * 2, 6, 2); ctx.fill();
      }
      drawText(ctx, '✔ Деталь готова', 260, 86, { size: 18, weight: 800, color: '#34d399', align: 'center' });
    }
  }

  function drawNozzle(c, x, y, hot = 0) {
    c.save();
    // нагревательный блок
    const grd = c.createLinearGradient(x - 16, 0, x + 16, 0);
    grd.addColorStop(0, hot > 0.4 ? '#fb923c' : '#64748b');
    grd.addColorStop(1, hot > 0.4 ? '#ea580c' : '#334155');
    c.fillStyle = grd;
    roundRectPath(c, x - 16, y - 26, 32, 18, 4); c.fill();
    // жерло
    c.fillStyle = '#f59e0b';
    c.beginPath();
    c.moveTo(x - 7, y - 8); c.lineTo(x + 7, y - 8); c.lineTo(x + 2, y + 6); c.lineTo(x - 2, y + 6);
    c.closePath(); c.fill();
    if (hot > 0.3) {
      c.fillStyle = `rgba(251,146,60,${0.25 * hot})`;
      c.beginPath(); c.arc(x, y - 4, 20, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  const loop = createLoop((dt, t) => { update(dt); render(t); });
  return {
    destroy() {
      loop.stop();
    }
  };
}

// ============================================================ ПАЙКА
function startSolder(container, opts) {
  const W = 520, H = 260;
  const { canvas, hud } = buildShell(container, {
    hint: 'Наведи паяльник (мышкой или пальцем) на контакт и подержи, пока припой не расплавится. Оптимальная температура жала — 330–360°C.'
  });
  const ctx = setupCanvas(canvas, W, H);

  hud.innerHTML = `
    <div class="sg-row">
      <div class="sg-stat"><span>Спаяно контактов</span><b id="sgSoCount">0 / 5</b></div>
      <label class="sg-slider-label">Температура жала
        <input type="range" min="220" max="400" value="335" id="sgSoTemp" class="sg-slider" />
      </label>
      <div class="sg-stat"><span id="sgSoTempVal">335°C</span></div>
    </div>
    <div class="sg-msg sg-msg--info" id="sgSoMsg">Наведи жало на контакт и подержи.</div>
  `;
  const elCount = hud.querySelector('#sgSoCount');
  const elTemp = hud.querySelector('#sgSoTemp');
  const elTempVal = hud.querySelector('#sgSoTempVal');
  const elMsg = hud.querySelector('#sgSoMsg');

  const pads = [
    { x: 150, y: 130, heat: 0, soldered: false },
    { x: 205, y: 168, heat: 0, soldered: false },
    { x: 262, y: 122, heat: 0, soldered: false },
    { x: 318, y: 162, heat: 0, soldered: false },
    { x: 368, y: 132, heat: 0, soldered: false }
  ];
  const traces = [[0, 2], [2, 4], [0, 1], [1, 3], [3, 4]];
  let temp = 335;
  let pointer = { x: 452, y: 220, inside: false };
  let done = false;
  let allDoneT = -10;
  let time = 0;

  elTemp.addEventListener('input', () => {
    temp = Number(elTemp.value);
    elTempVal.textContent = `${temp}°C`;
  });

  canvas.addEventListener('pointermove', (e) => {
    pointer = { ...pointerPos(canvas, e, W, H), inside: true };
  });
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pointer = { ...pointerPos(canvas, e, W, H), inside: true };
  });
  canvas.addEventListener('pointerleave', () => { pointer.inside = false; });

  function update(dt, t) {
    time = t;
    const rate = temp > 380 ? 0.55 : temp >= 320 ? 1.5 : temp >= 285 ? 0.75 : 0;
    for (const p of pads) {
      if (p.soldered) continue;
      const near = Math.hypot(pointer.x - p.x, pointer.y - p.y) <= 17;
      if (near && pointer.inside) {
        if (rate <= 0) {
          setMsg('Слишком холодное жало — припой не плавится. Подними температуру выше 285°C.', 'warn');
        } else if (temp > 380) {
          setMsg('Перегрев: жало окисляется, пайка идёт медленно. Сбавь до 330–360°C.', 'warn');
          p.heat += dt * rate;
        } else {
          setMsg('Грею контакт…', 'info');
          p.heat += dt * rate;
        }
        if (p.heat >= 1) {
          p.heat = 1;
          p.soldered = true;
          const cnt = pads.filter((q) => q.soldered).length;
          elCount.textContent = `${cnt} / 5`;
          setMsg(`Контакт ${cnt} запаян. ${cnt < 5 ? 'Переходи к следующему.' : 'Прозвонка цепи…'}`, 'ok');
          if (cnt === 5 && !done) {
            done = true;
            allDoneT = t;
            const verdict = temp >= 330 && temp <= 360
              ? 'Цепь замкнута: 0.12 Ом — идеальная пайка!'
              : 'Цепь замкнута: 0.14 Ом — пайка зачтена.';
            setMsg(verdict + ' Саня кивает.', 'ok');
            opts.onComplete?.(`Пайка завершена: 5 из 5 контактов. ${verdict}`);
          }
        }
      } else if (p.heat > 0) {
        p.heat = Math.max(0, p.heat - dt * 0.9);
      }
    }
  }

  let msgHold = 0;
  function setMsg(text, tone) {
    elMsg.textContent = text;
    elMsg.className = `sg-msg sg-msg--${tone}`;
  }

  function render() {
    drawPanelBg(ctx, W, H);
    // Плата
    ctx.fillStyle = '#14532d';
    roundRectPath(ctx, 104, 86, 312, 124, 10); ctx.fill();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2;
    roundRectPath(ctx, 104, 86, 312, 124, 10); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    roundRectPath(ctx, 112, 94, 296, 108, 7); ctx.fill();

    // Дорожки
    const allDone = pads.every((p) => p.soldered);
    for (const [a, b] of traces) {
      const pa = pads[a], pb = pads[b];
      ctx.strokeStyle = allDone ? 'rgba(74,222,128,0.95)' : 'rgba(134,239,172,0.35)';
      ctx.lineWidth = allDone ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    // Контакты
    for (const p of pads) {
      ctx.fillStyle = '#d4a253';
      ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2); ctx.fill();
      if (p.soldered) {
        // серебристая капля припоя
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(p.x - 3, p.y - 3, 4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2); ctx.stroke();
      } else if (p.heat > 0) {
        ctx.strokeStyle = 'rgba(251,191,36,0.95)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.heat);
        ctx.stroke();
      }
    }

    // Паяльник
    const hotFrac = Math.max(0, Math.min(1, (temp - 220) / 180));
    const tip = pointer.inside ? pointer : { x: 452, y: 220 };
    const dx = tip.x - 410, dy = tip.y - 236;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const handleStart = { x: tip.x - ux * 92, y: Math.min(252, tip.y - uy * 92) };
    // ручка
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(handleStart.x, handleStart.y); ctx.lineTo(tip.x - ux * 22, Math.min(252, tip.y - uy * 22)); ctx.stroke();
    // металлический стержень
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(tip.x - ux * 22, Math.min(252, tip.y - uy * 22)); ctx.lineTo(tip.x, tip.y); ctx.stroke();
    // жало
    ctx.fillStyle = hotFrac > 0.5 ? '#fb923c' : '#fbbf24';
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 4.5, 0, Math.PI * 2); ctx.fill();
    if (hotFrac > 0.5) {
      ctx.fillStyle = `rgba(251,146,60,${0.18 + 0.12 * Math.sin(time * 8)})`;
      ctx.beginPath(); ctx.arc(tip.x, tip.y, 12, 0, Math.PI * 2); ctx.fill();
    }
    // дымок над активным контактом
    const active = pads.find((p) => !p.soldered && p.heat > 0.15);
    if (active) {
      for (let i = 0; i < 3; i++) {
        const ph = (time * 0.9 + i * 0.33) % 1;
        ctx.fillStyle = `rgba(226,232,240,${0.35 * (1 - ph)})`;
        ctx.beginPath();
        ctx.arc(active.x + Math.sin(ph * 6 + i) * 4, active.y - 14 - ph * 26, 3 + ph * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawText(ctx, 'PA-1 • Плата датчика', 116, 78, { size: 10, color: '#64748b', weight: 700 });
    if (allDone) {
      const pulse = 0.65 + 0.35 * Math.sin(time * 5);
      ctx.globalAlpha = pulse;
      drawText(ctx, '✔ Цепь исправна: 0.12 Ом', 260, 52, { size: 15, weight: 800, color: '#34d399', align: 'center' });
      ctx.globalAlpha = 1;
    }
  }

  const loop = createLoop((dt, t) => { update(dt, t); render(); });
  return { destroy() { loop.stop(); } };
}

// ============================================================ МИКРОСКОП
function startMicroscope(container, opts) {
  const W = 520, H = 260;
  const { canvas, hud } = buildShell(container, {
    hint: 'Крути ручку фокуса (ползунок), пока текстура шлифа не станет чёткой. Затем определи преобладающий минерал.'
  });
  const ctx = setupCanvas(canvas, W, H);

  const MINERALS = [
    { id: 'pyrite', name: 'Пирит', desc: 'Латунно-жёлтые кубические кристаллы с металлическим блеском', base: '#1f2937', grain: '#d4a017', shape: 'cube' },
    { id: 'quartz', name: 'Кварц', desc: 'Светлые серо-белые зёрна без спайности, с трещинками', base: '#475569', grain: '#e2e8f0', shape: 'grain' },
    { id: 'feldspar', name: 'Полевой шпат', desc: 'Розовато-кремовые таблитчатые зёрна со штриховкой', base: '#7c2d12', grain: '#fbcfe8', shape: 'tablet' }
  ];
  const answer = MINERALS[Math.floor(Math.random() * MINERALS.length)];
  const targetFocus = 0.45 + Math.random() * 0.4;

  // Генерируем фиксированную текстуру шлифа
  const grains = [];
  let seed = 7 + Math.floor(Math.random() * 1000);
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 46; i++) {
    const ang = rnd() * Math.PI;
    const size = answer.shape === 'cube' ? 10 + rnd() * 16 : 10 + rnd() * 22;
    grains.push({
      x: 200 + rnd() * 120,
      y: 100 + rnd() * 70,
      size,
      ang,
      rot: rnd() * Math.PI,
      shade: rnd()
    });
  }

  let focus = 0.05;
  let done = false;
  let blurred = false;
  let chosenWrong = false;

  function renderHud() {
    if (!blurred) {
      hud.innerHTML = `
        <div class="sg-row">
          <label class="sg-slider-label">Ручка фокуса
            <input type="range" min="0" max="100" value="${Math.round(focus * 100)}" id="sgMicFocus" class="sg-slider" />
          </label>
          <div class="sg-stat"><span>Резкость</span><b id="sgMicSharp">0%</b></div>
        </div>
        <div class="sg-msg sg-msg--info">Настрой фокус, чтобы рассмотреть зёрна минералов на шлифе.</div>
      `;
      const inp = hud.querySelector('#sgMicFocus');
      inp.addEventListener('input', () => { focus = Number(inp.value) / 100; });
    } else if (!done) {
      hud.innerHTML = `
        <div class="sg-row">
          <div class="sg-stat"><span>Минерал под микроскопом</span><b>Определи по текстуре</b></div>
        </div>
        <div class="sg-choices">
          ${MINERALS.map((m) => `<button type="button" class="sg-btn" data-mineral="${m.id}">${m.name}</button>`).join('')}
        </div>
        <div class="sg-msg sg-msg--info" id="sgMicMsg">${chosenWrong ? 'Не похоже. Посмотри на цвет и форму зёрен внимательнее.' : 'Текстура в фокусе — выбери минерал.'}</div>
      `;
      hud.querySelectorAll('[data-mineral]').forEach((b) => {
        b.onclick = () => {
          if (b.dataset.mineral === answer.id) {
            done = true;
            renderHud();
            opts.onComplete?.(`Верно: ${answer.name}. ${answer.desc}. Юлия записывает результат в журнал.`);
          } else {
            chosenWrong = true;
            renderHud();
          }
        };
      });
    } else {
      hud.innerHTML = `
        <div class="sg-row">
          <div class="sg-stat"><span>Определено</span><b>${answer.name}</b></div>
        </div>
        <div class="sg-msg sg-msg--ok">✔ ${answer.name}: ${answer.desc}.</div>
      `;
    }
  }
  renderHud();

  function update(dt) {
    const sharp = Math.max(0, 1 - Math.abs(focus - targetFocus) / 0.16);
    const elSharp = hud.querySelector('#sgMicSharp');
    if (elSharp) elSharp.textContent = `${Math.round(sharp * 100)}%`;
    if (!blurred && sharp >= 0.94) {
      blurred = true;
      focus = targetFocus;
      renderHud();
    }
  }

  function drawTexture(c) {
    c.fillStyle = answer.base;
    c.fillRect(180, 60, 160, 120);
    for (const g of grains) {
      c.save();
      c.translate(g.x, g.y);
      c.rotate(g.rot);
      c.fillStyle = answer.grain;
      c.strokeStyle = 'rgba(15,23,42,0.55)';
      c.lineWidth = 1.2;
      if (answer.shape === 'cube') {
        c.fillRect(-g.size / 2, -g.size / 2, g.size, g.size);
        c.strokeRect(-g.size / 2, -g.size / 2, g.size, g.size);
        c.fillStyle = 'rgba(255,255,255,0.25)';
        c.fillRect(-g.size / 2, -g.size / 2, g.size, g.size * 0.28);
      } else if (answer.shape === 'tablet') {
        c.beginPath();
        c.moveTo(-g.size * 0.7, -g.size * 0.35);
        c.lineTo(g.size * 0.7, -g.size * 0.4);
        c.lineTo(g.size * 0.6, g.size * 0.4);
        c.lineTo(-g.size * 0.6, g.size * 0.35);
        c.closePath();
        c.fill(); c.stroke();
        c.strokeStyle = 'rgba(120,53,15,0.5)';
        for (let k = -1; k <= 1; k++) {
          c.beginPath();
          c.moveTo(-g.size * 0.5, k * g.size * 0.16);
          c.lineTo(g.size * 0.5, k * g.size * 0.16);
          c.stroke();
        }
      } else {
        c.beginPath();
        c.moveTo(-g.size * 0.6, -g.size * 0.4);
        c.lineTo(g.size * 0.65, -g.size * 0.2);
        c.lineTo(g.size * 0.45, g.size * 0.55);
        c.lineTo(-g.size * 0.5, g.size * 0.4);
        c.closePath();
        c.fill(); c.stroke();
      }
      c.restore();
    }
  }

  function render(t) {
    drawPanelBg(ctx, W, H);

    // Корпус микроскопа слева
    ctx.fillStyle = '#334155';
    roundRectPath(ctx, 40, 198, 110, 18, 6); ctx.fill();
    ctx.fillStyle = '#475569';
    roundRectPath(ctx, 70, 80, 26, 122, 8); ctx.fill();
    ctx.fillStyle = '#64748b';
    roundRectPath(ctx, 76, 62, 92, 26, 8); ctx.fill();
    // окуляр-линза
    const cx = 260, cy = 120, r = 86;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    const blurPx = Math.min(12, Math.abs(focus - targetFocus) * 46);
    if (blurPx > 0.3) ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
    drawTexture(ctx);
    ctx.filter = 'none';
    // мягкая подсветка-виньетка
    const vg = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(2,6,23,0.75)');
    ctx.fillStyle = vg;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
    // обод линзы
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, r - 5, 0, Math.PI * 2); ctx.stroke();

    // Ручка фокуса справа
    const kx = 440, ky = 130;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(kx, ky, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(kx, ky, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    const knobAng = -Math.PI / 2 + (focus - 0.5) * Math.PI * 1.6;
    ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(kx + Math.cos(knobAng) * 22, ky + Math.sin(knobAng) * 22); ctx.stroke();
    drawText(ctx, 'ФОКУС', kx, 176, { size: 10, color: '#64748b', align: 'center', weight: 700 });
    drawText(ctx, '×200', 90, 52, { size: 12, color: '#38bdf8', weight: 800 });
    if (blurred && !done) {
      const pulse = 0.7 + 0.3 * Math.sin(t * 5);
      ctx.globalAlpha = pulse;
      drawText(ctx, 'Текстура в фокусе', 260, 226, { size: 12, color: '#34d399', align: 'center' });
      ctx.globalAlpha = 1;
    }
  }

  const loop = createLoop((dt, t) => { update(dt); render(t); });
  return { destroy() { loop.stop(); } };
}

// ============================================================ ГВОЗДЬ РУКАМИ
function startNailsHandsOld(container, opts) {
  const W = 520, H = 260;
  const { canvas, hud } = buildShell(container, {
    hint: 'Зажми кнопку (или держи поле / ПРОБЕЛ), чтобы сгибать гвоздь руками. Доведи изгиб до 80°, отпусти — гвоздь пружинит обратно. Каждый перегиб утомляет металл: на 100% он сломается.'
  });
  const ctx = setupCanvas(canvas, W, H);

  hud.innerHTML = `
    <div class="sg-row">
      <div class="sg-stat"><span>Усталость металла</span><b id="sgNailsFat2">0%</b></div>
      <div class="sg-stat"><span>Перегибы</span><b id="sgNailsFlex">0</b></div>
      <div class="sg-stat"><span>Изгиб</span><b id="sgNailsAngle">0°</b></div>
      <button type="button" class="sg-btn sg-btn--primary" id="sgNailsBendBtn">✋ Сгибать руками</button>
    </div>
    <div class="sg-meter"><i id="sgNailsBar2" style="width:0%"></i></div>
    <div class="sg-msg sg-msg--info" id="sgNailsMsg">Согни гвоздь до упора, отпусти — и снова. Следи за трещинами!</div>
  `;
  const elFat = hud.querySelector('#sgNailsFat2');
  const elFlex = hud.querySelector('#sgNailsFlex');
  const elAngle = hud.querySelector('#sgNailsAngle');
  const elBar = hud.querySelector('#sgNailsBar2');
  const elMsg = hud.querySelector('#sgNailsMsg');
  const btn = hud.querySelector('#sgNailsBendBtn');

  let bend = 0;
  let fatigue = 0;
  let flexes = 0;
  let holding = false;
  let peakDone = false;
  let broken = false;
  let brokenAt = -10;
  let done = false;
  let time = 0;

  const setHold = (v) => {
    if (broken) v = false;
    holding = v;
    btn.classList.toggle('sg-btn--active', v);
  };
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); setHold(true); });
  window.addEventListener('pointerup', () => setHold(false));
  btn.addEventListener('pointercancel', () => setHold(false));
  canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); setHold(true); });
  canvas.addEventListener('pointerup', () => setHold(false));
  canvas.addEventListener('pointercancel', () => setHold(false));
  const onKeyDown = (e) => { if (e.code === 'Space') { e.preventDefault(); setHold(true); } };
  const onKeyUp = (e) => { if (e.code === 'Space') setHold(false); };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function update(dt, t) {
    time = t;
    if (!broken) {
      if (holding) bend = Math.min(84, bend + dt * 92);
      else bend = Math.max(0, bend - dt * 78);

      if (bend >= 80 && !peakDone) {
        peakDone = true;
        flexes += 1;
        fatigue = Math.min(100, fatigue + 17);
        elFlex.textContent = String(flexes);
        if (fatigue >= 100) {
          broken = true;
          brokenAt = t;
          holding = false;
          btn.classList.remove('sg-btn--active');
          if (!done) {
            done = true;
            elMsg.className = 'sg-msg sg-msg--ok';
            elMsg.textContent = `💥 Гвоздь сломан руками за ${flexes} перегибов! Евгенич: «Вот это хват!»`;
            opts.onComplete?.(`Гвоздь сломан руками за ${flexes} перегибов! Александр (Евгенич) жмёт руку.`);
          }
        } else {
          elMsg.className = 'sg-msg sg-msg--info';
          elMsg.textContent = flexes >= 4
            ? `Перегиб ${flexes}: слышен хруст — ещё немного!`
            : `Перегиб ${flexes}: металл устаёт. Отпусти, чтобы он распрямился, и гни снова.`;
        }
      }
      if (bend <= 6) peakDone = false;
    }
    elFat.textContent = `${Math.round(fatigue)}%`;
    elAngle.textContent = `${Math.round(bend)}°`;
    elBar.style.width = `${fatigue}%`;
  }

  function render() {
    drawPanelBg(ctx, W, H);

    // Тиски
    const clampG = ctx.createLinearGradient(0, 92, 0, 168);
    clampG.addColorStop(0, '#64748b'); clampG.addColorStop(1, '#1e293b');
    ctx.fillStyle = clampG;
    roundRectPath(ctx, 34, 92, 82, 76, 8); ctx.fill();
    ctx.fillStyle = '#0f172a';
    roundRectPath(ctx, 108, 108, 18, 44, 4); ctx.fill();
    ctx.fillStyle = '#94a3b8';
    roundRectPath(ctx, 42, 104, 10, 52, 3); ctx.fill();
    drawText(ctx, 'ТИСКИ', 72, 188, { size: 10, color: '#64748b', weight: 700, align: 'center' });

    const baseX = 126, baseY = 130, total = 240;
    const seg1 = total * 0.45, seg2 = total * 0.55;
    const rad = (bend * Math.PI) / 180;
    const ex = baseX + seg1, ey = baseY;
    const tx = ex + Math.cos(rad) * seg2;
    const ty = ey + Math.sin(rad) * seg2;

    ctx.save();
    ctx.lineCap = 'round';
    if (!broken) {
      // шляпка
      ctx.fillStyle = '#cbd5e1';
      roundRectPath(ctx, baseX - 12, baseY - 9, 12, 18, 3); ctx.fill();
      // гвоздь
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(ex, ey); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(baseX, baseY - 1.7); ctx.lineTo(ex, ey - 1.7); ctx.lineTo(tx, ty - 1.7); ctx.stroke();
      // трещины у места изгиба
      const cracks = Math.floor(fatigue / 17);
      for (let i = 0; i < cracks; i++) {
        const ox = ex - 14 + i * 5;
        ctx.strokeStyle = 'rgba(15,23,42,0.8)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ox, ey - 5); ctx.lineTo(ox + 3, ey - 1); ctx.lineTo(ox - 1, ey + 3); ctx.lineTo(ox + 2, ey + 6);
        ctx.stroke();
      }
      // точки напряжения при активном сгибе
      if (holding && bend > 20) {
        ctx.strokeStyle = `rgba(251,191,36,${0.35 + 0.25 * Math.sin(time * 18)})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const a = -0.7 + i * 0.7;
          ctx.beginPath();
          ctx.arc(ex, ey, 18 + i * 4, a - 0.35, a + 0.35);
          ctx.stroke();
        }
      }
      // Руки, сжимающие свободный конец гвоздя
      const ux = Math.cos(rad), uy = Math.sin(rad);
      const gx = ex + ux * seg2 * 0.86;
      const gy = ey + uy * seg2 * 0.86;
      const shake = holding ? Math.sin(time * 38) * 0.7 : 0;
      const drawHand = (off, rot) => {
        ctx.save();
        ctx.translate(gx + off + shake, gy + off * 0.4 + shake * 0.5);
        ctx.rotate(rad + rot);
        // рукав
        ctx.fillStyle = '#2563eb';
        roundRectPath(ctx, 10, -11, 34, 22, 8); ctx.fill();
        ctx.fillStyle = '#1d4ed8';
        roundRectPath(ctx, 8, -11, 7, 22, 3); ctx.fill();
        // ладонь с пальцами, обхватывающими гвоздь
        ctx.fillStyle = '#f1c29b';
        ctx.beginPath(); ctx.ellipse(0, 0, 12, 11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d9a377'; ctx.lineWidth = 1.2;
        for (let f = -1; f <= 1; f++) {
          ctx.beginPath(); ctx.arc(-2, f * 5.5, 3.6, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      };
      drawHand(-9, -0.12);
      drawHand(9, 0.12);
    } else {
      // шляпка и первый обломок
      ctx.fillStyle = '#cbd5e1';
      roundBox(ctx, baseX - 12, baseY - 9, 12, 18, 3);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(ex, ey); ctx.stroke();
      // отлетевший обломок
      const dtB = Math.min(1, (time - brokenAt) * 1.4);
      const fx = ex + 40 + dtB * 36, fy = ey - 10 + dtB * dtB * 90;
      ctx.strokeStyle = '#94a3b8';
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 60, fy + 26); ctx.stroke();
      // искры в момент излома
      if (time - brokenAt < 0.9) {
        for (let i = 0; i < 9; i++) {
          const a = -Math.PI * 0.7 + (i / 9) * Math.PI * 1.2;
          const r = 12 + ((time - brokenAt) * 130 + i * 11) % 40;
          ctx.fillStyle = `rgba(251,191,36,${Math.max(0, 1 - r / 52)})`;
          ctx.beginPath(); ctx.arc(ex + Math.cos(a) * r, ey + Math.sin(a) * r, 2, 0, Math.PI * 2); ctx.fill();
        }
      }
      drawText(ctx, '💥 СЛОМАН', W / 2, 34, { size: 16, weight: 800, color: '#34d399', align: 'center' });
    }
    ctx.restore();

    // Подсказка-стрелка направления усилия
    if (!broken) {
      const pull = holding ? 'тяни ↓' : 'удерживай и гни';
      drawText(ctx, pull, 430, 96, { size: 11, color: holding ? '#fbbf24' : '#64748b', align: 'center' });
    }
  }

  function roundBox(c, x, y, w, h, r) {
    roundRectPath(c, x, y, w, h, r);
    c.fill();
  }

  const loop = createLoop((dt, t) => { update(dt, t); render(); });
  return {
    destroy() {
      loop.stop();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    }
  };
}

// ============================================================ ГВОЗДЬ РУКАМИ (вверх/вниз, зона, нагрев и дым)
function startNailsHandsOld2(container, opts) {
  const W = 520, H = 260;
  const { canvas, hud } = buildShell(container, {
    hint: 'Зажми кнопку (или держи поле / ПРОБЕЛ) — две руки гнут гвоздь вверх. Отпусти в зелёной зоне 66–84°, гвоздь пружинит обратно и переворачивается для сгиба вниз. Точный перегиб в зоне экономит итерации; излом греется и дымит.'
  });
  const ctx = setupCanvas(canvas, W, H);

  hud.innerHTML = `
    <div class="sg-row">
      <div class="sg-stat"><span>Осталось итераций</span><b id="sgNailsLeft">6</b></div>
      <div class="sg-stat"><span>Усталость металла</span><b id="sgNailsFat3">0%</b></div>
      <div class="sg-stat"><span>Точных перегибов</span><b id="sgNailsExact">0</b></div>
      <button type="button" class="sg-btn sg-btn--primary" id="sgNailsBendBtn">✋ Согнуть вверх</button>
    </div>
    <div class="sg-meter"><i id="sgNailsBar3" style="width:0%"></i></div>
    <div class="sg-msg sg-msg--info" id="sgNailsMsg2">Зажми и согни гвоздь вверх до зелёной зоны, затем отпусти.</div>
  `;
  const elLeft = hud.querySelector('#sgNailsLeft');
  const elFat = hud.querySelector('#sgNailsFat3');
  const elExact = hud.querySelector('#sgNailsExact');
  const elBar = hud.querySelector('#sgNailsBar3');
  const elMsg = hud.querySelector('#sgNailsMsg2');
  const btn = hud.querySelector('#sgNailsBendBtn');

  const ZONE_MIN = 66, ZONE_MAX = 84, MAX_BEND = 88;
  const GAIN_PRECISE = 34, GAIN_ROUGH = 20;
  let bend = 0;
  let peak = 0;
  let dir = 1; // +1 — вверх, -1 — вниз (после переворота)
  let fatigue = 0;
  let exact = 0;
  let holding = false;
  let flipTimer = 0;
  let broken = false;
  let brokenAt = -10;
  let done = false;
  let time = 0;
  let smokeAcc = 0;
  const smoke = [];

  const iterationsLeft = () => Math.max(0, Math.ceil((100 - fatigue) / GAIN_ROUGH));
  const dirLabel = () => (dir > 0 ? 'вверх' : 'вниз');
  const syncBtn = () => {
    btn.textContent = broken ? 'Гвоздь сломан' : (dir > 0 ? '✋ Согнуть вверх' : '✋ Согнуть вниз');
  };
  const setMsg = (text, tone) => {
    elMsg.textContent = text;
    elMsg.className = `sg-msg sg-msg--${tone}`;
  };

  const setHold = (v) => {
    if (broken || flipTimer > 0) v = false;
    holding = v;
    btn.classList.toggle('sg-btn--active', v);
  };
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); setHold(true); });
  window.addEventListener('pointerup', () => setHold(false));
  btn.addEventListener('pointercancel', () => setHold(false));
  canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); setHold(true); });
  canvas.addEventListener('pointerup', () => setHold(false));
  canvas.addEventListener('pointercancel', () => setHold(false));
  const onKeyDown = (e) => { if (e.code === 'Space') { e.preventDefault(); setHold(true); } };
  const onKeyUp = (e) => { if (e.code === 'Space') setHold(false); };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function finishIteration(p) {
    if (p < ZONE_MIN) {
      setMsg(`Рано отпустил (${Math.round(p)}°) — гвоздь почти не устал. Гни до зелёной зоны 66–84°.`, 'warn');
      return;
    }
    const precise = p <= ZONE_MAX;
    const gain = precise ? GAIN_PRECISE : GAIN_ROUGH;
    if (precise) exact += 1;
    fatigue = Math.min(100, fatigue + gain);
    elExact.textContent = String(exact);
    if (fatigue >= 100) {
      broken = true;
      brokenAt = time;
      holding = false;
      btn.classList.remove('sg-btn--active');
      if (!done) {
        done = true;
        setMsg(`💥 Излом раскалён и дымит — гвоздь сломан! Точных перегибов: ${exact}. Евгенич: «Вот это хват!»`, 'ok');
        opts.onComplete?.(`Гвоздь сломан руками за ${iterationsLeftState()} итераций (точных перегибов: ${exact})! Александр (Евгенич) жмёт руку.`);
      }
    } else if (precise) {
      setMsg(`Точный перегиб ${dirLabel()} (${Math.round(p)}°)! Усталость +${gain}% — итераций стало меньше.`, 'ok');
      dir = -dir;
      flipTimer = 0.5;
    } else {
      setMsg(`Перегиб ${dirLabel()} за зоной (${Math.round(p)}°) — треск металла, усталость +${gain}%.`, 'warn');
      dir = -dir;
      flipTimer = 0.5;
    }
    syncBtn();
  }
  // Число итераций, которое уже потребовалось (для итогового сообщения)
  let spentIters = 0;
  const iterationsLeftState = () => String(spentIters);

  function update(dt, t) {
    time = t;
    if (flipTimer > 0) flipTimer = Math.max(0, flipTimer - dt);

    if (!broken) {
      if (holding) {
        bend = Math.min(MAX_BEND, bend + dt * 102);
        if (bend > peak) peak = bend;
      } else if (bend > 0) {
        bend = Math.max(0, bend - dt * 120);
        if (bend <= 0) {
          const p = peak;
          peak = 0;
          if (p > 0) {
            if (p >= ZONE_MIN) spentIters += 1;
            finishIteration(p);
          }
        }
      }
    }

    // Дым из нагретого места излома
    const heat = broken ? 1 : fatigue / 100;
    if (heat >= 0.42) {
      smokeAcc += dt * (broken ? 26 : 3 + heat * 12);
      while (smokeAcc >= 1) {
        smokeAcc -= 1;
        const ex0 = 126 + 240 * 0.45 * 0; // координаты места излома у тисков
        smoke.push({
          x: 234 + (Math.random() - 0.5) * 10,
          y: 130 + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 14,
          vy: -(18 + Math.random() * 22),
          r: 2 + Math.random() * 3,
          life: 1,
          maxLife: 1.1 + Math.random() * 0.6
        });
      }
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const s = smoke[i];
      s.x += s.vx * dt + Math.sin((t + i) * 3) * 6 * dt;
      s.y += s.vy * dt;
      s.r += dt * 4;
      s.life -= dt / s.maxLife;
      if (s.life <= 0) smoke.splice(i, 1);
    }
    if (smoke.length > 60) smoke.splice(0, smoke.length - 60);

    elFat.textContent = `${Math.round(fatigue)}%`;
    elLeft.textContent = String(iterationsLeft());
    elBar.style.width = `${fatigue}%`;
  }

  function render() {
    drawPanelBg(ctx, W, H);

    // Тиски
    const clampG = ctx.createLinearGradient(0, 92, 0, 168);
    clampG.addColorStop(0, '#64748b'); clampG.addColorStop(1, '#1e293b');
    ctx.fillStyle = clampG;
    roundRectPath(ctx, 34, 92, 82, 76, 8); ctx.fill();
    ctx.fillStyle = '#0f172a';
    roundRectPath(ctx, 108, 108, 18, 44, 4); ctx.fill();
    ctx.fillStyle = '#94a3b8';
    roundRectPath(ctx, 42, 104, 10, 52, 3); ctx.fill();
    drawText(ctx, 'ТИСКИ', 72, 188, { size: 10, color: '#64748b', weight: 700, align: 'center' });

    const baseX = 126, baseY = 130, total = 235;
    const seg1 = total * 0.45, seg2 = total * 0.55;
    const ex = baseX + seg1, ey = baseY;
    const flipScale = flipTimer > 0 ? Math.abs(Math.cos(((0.5 - flipTimer) / 0.5) * Math.PI)) : 1;

    ctx.save();
    ctx.lineCap = 'round';

    if (!broken) {
      const rad = (dir * bend * Math.PI) / 180;

      // Зелёная зона сгиба (дуга/сектор от точки излома)
      ctx.save();
      ctx.translate(ex, ey);
      ctx.scale(1, Math.max(0.16, flipScale));
      const zoneStart = dir > 0 ? -ZONE_MAX * Math.PI / 180 : ZONE_MIN * Math.PI / 180;
      const zoneEnd = dir > 0 ? -ZONE_MIN * Math.PI / 180 : ZONE_MAX * Math.PI / 180;
      // Зелёная кольцевая зона
      ctx.strokeStyle = holding || peak > 0 ? 'rgba(52,211,153,0.36)' : 'rgba(52,211,153,0.18)';
      ctx.lineWidth = 16;
      ctx.beginPath(); ctx.arc(0, 0, seg2 + 22, zoneStart, zoneEnd); ctx.stroke();
      ctx.strokeStyle = 'rgba(52,211,153,0.85)';
      ctx.setLineDash([5, 4]); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, seg2 + 14, zoneStart, zoneEnd); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, seg2 + 30, zoneStart, zoneEnd); ctx.stroke();
      ctx.setLineDash([]);
      // подпись зоны
      const midAng = (zoneStart + zoneEnd) / 2;
      const lx = Math.cos(midAng) * (seg2 + 40);
      const ly = Math.sin(midAng) * (seg2 + 40);
      ctx.font = '700 10px "Inter","Segoe UI",system-ui,sans-serif';
      ctx.fillStyle = 'rgba(52,211,153,0.95)';
      ctx.textAlign = 'center';
      ctx.fillText('зона 66–84°', lx, ly);
      ctx.restore();

      // Текущий угол сгиба — луч-указатель
      ctx.save();
      ctx.translate(ex, ey);
      ctx.scale(1, Math.max(0.16, flipScale));
      const tipX = Math.cos(rad) * (seg2 + 26);
      const tipY = Math.sin(rad) * (seg2 + 26);
      const inZone = bend >= ZONE_MIN && bend <= ZONE_MAX;
      ctx.strokeStyle = inZone ? '#34d399' : 'rgba(251,191,36,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tipX, tipY); ctx.stroke();
      ctx.fillStyle = inZone ? '#34d399' : '#fbbf24';
      ctx.beginPath(); ctx.arc(tipX, tipY, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Гвоздь (с вертикальным «переворотом»)
      ctx.save();
      ctx.scale(1, 1);
      ctx.translate(0, baseY);
      ctx.scale(1, Math.max(0.16, flipScale));
      ctx.translate(0, -baseY);
      // шляпка
      ctx.fillStyle = '#cbd5e1';
      roundRectPath(ctx, baseX - 12, baseY - 9, 12, 18, 3); ctx.fill();
      const tx = ex + Math.cos(rad) * seg2;
      const ty = ey + Math.sin(rad) * seg2;
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(ex, ey); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(baseX, baseY - 1.7); ctx.lineTo(ex, ey - 1.7); ctx.lineTo(tx, ty - 1.7); ctx.stroke();
      ctx.restore();

      // Нагрев излома: свечение усиливается с усталостью
      const heat = fatigue / 100;
      if (heat > 0.3) {
        const R = 16 + heat * 26 + Math.sin(time * 8) * 1.5;
        const gg = ctx.createRadialGradient(ex, ey, 2, ex, ey, R);
        gg.addColorStop(0, `rgba(255,236,180,${0.25 + heat * 0.55})`);
        gg.addColorStop(0.45, `rgba(255,120,30,${0.2 + heat * 0.45})`);
        gg.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(ex, ey, R, 0, Math.PI * 2); ctx.fill();
      }

      // Трещины
      const cracks = Math.min(6, Math.floor(fatigue / 17));
      for (let i = 0; i < cracks; i++) {
        const ox = ex - 14 + i * 5;
        ctx.strokeStyle = 'rgba(15,23,42,0.8)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ox, ey - 5); ctx.lineTo(ox + 3, ey - 1); ctx.lineTo(ox - 1, ey + 3); ctx.lineTo(ox + 2, ey + 6);
        ctx.stroke();
      }
      // точки напряжения при активном сгибе
      if (holding && bend > 20) {
        ctx.strokeStyle = `rgba(251,191,36,${0.35 + 0.25 * Math.sin(time * 18)})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const a = (dir > 0 ? -0.7 : 0.7) + i * (dir > 0 ? 0.7 : -0.7);
          ctx.beginPath();
          ctx.arc(ex, ey, 20 + i * 4, a - 0.35, a + 0.35);
          ctx.stroke();
        }
      }

      // Две руки, обхватывающие свободный конец гвоздя
      const gx = ex + Math.cos(rad) * seg2 * 0.86;
      const gy = ey + Math.sin(rad) * seg2 * 0.86;
      const shake = holding ? Math.sin(time * 38) * 0.7 : 0;
      const drawHand = (off, rot) => {
        ctx.save();
        ctx.translate(gx + off + shake, gy + off * 0.35 + shake * 0.5);
        ctx.rotate(rad + rot);
        ctx.fillStyle = '#2563eb';
        roundRectPath(ctx, 10, -11, 34, 22, 8); ctx.fill();
        ctx.fillStyle = '#1d4ed8';
        roundRectPath(ctx, 8, -11, 7, 22, 3); ctx.fill();
        ctx.fillStyle = '#f1c29b';
        ctx.beginPath(); ctx.ellipse(0, 0, 12, 11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d9a377'; ctx.lineWidth = 1.2;
        for (let f = -1; f <= 1; f++) {
          ctx.beginPath(); ctx.arc(-2, f * 5.5, 3.6, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      };
      drawHand(-8, -0.14);
      drawHand(8, 0.14);

      if (flipTimer > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, flipTimer * 2.5);
        drawText(ctx, '↻ ПЕРЕВОРОТ', 400, 96, { size: 12, weight: 800, color: '#fbbf24', align: 'center' });
        ctx.restore();
      } else {
        drawText(ctx, dir > 0 ? 'гни вверх ↑' : 'гни вниз ↓', 430, 96, { size: 11, color: holding ? '#fbbf24' : '#64748b', align: 'center' });
      }
    } else {
      // Сломанный, раскалённый гвоздь: два светящихся обломка
      ctx.fillStyle = '#cbd5e1';
      roundRectPath(ctx, baseX - 12, baseY - 9, 12, 18, 3); ctx.fill();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(baseX, baseY - 1.7); ctx.lineTo(ex - 2, ey - 1.7); ctx.stroke();

      const dtB = Math.min(1, (time - brokenAt) * 1.3);
      const fx = ex + 34 + dtB * 30, fy = ey - 18 + dtB * dtB * 95;
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 62, fy + 24); ctx.stroke();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fx, fy - 1.7); ctx.lineTo(fx + 62, fy + 22.3); ctx.stroke();

      // Раскалённые концы: свечение
      for (const [hx, hy] of [[ex, ey], [fx, fy]]) {
        const R = 24 + Math.sin(time * 10) * 3;
        const gg = ctx.createRadialGradient(hx, hy, 1, hx, hy, R);
        gg.addColorStop(0, 'rgba(255,240,200,0.95)');
        gg.addColorStop(0.4, 'rgba(255,120,30,0.6)');
        gg.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(hx, hy, R, 0, Math.PI * 2); ctx.fill();
      }
      if (time - brokenAt < 0.9) {
        for (let i = 0; i < 9; i++) {
          const a = -Math.PI * 0.7 + (i / 9) * Math.PI * 1.2;
          const r = 12 + ((time - brokenAt) * 130 + i * 11) % 40;
          ctx.fillStyle = `rgba(251,191,36,${Math.max(0, 1 - r / 52)})`;
          ctx.beginPath(); ctx.arc(ex + Math.cos(a) * r, ey + Math.sin(a) * r, 2, 0, Math.PI * 2); ctx.fill();
        }
      }
      drawText(ctx, '💥 ИЗЛОМ • раскалён и дымит', W / 2, 30, { size: 15, weight: 800, color: '#fb923c', align: 'center' });
    }
    ctx.restore();

    // Дым поверх всего
    for (const s of smoke) {
      ctx.fillStyle = `rgba(205,210,220,${0.34 * Math.max(0, s.life)})`;
      ctx.beginPath();
      ctx.arc(s.x + Math.sin((time + s.y * 0.1) * 2.4) * 4, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  syncBtn();
  const loop = createLoop((dt, t) => { update(dt, t); render(); });
  return {
    destroy() {
      loop.stop();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    }
  };
}

// ============================================================ ГВОЗДЬ В РУКАХ (без тисков)
function startNailsHands(container, opts) {
  const W = 520, H = 260;
  const { canvas, hud } = buildShell(container, {
    hint: 'Возьми гвоздь двумя руками за концы: зажми кнопку (или держи поле / ПРОБЕЛ) — руки сгибают гвоздь вверх. Отпусти в зелёной зоне 66–84°, гвоздь пружинит обратно и переворачивается в руках для сгиба вниз. Точный перегиб в зоне экономит итерации; излом греется и дымит.'
  });
  const ctx = setupCanvas(canvas, W, H);

  hud.innerHTML = `
    <div class="sg-row">
      <div class="sg-stat"><span>Осталось итераций</span><b id="sgNailsLeft">5</b></div>
      <div class="sg-stat"><span>Усталость металла</span><b id="sgNailsFat4">0%</b></div>
      <div class="sg-stat"><span>Точных перегибов</span><b id="sgNailsExact2">0</b></div>
      <button type="button" class="sg-btn sg-btn--primary" id="sgNailsBendBtn2">✋ Согнуть вверх</button>
    </div>
    <div class="sg-meter"><i id="sgNailsBar4" style="width:0%"></i></div>
    <div class="sg-msg sg-msg--info" id="sgNailsMsg3">Зажми и согни гвоздь вверх до зелёной зоны на шкале, затем отпусти.</div>
  `;
  const elLeft = hud.querySelector('#sgNailsLeft');
  const elFat = hud.querySelector('#sgNailsFat4');
  const elExact = hud.querySelector('#sgNailsExact2');
  const elBar = hud.querySelector('#sgNailsBar4');
  const elMsg = hud.querySelector('#sgNailsMsg3');
  const btn = hud.querySelector('#sgNailsBendBtn2');

  const ZONE_MIN = 66, ZONE_MAX = 84, MAX_BEND = 88;
  const GAIN_PRECISE = 34, GAIN_ROUGH = 20;
  const CX = 260, BASE_Y = 162, HALF_LEN = 136;
  let bend = 0, peak = 0, dir = 1;
  let fatigue = 0, exact = 0, spentIters = 0;
  let holding = false, flipTimer = 0;
  let broken = false, brokenAt = -10, done = false, time = 0;
  let smokeAcc = 0;
  const smoke = [];

  const iterationsLeft = () => Math.max(0, Math.ceil((100 - fatigue) / GAIN_ROUGH));
  const dirLabel = () => (dir > 0 ? 'вверх' : 'вниз');
  const syncBtn = () => {
    btn.textContent = broken ? 'Гвоздь сломан' : (dir > 0 ? '✋ Согнуть вверх' : '✋ Согнуть вниз');
  };
  const setMsg = (text, tone) => {
    elMsg.textContent = text;
    elMsg.className = `sg-msg sg-msg--${tone}`;
  };
  const apexPoint = () => {
    const phi = (Math.min(bend, MAX_BEND) * Math.PI / 180) * 0.5;
    return { x: CX, y: BASE_Y - dir * HALF_LEN * Math.sin(phi) };
  };

  const setHold = (v) => {
    if (broken || flipTimer > 0) v = false;
    holding = v;
    btn.classList.toggle('sg-btn--active', v);
  };
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); setHold(true); });
  window.addEventListener('pointerup', () => setHold(false));
  btn.addEventListener('pointercancel', () => setHold(false));
  canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); setHold(true); });
  canvas.addEventListener('pointerup', () => setHold(false));
  canvas.addEventListener('pointercancel', () => setHold(false));
  const onKeyDown = (e) => { if (e.code === 'Space') { e.preventDefault(); setHold(true); } };
  const onKeyUp = (e) => { if (e.code === 'Space') setHold(false); };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function finishIteration(p) {
    if (p < ZONE_MIN) {
      setMsg(`Рано отпустил (${Math.round(p)}°) — гвоздь почти не устал. Гни до зелёной зоны 66–84°.`, 'warn');
      return;
    }
    const precise = p <= ZONE_MAX;
    const gain = precise ? GAIN_PRECISE : GAIN_ROUGH;
    if (precise) exact += 1;
    fatigue = Math.min(100, fatigue + gain);
    elExact.textContent = String(exact);
    if (fatigue >= 100) {
      broken = true;
      brokenAt = time;
      holding = false;
      btn.classList.remove('sg-btn--active');
      if (!done) {
        done = true;
        setMsg(`💥 Излом раскалён и дымит — гвоздь сломан в руках! Точных перегибов: ${exact}. Евгенич: «Вот это хват!»`, 'ok');
        opts.onComplete?.(`Гвоздь сломан руками за ${spentIters} итераций (точных перегибов: ${exact})! Александр (Евгенич) жмёт руку.`);
      }
    } else if (precise) {
      setMsg(`Точный перегиб ${dirLabel()} (${Math.round(p)}°)! Усталость +${gain}% — итераций стало меньше.`, 'ok');
      dir = -dir;
      flipTimer = 0.5;
    } else {
      setMsg(`Перегиб ${dirLabel()} за зоной (${Math.round(p)}°) — треск металла, усталость +${gain}%.`, 'warn');
      dir = -dir;
      flipTimer = 0.5;
    }
    syncBtn();
  }

  function update(dt, t) {
    time = t;
    if (flipTimer > 0) flipTimer = Math.max(0, flipTimer - dt);
    if (!broken) {
      if (holding) {
        bend = Math.min(MAX_BEND, bend + dt * 102);
        if (bend > peak) peak = bend;
      } else if (bend > 0) {
        bend = Math.max(0, bend - dt * 120);
        if (bend <= 0) {
          const p = peak;
          peak = 0;
          if (p > 0) {
            if (p >= ZONE_MIN) spentIters += 1;
            finishIteration(p);
          }
        }
      }
    }
    const heat = broken ? 1 : fatigue / 100;
    if (heat >= 0.42) {
      smokeAcc += dt * (broken ? 28 : 3 + heat * 12);
      const ap = broken ? { x: CX, y: BASE_Y - 12 } : apexPoint();
      while (smokeAcc >= 1) {
        smokeAcc -= 1;
        smoke.push({
          x: ap.x + (Math.random() - 0.5) * 10,
          y: ap.y + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 14,
          vy: -(18 + Math.random() * 22),
          r: 2 + Math.random() * 3,
          life: 1,
          maxLife: 1.1 + Math.random() * 0.6
        });
      }
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const s = smoke[i];
      s.x += s.vx * dt + Math.sin((t + i) * 3) * 6 * dt;
      s.y += s.vy * dt;
      s.r += dt * 4;
      s.life -= dt / s.maxLife;
      if (s.life <= 0) smoke.splice(i, 1);
    }
    if (smoke.length > 60) smoke.splice(0, smoke.length - 60);

    elFat.textContent = `${Math.round(fatigue)}%`;
    elLeft.textContent = String(iterationsLeft());
    elBar.style.width = `${fatigue}%`;
  }

  function render() {
    drawPanelBg(ctx, W, H);

    const phi = (Math.min(bend, MAX_BEND) * Math.PI / 180) * 0.5;
    const endDx = HALF_LEN * Math.cos(phi);
    const rise = HALF_LEN * Math.sin(phi);
    const leftEnd = { x: CX - endDx, y: BASE_Y };
    const rightEnd = { x: CX + endDx, y: BASE_Y };
    const apex = broken ? { x: CX, y: BASE_Y - 14 } : { x: CX, y: BASE_Y - dir * rise };
    const flipScale = flipTimer > 0 ? Math.abs(Math.cos(((0.5 - flipTimer) / 0.5) * Math.PI)) : 1;

    const shake = holding ? Math.sin(time * 38) * 0.7 : 0;
    const drawHandEnd = (x, y, side, ang) => {
      ctx.save();
      ctx.translate(x + shake * side, y + shake * 0.4);
      ctx.rotate(ang);
      ctx.scale(side, 1);
      // рукав уходит к краю экрана
      ctx.fillStyle = '#2563eb';
      roundRectPath(ctx, 8, -12, 90, 24, 9); ctx.fill();
      ctx.fillStyle = '#1d4ed8';
      roundRectPath(ctx, 6, -12, 8, 24, 3); ctx.fill();
      // ладонь и пальцы, обхватывающие конец гвоздя
      ctx.fillStyle = '#f7cfa8';
      ctx.beginPath(); ctx.ellipse(-2, -7, 8, 4.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-2, 7, 8, 4.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f1c29b';
      ctx.beginPath(); ctx.ellipse(0, 0, 13, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.translate(0, BASE_Y);
    ctx.scale(1, Math.max(0.16, flipScale));
    ctx.translate(0, -BASE_Y);

    if (!broken) {
      // Нагрев места излома (в центре, где гнутся руки)
      const heat = fatigue / 100;
      if (heat > 0.3) {
        const R = 16 + heat * 28 + Math.sin(time * 8) * 1.5;
        const gg = ctx.createRadialGradient(apex.x, apex.y, 2, apex.x, apex.y, R);
        gg.addColorStop(0, `rgba(255,236,180,${0.25 + heat * 0.55})`);
        gg.addColorStop(0.45, `rgba(255,120,30,${0.2 + heat * 0.45})`);
        gg.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(apex.x, apex.y, R, 0, Math.PI * 2); ctx.fill();
      }
      // Гвоздь дугой: левый конец → излом в центре → правый конец
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(leftEnd.x, leftEnd.y); ctx.lineTo(apex.x, apex.y); ctx.lineTo(rightEnd.x, rightEnd.y); ctx.stroke();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(leftEnd.x, leftEnd.y - 1.7); ctx.lineTo(apex.x, apex.y - 1.7); ctx.lineTo(rightEnd.x, rightEnd.y - 1.7); ctx.stroke();
      // шляпка и остриё
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.arc(leftEnd.x, leftEnd.y, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(rightEnd.x, rightEnd.y, 4.2, 0, Math.PI * 2); ctx.fill();

      // Трещины у излома
      const cracks = Math.min(6, Math.floor(fatigue / 17));
      for (let i = 0; i < cracks; i++) {
        const ox = apex.x - 24 + i * 9;
        ctx.strokeStyle = 'rgba(15,23,42,0.8)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ox, apex.y - 5); ctx.lineTo(ox + 3, apex.y - 1); ctx.lineTo(ox - 1, apex.y + 3); ctx.lineTo(ox + 2, apex.y + 6);
        ctx.stroke();
      }
      if (holding && bend > 20) {
        ctx.strokeStyle = `rgba(251,191,36,${0.35 + 0.25 * Math.sin(time * 18)})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const a = (dir > 0 ? -0.9 : 0.9) + i * (dir > 0 ? 0.5 : -0.5);
          ctx.beginPath();
          ctx.arc(apex.x, apex.y, 22 + i * 4, a - 0.3, a + 0.3);
          ctx.stroke();
        }
      }

      // Две руки по краям: обхватывают гвоздь с двух сторон
      drawHandEnd(leftEnd.x, leftEnd.y, -1, -dir * phi);
      drawHandEnd(rightEnd.x, rightEnd.y, 1, dir * phi);

      if (flipTimer > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, flipTimer * 2.5);
        drawText(ctx, '↻ ПЕРЕВОРОТ В РУКАХ', CX, 40, { size: 13, weight: 800, color: '#fbbf24', align: 'center' });
        ctx.restore();
      } else {
        drawText(ctx, dir > 0 ? (holding ? 'ГНИ ВВЕРХ ↑' : 'гни вверх ↑') : (holding ? 'ГНИ ВНИЗ ↓' : 'гни вниз ↓'), 452, 62, { size: 11, weight: 700, color: holding ? '#fbbf24' : '#94a3b8', align: 'center' });
      }
    } else {
      // Гвоздь сломан в руках: два раскалённых обломка в руках
      const dtB = Math.min(1, (time - brokenAt) * 1.4);
      const gap = 6 + dtB * 16;
      const lInner = { x: CX - gap, y: BASE_Y - 6 + dtB * 22 };
      const rInner = { x: CX + gap, y: BASE_Y - 2 + dtB * 26 };
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(leftEnd.x, leftEnd.y); ctx.lineTo(lInner.x, lInner.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(rInner.x, rInner.y); ctx.lineTo(rightEnd.x, rightEnd.y); ctx.stroke();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(leftEnd.x, leftEnd.y - 1.7); ctx.lineTo(lInner.x, lInner.y - 1.7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(rInner.x, rInner.y - 1.7); ctx.lineTo(rightEnd.x, rightEnd.y - 1.7); ctx.stroke();
      // раскалённые концы
      for (const [hx, hy] of [[lInner.x, lInner.y], [rInner.x, rInner.y]]) {
        const R = 24 + Math.sin(time * 10) * 3;
        const gg = ctx.createRadialGradient(hx, hy, 1, hx, hy, R);
        gg.addColorStop(0, 'rgba(255,240,200,0.95)');
        gg.addColorStop(0.4, 'rgba(255,120,30,0.6)');
        gg.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(hx, hy, R, 0, Math.PI * 2); ctx.fill();
      }
      if (time - brokenAt < 0.9) {
        for (let i = 0; i < 9; i++) {
          const a = -Math.PI * 0.7 + (i / 9) * Math.PI * 1.2;
          const r = 12 + ((time - brokenAt) * 130 + i * 11) % 40;
          ctx.fillStyle = `rgba(251,191,36,${Math.max(0, 1 - r / 52)})`;
          ctx.beginPath(); ctx.arc(CX + Math.cos(a) * r, BASE_Y - 4 + Math.sin(a) * r, 2, 0, Math.PI * 2); ctx.fill();
        }
      }
      drawHandEnd(leftEnd.x, leftEnd.y, -1, 0.25);
      drawHandEnd(rightEnd.x, rightEnd.y, 1, -0.25);
      drawText(ctx, '💥 ИЗЛОМ • раскалён и дымит', CX, 34, { size: 15, weight: 800, color: '#fb923c', align: 'center' });
    }
    ctx.restore();

    // ===== Шкала угла изгиба с явной зелёной зоной (сверху вниз) =====
    if (!broken) {
      const gcx = CX, gcy = 240, R = 42;
      ctx.save();
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgba(148,163,184,0.18)';
      ctx.beginPath(); ctx.arc(gcx, gcy, R, Math.PI, Math.PI * 2); ctx.stroke();
      const aOf = (b) => Math.PI + (b / MAX_BEND) * Math.PI;
      ctx.strokeStyle = holding || peak > 0 ? 'rgba(52,211,153,0.55)' : 'rgba(52,211,153,0.32)';
      ctx.beginPath(); ctx.arc(gcx, gcy, R, aOf(ZONE_MIN), aOf(ZONE_MAX)); ctx.stroke();
      ctx.strokeStyle = '#34d399'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(gcx, gcy, R + 8, aOf(ZONE_MIN), aOf(ZONE_MAX)); ctx.stroke();
      ctx.beginPath(); ctx.arc(gcx, gcy, R - 8, aOf(ZONE_MIN), aOf(ZONE_MAX)); ctx.stroke();
      // подпись зоны
      const midA = (aOf(ZONE_MIN) + aOf(ZONE_MAX)) / 2;
      ctx.font = '800 9px "Inter","Segoe UI",system-ui,sans-serif';
      ctx.fillStyle = '#6ee7b7';
      ctx.textAlign = 'center';
      ctx.fillText('ЗОНА 66–84°', gcx + Math.cos(midA) * (R + 30), gcy + Math.sin(midA) * (R + 30));
      // стрелка-указатель текущего угла
      const inZone = bend >= ZONE_MIN && bend <= ZONE_MAX;
      const curA = aOf(bend);
      ctx.strokeStyle = inZone ? '#34d399' : '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(gcx, gcy); ctx.lineTo(gcx + Math.cos(curA) * (R - 10), gcy + Math.sin(curA) * (R - 10)); ctx.stroke();
      ctx.fillStyle = inZone ? '#34d399' : '#fbbf24';
      ctx.beginPath(); ctx.arc(gcx + Math.cos(curA) * (R - 10), gcy + Math.sin(curA) * (R - 10), 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(gcx, gcy, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = inZone ? '#34d399' : '#e2e8f0';
      ctx.font = '800 10px "Inter","Segoe UI",system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(bend)}°`, gcx, gcy + 16);
      ctx.restore();
    }

    // Дым поверх всего
    for (const s of smoke) {
      ctx.fillStyle = `rgba(205,210,220,${0.34 * Math.max(0, s.life)})`;
      ctx.beginPath();
      ctx.arc(s.x + Math.sin((time + s.y * 0.1) * 2.4) * 4, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  syncBtn();
  const loop = createLoop((dt, t) => { update(dt, t); render(); });
  return {
    destroy() {
      loop.stop();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    }
  };
}

// ============================================================ ФАСАД
const STARTERS = {
  nails: startNailsHands,
  barbell: startBarbell,
  printer: startPrinter,
  solder: startSolder,
  microscope: startMicroscope
};

export function mountSkillGame(kind, container, opts = {}) {
  const starter = STARTERS[kind];
  if (!starter || !container) return { destroy() {} };
  return starter(container, opts);
}
