const SCENARIOS = {
  compression: {
    label: 'Осевая нагрузка и деформации',
    hint: 'Зафиксируйте замер в зелёной зоне для получения корректной диаграммы нагружения.',
    start: 60, width: 22, speed: 2.3
  },
  triaxial: {
    label: 'Давление в камере ТХТ (маслостанция)',
    hint: 'Поймайте рабочий режим в зелёной зоне для трёхосного сжатия / среза со сжатием.',
    start: 56, width: 20, speed: 2.6
  },
  shear: {
    label: 'Сдвиговое усилие по плоскости',
    hint: 'Зафиксируйте пиковое значение сдвига в расчётном окне.',
    start: 52, width: 24, speed: 2.2
  },
  ultrasonic: {
    label: 'Регистрация волнового отклика Vp / Vs',
    hint: 'Остановите шкалу в зелёной зоне для фиксации скорости упругих волн.',
    start: 62, width: 21, speed: 2.7
  },
  indenter: {
    label: 'Вдавливание индентора / растяжение',
    hint: 'Зафиксируйте контрольный показатель в зелёной зоне.',
    start: 58, width: 22, speed: 2.4
  },
  prep: {
    label: 'Операция пробоподготовки образца',
    hint: 'Выполните режим в допуске для передачи образца на следующий этап.',
    start: 55, width: 25, speed: 2.0
  }
};

export function renderMiniGame(container, eq, onClose) {
  const sc = SCENARIOS[eq.gameType] || SCENARIOS.compression;
  let progress = 0;
  let running = true;
  let dir = 1;

  container.innerHTML = `
    <div class="modal-header">
      <div>
        <div class="modal-title">${eq.gameTitle}</div>
        <div class="modal-tag">${eq.gost}</div>
      </div>
      <button id="mgClose">✕</button>
    </div>
    <div class="modal-body">${sc.hint}</div>
    <div class="game-box">
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#94a3b8;">
        <span>${sc.label}</span>
        <span id="mgVal">0%</span>
      </div>
      <div class="progress-track">
        <div class="target-zone" style="left:${sc.start}%;width:${sc.width}%;"></div>
        <div class="progress-fill" id="mgFill"></div>
      </div>
      <div id="mgResult" style="font-size:13px;font-weight:600;min-height:22px;"></div>
    </div>
    <div class="modal-actions">
      <button class="primary" id="mgAction">Зафиксировать замер</button>
      <button id="mgRestart" style="display:none;">Повторить</button>
    </div>
  `;

  const fill = container.querySelector('#mgFill');
  const val = container.querySelector('#mgVal');
  const res = container.querySelector('#mgResult');
  const btnAction = container.querySelector('#mgAction');
  const btnRestart = container.querySelector('#mgRestart');

  const timer = setInterval(() => {
    if (!running) return;
    progress += dir * sc.speed;
    if (progress >= 100) { progress = 100; dir = -1; }
    if (progress <= 0) { progress = 0; dir = 1; }
    fill.style.width = `${progress}%`;
    val.textContent = `${Math.round(progress)}%`;
  }, 30);

  const cleanup = () => {
    clearInterval(timer);
    onClose();
  };

  container.querySelector('#mgClose').onclick = cleanup;

  btnAction.onclick = () => {
    if (!running) return;
    running = false;
    const ok = progress >= sc.start && progress <= sc.start + sc.width;
    const p = Math.round(progress);
    if (ok) {
      res.style.color = '#22c55e';
      res.textContent = `✔ Показатель ${p}% зафиксирован в допуске (${eq.gost}).`;
    } else {
      res.style.color = '#f59e0b';
      res.textContent = `⚠ Замер ${p}% вне расчётной зоны. Повторите.`;
    }
    btnAction.style.display = 'none';
    btnRestart.style.display = 'inline-block';
  };

  btnRestart.onclick = () => {
    progress = 0;
    dir = 1;
    running = true;
    res.textContent = '';
    btnAction.style.display = 'inline-block';
    btnRestart.style.display = 'none';
  };
}