import { FLOORS, ROOMS } from './config/building.js';
import { EQUIPMENT } from './config/equipment.js';
import { STAFF } from './config/staff.js';
import { LabRenderer } from './render/LabRenderer.js';
import { renderMiniGame } from './minigames/MiniGames.js';

const canvas = document.getElementById('labCanvas');
const renderer = new LabRenderer(canvas);
const backdrop = document.getElementById('modalBackdrop');
const modalContent = document.getElementById('modalContent');

let currentFloorId = 'basement';
let currentRoomId = 'press_hall';
let hoveredItem = null;

// ==================== VISUAL LAYOUT EDITOR STATE ====================
let editMode = false;
let selectedEq = null;
let dragAction = null; // 'move' | 'resize'
let dragOffset = { x: 0, y: 0 };
const SNAP = 4;

const editorBar = document.createElement('div');
editorBar.style.cssText = 'position:fixed;bottom:52px;left:50%;transform:translateX(-50%);z-index:900;background:rgba(15,23,42,0.95);border:1px solid #38bdf8;border-radius:10px;padding:8px 14px;display:flex;gap:8px;align-items:center;font-family:sans-serif;font-size:12px;color:#f8fafc;box-shadow:0 8px 24px rgba(0,0,0,0.45);';
editorBar.innerHTML = `
  <button id="edToggle" style="background:#0284c7;color:#fff;border:none;border-radius:6px;padding:6px 10px;font-weight:700;cursor:pointer;">🛠 Редактор: ВЫКЛ</button>
  <span id="edInfo" style="color:#94a3b8;display:none;">Кликни прибор · Тяни · Угол = размер</span>
  <button id="edRotate" style="display:none;background:#334155;color:#fff;border:1px solid #475569;border-radius:6px;padding:6px 10px;cursor:pointer;">↻ Повернуть (90°)</button>
  <button id="edExport" style="display:none;background:#16a34a;color:#fff;border:none;border-radius:6px;padding:6px 10px;font-weight:700;cursor:pointer;">📋 Скопировать координаты</button>
`;
document.body.appendChild(editorBar);

const edToggle = editorBar.querySelector('#edToggle');
const edInfo = editorBar.querySelector('#edInfo');
const edRotate = editorBar.querySelector('#edRotate');
const edExport = editorBar.querySelector('#edExport');

function toggleEditMode(force) {
  editMode = typeof force === 'boolean' ? force : !editMode;
  renderer.editMode = editMode;
  if (!editMode) {
    selectedEq = null;
    renderer.selectedId = null;
  }
  edToggle.textContent = editMode ? '🛠 Редактор: ВКЛ' : '🛠 Редактор: ВЫКЛ';
  edToggle.style.background = editMode ? '#f59e0b' : '#0284c7';
  edToggle.style.color = editMode ? '#0f172a' : '#fff';
  edInfo.style.display = editMode ? 'inline' : 'none';
  edRotate.style.display = editMode ? 'inline-block' : 'none';
  edExport.style.display = editMode ? 'inline-block' : 'none';
}

edToggle.onclick = () => toggleEditMode();

window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.key === 'e' || e.key === 'E' || e.key === 'у' || e.key === 'У') toggleEditMode();
  if ((e.key === 'q' || e.key === 'Q' || e.key === 'й' || e.key === 'Й') && editMode && selectedEq) {
    rotateSelected();
  }
});

function rotateSelected() {
  if (!selectedEq) return;
  selectedEq.rot = ((selectedEq.rot || 0) + 90) % 360;
  const oldW = selectedEq.w;
  selectedEq.w = selectedEq.h;
  selectedEq.h = oldW;
  updateEdInfo();
}

function updateEdInfo() {
  if (!selectedEq) {
    edInfo.textContent = 'Кликни прибор · Тяни · Угол = размер';
    return;
  }
  edInfo.textContent = `${selectedEq.name}: x=${selectedEq.x}, y=${selectedEq.y}, w=${selectedEq.w}, h=${selectedEq.h}, rot=${selectedEq.rot || 0}°`;
}

edRotate.onclick = rotateSelected;

edExport.onclick = () => {
  const lines = EQUIPMENT.filter((e) => e.roomId === currentRoomId).map(
    (e) => `  { id: '${e.id}', name: '${e.name}', x: ${e.x}, y: ${e.y}, w: ${e.w}, h: ${e.h}, rot: ${e.rot || 0} },`
  );
  const dump = `// Координаты для ${currentRoomId}:\n` + lines.join('\n');
  navigator.clipboard?.writeText(dump);
  openModal(`
    <div class="modal-header">
      <div>
        <div class="modal-title">Экспорт координат (${currentRoomId})</div>
        <div class="modal-tag">Скопировано в буфер обмена — вставь сюда в чат или в equipment.js</div>
      </div>
      <button id="mClose">✕</button>
    </div>
    <textarea readonly style="width:100%;height:240px;background:#0f172a;color:#38bdf8;border:1px solid #334155;border-radius:8px;padding:10px;font-family:monospace;font-size:12px;">${dump}</textarea>
  `);
  modalContent.querySelector('#mClose').onclick = closeModal;
};

