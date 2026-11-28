export function renderMiniGame(container, eq, onClose) {
  let progress = 0;
  let running = true;
  let dir = 1;
  const targetStart = 62;
  const targetWidth = 22;

  container.innerHTML = `
    <div class="modal-header">
      <div>
        <div class="modal-title">${eq.gameTitle}</div>
        <div class="modal-tag">${eq.gost}</div>
      </div>
      <button id="mgClose">✕</button>
    </div>
    <div class="modal-body">
      Остановите индикатор нагружения / режима в <strong>зелёной расчётной зоне</strong>, чтобы зафиксировать корректный протокол испытания.
    </div>
    <div class="game-box">
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#94a3b8;">
        <span>Нагрузка / Параметр</span>
        <span id="mgVal">0%</span>
      </div>
      <div class="progress-track">
        <div class="target-zone" style="left:${targetStart}%;width:${targetWidth}%;"></div>
        <div class="progress-fill" id="mgFill"></div>
      </div>
      <div id="mgResult" style="font-size:13px;font-weight:600;min-height:20px;"></div>
    </div>
    <div class="modal-actions">
      <button class="primary" id="mgAction">Зафиксировать показатель</button>
      <button id="mgRestart" style="display:none;">Повторить замер</button>
    </div>
  `;

  const fill = container.querySelector('#mgFill');
  const val = container.querySelector('#mgVal');
  const res = container.querySelector('#mgResult');
  const btnAction = container.querySelector('#mgAction');
  const btnRestart = container.querySelector('#mgRestart');

  const timer = setInterval(() => {
    if (!running) return;
    progress += dir * 2.4;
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
    const hit = progress >= targetStart && progress <= targetStart + targetWidth;
    if (hit) {
      res.style.color = '#22c55e';
      res.textContent = `✔ Испытание успешно! Значение ${Math.round(progress)}% в допуске по ${eq.gost}.`;
    } else {
      res.style.color = '#f59e0b';
      res.textContent = `⚠ Выход за расчётный диапазон (${Math.round(progress)}%). Попробуйте ещё раз.`;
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