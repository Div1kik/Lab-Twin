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
      <button id="mgClose">вњ•</button>
    </div>
    <div class="modal-body">
      РћСЃС‚Р°РЅРѕРІРёС‚Рµ РёРЅРґРёРєР°С‚РѕСЂ РЅР°РіСЂСѓР¶РµРЅРёСЏ / СЂРµР¶РёРјР° РІ <strong>Р·РµР»С‘РЅРѕР№ СЂР°СЃС‡С‘С‚РЅРѕР№ Р·РѕРЅРµ</strong>, С‡С‚РѕР±С‹ Р·Р°С„РёРєСЃРёСЂРѕРІР°С‚СЊ РєРѕСЂСЂРµРєС‚РЅС‹Р№ РїСЂРѕС‚РѕРєРѕР» РёСЃРїС‹С‚Р°РЅРёСЏ.
    </div>
    <div class="game-box">
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#94a3b8;">
        <span>РќР°РіСЂСѓР·РєР° / РџР°СЂР°РјРµС‚СЂ</span>
        <span id="mgVal">0%</span>
      </div>
      <div class="progress-track">
        <div class="target-zone" style="left:${targetStart}%;width:${targetWidth}%;"></div>
        <div class="progress-fill" id="mgFill"></div>
      </div>
      <div id="mgResult" style="font-size:13px;font-weight:600;min-height:20px;"></div>
    </div>
    <div class="modal-actions">
      <button class="primary" id="mgAction">Р—Р°С„РёРєСЃРёСЂРѕРІР°С‚СЊ РїРѕРєР°Р·Р°С‚РµР»СЊ</button>
      <button id="mgRestart" style="display:none;">РџРѕРІС‚РѕСЂРёС‚СЊ Р·Р°РјРµСЂ</button>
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
      res.textContent = `вњ” РСЃРїС‹С‚Р°РЅРёРµ СѓСЃРїРµС€РЅРѕ! Р—РЅР°С‡РµРЅРёРµ ${Math.round(progress)}% РІ РґРѕРїСѓСЃРєРµ РїРѕ ${eq.gost}.`;
    } else {
      res.style.color = '#f59e0b';
      res.textContent = `вљ  Р’С‹С…РѕРґ Р·Р° СЂР°СЃС‡С‘С‚РЅС‹Р№ РґРёР°РїР°Р·РѕРЅ (${Math.round(progress)}%). РџРѕРїСЂРѕР±СѓР№С‚Рµ РµС‰С‘ СЂР°Р·.`;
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