const npcState = STAFF.map((s) => ({
  ...s,
  wpIndex: 0,
  waitTimer: Math.random() * 120
}));

function setRoom(roomId) {
  const room = ROOMS[roomId];
  if (!room) return;
  currentRoomId = roomId;
  currentFloorId = room.floorId;
  const floor = FLOORS.find((f) => f.id === currentFloorId);

  document.getElementById('roomTitle').textContent = room.name;
  document.getElementById('roomSubtitle').textContent = room.subtitle;
  document.getElementById('floorName').textContent = floor ? floor.name : '';
  closeModal();
}

function openModal(html) {
  modalContent.innerHTML = html;
  backdrop.classList.add('open');
}

function closeModal() {
  backdrop.classList.remove('open');
}

backdrop.addEventListener('click', (e) => {
  if (e.target === backdrop) closeModal();
});

document.getElementById('btnExit').addEventListener('click', () => {
  const room = ROOMS[currentRoomId];
  const routesHtml = room.exits
    .map(
      (ex) => `
      <div class="route-item" data-target="${ex.targetRoomId}">
        <div>
          <div style="font-weight:700;font-size:14px;">→ ${ex.label}</div>
          <div style="font-size:12px;color:#94a3b8;margin-top:2px;">${ex.hint}</div>
        </div>
        <span style="color:#38bdf8;font-weight:700;">Перейти</span>
      </div>`
    )
    .join('');

  openModal(`
    <div class="modal-header">
      <div>
        <div class="modal-title">Выход из: ${room.name}</div>
        <div class="modal-tag">Навигация по лаборатории</div>
      </div>
      <button id="mClose">✕</button>
    </div>
    <div class="modal-body">Выберите смежную зону для перехода:</div>
    <div class="route-list">${routesHtml}</div>
  `);

  modalContent.querySelector('#mClose').onclick = closeModal;
  modalContent.querySelectorAll('.route-item').forEach((el) => {
    el.onclick = () => setRoom(el.dataset.target);
  });
});

document.getElementById('btnFloors').addEventListener('click', () => {
  const floorsHtml = FLOORS.map(
    (f) => `
    <div class="route-item ${f.id === currentFloorId ? 'active' : ''}" data-floor="${f.id}" style="${!f.unlocked ? 'opacity:0.55;cursor:not-allowed;' : ''}">
      <div>
        <div style="font-weight:700;font-size:14px;">${f.name} — ${f.department}</div>
        <div style="font-size:12px;color:#94a3b8;margin-top:2px;">
          ${f.unlocked ? 'Доступно в пилоте (3 интерактивные зоны)' : 'Запланировано на следующий этап'}
        </div>
      </div>
      <span style="font-size:12px;color:${f.unlocked ? '#22c55e' : '#94a3b8'};">
        ${f.id === currentFloorId ? 'Вы здесь' : f.unlocked ? 'Открыть' : 'Скоро'}
      </span>
    </div>`
  ).join('');

  openModal(`
    <div class="modal-header">
      <div>
        <div class="modal-title">Карта уровней организации</div>
        <div class="modal-tag">Архитектура цифрового двойника</div>
      </div>
      <button id="mClose">✕</button>
    </div>
    <div class="route-list">${floorsHtml}</div>
  `);

  modalContent.querySelector('#mClose').onclick = closeModal;
  modalContent.querySelectorAll('.route-item').forEach((el) => {
    el.onclick = () => {
      const floor = FLOORS.find((f) => f.id === el.dataset.floor);
      if (floor && floor.unlocked) setRoom(floor.defaultRoom);
    };
  });
});

function getCanvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  const sx = ((e.clientX - rect.left) / rect.width) * canvas.width;
  const sy = ((e.clientY - rect.top) / rect.height) * canvas.height;
  // Convert screen canvas coords to world coords accounting for camera pan & zoom
  const cx = canvas.width * 0.5;
  const cy = canvas.height * 0.5;
  return {
    x: (sx - cx - renderer.cam.x) / renderer.cam.zoom + cx,
    y: (sy - cy - renderer.cam.y) / renderer.cam.zoom + cy
  };
}

function hitTest(x, y) {
  if (editMode) {
    const allEq = EQUIPMENT.filter((eq) => eq.roomId === currentRoomId);
    for (let i = allEq.length - 1; i >= 0; i--) {
      const eq = allEq[i];
      if (x >= eq.x && x <= eq.x + eq.w && y >= eq.y && y <= eq.y + eq.h) {
        return { kind: 'eq', data: eq };
      }
    }
    return null;
  }

  const visibleStaff = npcState.filter((n) => n.roomId === currentRoomId);
  for (const npc of visibleStaff) {
    if (Math.hypot(x - npc.x, y - npc.y) <= 18) return { kind: 'npc', data: npc };
  }
  const visibleEq = EQUIPMENT.filter((eq) => eq.roomId === currentRoomId && eq.interactive);
  for (const eq of visibleEq) {
    if (x >= eq.x && x <= eq.x + eq.w && y >= eq.y && y <= eq.y + eq.h) {
      return { kind: 'eq', data: eq };
    }
  }
  return null;
}

canvas.addEventListener('mousedown', (e) => {
  if (!editMode || e.button !== 0) return;
  const { x, y } = getCanvasPos(e);
  const hit = hitTest(x, y);
  if (hit && hit.kind === 'eq') {
    selectedEq = hit.data;
    renderer.selectedId = selectedEq.id;
    updateEdInfo();
    const nearCorner = x >= selectedEq.x + selectedEq.w - 14 && y >= selectedEq.y + selectedEq.h - 14;
    dragAction = nearCorner ? 'resize' : 'move';
    dragOffset = { x: x - selectedEq.x, y: y - selectedEq.y };
  } else {
    selectedEq = null;
    renderer.selectedId = null;
    updateEdInfo();
  }
});

canvas.addEventListener('mousemove', (e) => {
  const { x, y } = getCanvasPos(e);

  if (editMode && dragAction && selectedEq) {
    if (dragAction === 'move') {
      selectedEq.x = Math.round((x - dragOffset.x) / SNAP) * SNAP;
      selectedEq.y = Math.round((y - dragOffset.y) / SNAP) * SNAP;
    } else if (dragAction === 'resize') {
      selectedEq.w = Math.max(24, Math.round((x - selectedEq.x) / SNAP) * SNAP);
      selectedEq.h = Math.max(24, Math.round((y - selectedEq.y) / SNAP) * SNAP);
    }
    updateEdInfo();
    return;
  }

  const hit = hitTest(x, y);
  hoveredItem = hit ? hit.data : null;
  canvas.style.cursor = editMode ? (hit ? 'move' : 'crosshair') : hit ? 'pointer' : 'default';
});

window.addEventListener('mouseup', () => {
  dragAction = null;
});

canvas.addEventListener('click', (e) => {
  if (editMode) return;
  const { x, y } = getCanvasPos(e);
  const hit = hitTest(x, y);
  if (!hit) return;

  if (hit.kind === 'eq') {
    const eq = hit.data;
    openModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">${eq.name}</div>
          <div class="modal-tag">${eq.gost}</div>
        </div>
        <button id="mClose">✕</button>
      </div>
      <div class="modal-body">${eq.method}</div>
      <div class="modal-actions">
        <button id="mClose2">Закрыть</button>
        <button class="primary" id="mStartGame">▶ Запустить мини-игру</button>
      </div>
    `);
    modalContent.querySelector('#mClose').onclick = closeModal;
    modalContent.querySelector('#mClose2').onclick = closeModal;
    modalContent.querySelector('#mStartGame').onclick = () => {
      renderMiniGame(modalContent, eq, closeModal);
    };
  } else if (hit.kind === 'npc') {
    const npc = hit.data;
    openModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">${npc.name}</div>
          <div class="modal-tag">${npc.role}</div>
        </div>
        <button id="mClose">✕</button>
      </div>
      <div class="modal-body">
        <p><strong>Текущая задача:</strong> ${npc.status}</p>
        <p style="margin-top:8px;font-size:12px;color:#94a3b8;">
          Модуль коммуникации портала: в полной версии здесь будет доступен прямой чат с сотрудником и запись на экскурсию в лабораторию.
        </p>
      </div>
      <div class="modal-actions">
        <button id="mTour">📅 Записаться на экскурсию</button>
        <button class="primary" id="mChat">💬 Написать в чат</button>
      </div>
    `);
    modalContent.querySelector('#mClose').onclick = closeModal;
    modalContent.querySelector('#mTour').onclick = () => {
      alert(`Заявка на экскурсию к сотруднику (${npc.name}) сформирована (демо-режим).`);
    };
    modalContent.querySelector('#mChat').onclick = () => {
      alert(`Открытие корпоративного чата с ${npc.name} будет подключено при интеграции с порталом.`);
    };
  }
});

function loop() {
  for (const npc of npcState) {
    if (npc.waitTimer > 0) {
      npc.waitTimer--;
      continue;
    }
    const target = npc.waypoints[npc.wpIndex];
    if (npc.roomId !== target.roomId) {
      npc.roomId = target.roomId;
      npc.x = target.x;
      npc.y = target.y;
      npc.waitTimer = 180;
      npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
      continue;
    }
    const dx = target.x - npc.x;
    const dy = target.y - npc.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) {
      npc.waitTimer = 150 + Math.random() * 180;
      npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
    } else {
      npc.x += (dx / dist) * 0.9;
      npc.y += (dy / dist) * 0.9;
    }
  }

  const room = ROOMS[currentRoomId];
  const visibleEq = EQUIPMENT.filter((eq) => eq.roomId === currentRoomId);
  const visibleStaff = npcState.filter((n) => n.roomId === currentRoomId);
  renderer.render(room, visibleEq, visibleStaff, hoveredItem);

  requestAnimationFrame(loop);
}

setRoom('press_hall');
loop();