import { FLOORS, ROOMS } from './config/building.js';
import { EQUIPMENT } from './config/equipment.js';
import { STAFF } from './config/staff.js';
import { FULL_CATALOG } from './config/catalog.js';
import { LabRenderer } from './render/LabRenderer.js';
import { renderMiniGame } from './minigames/MiniGames.js';
import { createSpinningBadgeController } from './ui/employeeHub.js';

const STORAGE_KEYS = {
  editor: 'labtwin_editor_state_v1',
  floor1: 'labtwin_floor1_scheme_full_v9',
  deleted: 'labtwin_deleted_items_v1',
  profile: 'labtwin_custom_player_profile_v1',
  cycle: 'labtwin_sample_cycle_v1'
};

const EXTRA_FLOOR1_ROOMS = {
  floor1_nails: {
    id: 'floor1_nails',
    floorId: 'floor_1',
    name: 'Кабинет «Гвозди» (Б2 1.10)',
    subtitle: '1 этаж • Александр (Евгенич) и стенд силового излома гвоздя',
    width: 660,
    height: 500,
    isoCorner: 'bottom_right',
    zones: [],
    walls: [
      { x1: 70, y1: 80, x2: 590, y2: 80, thickness: 7 },
      { x1: 70, y1: 80, x2: 70, y2: 430, thickness: 7 },
      { x1: 70, y1: 430, x2: 590, y2: 430, thickness: 7 },
      { x1: 590, y1: 80, x2: 590, y2: 430, thickness: 7 }
    ],
    exits: [
      { targetRoomId: 'floor1_corridor', label: '1 этаж • Коридор этажа', hint: 'Выйти в коридор 1 этажа' },
      { targetRoomId: 'floor1_suite', label: '1 этаж • Чайхона (Б2 1.08)', hint: 'Перейти в Чайхону' }
    ]
  },
  floor1_openspace: {
    id: 'floor1_openspace',
    floorId: 'floor_1',
    name: 'Большой офис (Б2 1.06)',
    subtitle: '1 этаж • 4 рабочих места с двумя мониторами',
    width: 720,
    height: 520,
    isoCorner: 'bottom_right',
    zones: [],
    walls: [
      { x1: 70, y1: 80, x2: 650, y2: 80, thickness: 7 },
      { x1: 70, y1: 80, x2: 70, y2: 440, thickness: 7 },
      { x1: 70, y1: 440, x2: 650, y2: 440, thickness: 7 },
      { x1: 650, y1: 80, x2: 650, y2: 440, thickness: 7 }
    ],
    exits: [
      { targetRoomId: 'floor1_corridor', label: '1 этаж • Коридор этажа', hint: 'Выйти в коридор 1 этажа' }
    ]
  },
  floor1_gym_office: {
    id: 'floor1_gym_office',
    floorId: 'floor_1',
    name: 'Кабинет Б2 1.07 • Эдуардыч и рабочие места',
    subtitle: '1 этаж • Часть большого кабинета Б2 1.07: место Эдуардыча, рабочие места и серая зона',
    width: 760,
    height: 520,
    isoCorner: 'bottom_right',
    isMultiSuite: true,
    suiteParts: [
      { id: 'b2_107_ed_zone', name: 'Эдуардыч тут (Б2 1.07)', x: 80, y: 80, w: 250, h: 360, color: '#0f766e' },
      { id: 'b2_107_workstations', name: 'Рабочие места', x: 330, y: 80, w: 185, h: 360, color: '#1d4ed8' },
      { id: 'b2_107_gray_zone', name: 'Серая зона', x: 515, y: 80, w: 175, h: 360, color: '#475569' }
    ],
    zones: [
      { id: 'ed_work_spot', label: 'ЭДУАРДЫЧ ТУТ\n(Б2 1.07)', x: 110, y: 125, w: 190, h: 115, type: 'highlight' },
      { id: 'ws_slot_1', label: 'РМ-1', x: 355, y: 115, w: 58, h: 58, type: 'workstation' },
      { id: 'ws_slot_2', label: 'РМ-2', x: 435, y: 115, w: 58, h: 58, type: 'workstation' },
      { id: 'ws_slot_3', label: 'РМ-3', x: 355, y: 210, w: 58, h: 58, type: 'workstation' },
      { id: 'ws_slot_4', label: 'РМ-4', x: 435, y: 210, w: 58, h: 58, type: 'workstation' },
      { id: 'ws_slot_5', label: 'РМ-5', x: 355, y: 305, w: 58, h: 58, type: 'workstation' },
      { id: 'ws_slot_6', label: 'РМ-6', x: 435, y: 305, w: 58, h: 58, type: 'workstation' }
    ],
    walls: [
      { x1: 80, y1: 80, x2: 690, y2: 80, thickness: 7 },
      { x1: 80, y1: 80, x2: 80, y2: 440, thickness: 7 },
      { x1: 80, y1: 440, x2: 690, y2: 440, thickness: 7 },
      { x1: 690, y1: 80, x2: 690, y2: 440, thickness: 7 }
    ],
    doors: [
      { x: 76, y: 180, w: 12, h: 60, color: '#38bdf8', open: true }
    ],
    exits: [
      { targetRoomId: 'floor1_corridor', label: '1 этаж • Коридор этажа', hint: 'Выйти в коридор 1 этажа' },
      { targetRoomId: 'floor1_suite', label: '1 этаж • Чайхона (Б2 1.08)', hint: 'Перейти в Чайхону' }
    ]
  }
};
const ALL_ROOMS = { ...ROOMS, ...EXTRA_FLOOR1_ROOMS };

const EXTRA_FLOOR1_STAFF = [
  {
    id: 'emp_sanya',
    name: 'Саня',
    role: 'Инженер-электрик (3D-печать и пайка)',
    status: 'Проверяет 3D-принтер и паяльную станцию в Чайхоне',
    color: '#0284c7',
    avatar: { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' },
    roomId: 'floor1_suite',
    x: 165, y: 390,
    waypoints: [
      { roomId: 'floor1_suite', x: 165, y: 390 },
      { roomId: 'floor1_suite', x: 215, y: 390 }
    ]
  },
  {
    id: 'emp_maxim',
    name: 'Максим',
    role: 'Специалист (Аналитика / 2 монитора)',
    status: 'Работает за двумя мониторами в Чайхоне',
    color: '#2563eb',
    avatar: { hair: '#334155', shirt: '#2563eb', skin: '#f1c29b', pants: '#1e293b', skinId: 'classic' },
    roomId: 'floor1_suite',
    x: 400, y: 395,
    waypoints: [
      { roomId: 'floor1_suite', x: 400, y: 395 },
      { roomId: 'floor1_suite', x: 375, y: 395 }
    ]
  },
  {
    id: 'emp_evgenich',
    name: 'Александр (Евгенич)',
    role: 'Мастер кабинета «Гвозди»',
    status: 'Демонстрирует излом гвоздя на стенде',
    color: '#ea580c',
    avatar: { hair: '#475569', shirt: '#ea580c', skin: '#e6b891', pants: '#0f172a', skinId: 'classic' },
    roomId: 'floor1_nails',
    x: 325, y: 365,
    waypoints: [
      { roomId: 'floor1_nails', x: 325, y: 365 },
      { roomId: 'floor1_nails', x: 240, y: 230 }
    ]
  }
];

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // игнорируем переполнение/ограничения хранилища
  }
}

const canvas = document.getElementById('labCanvas');
const modalBackdrop = document.getElementById('modalBackdrop');
const modalContent = document.getElementById('modalContent');
const roomTitleEl = document.getElementById('roomTitle');
const roomSubtitleEl = document.getElementById('roomSubtitle');
const floorNameEl = document.getElementById('floorName');
const btnFloors = document.getElementById('btnFloors');
const btnExit = document.getElementById('btnExit');
const navControls = document.querySelector('header .nav-controls');

const renderer = new LabRenderer(canvas);
const badgeCtrl = createSpinningBadgeController();

function normalizeCustomEquipment(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    if (Array.isArray(raw.items)) return raw.items;
    if (Array.isArray(raw.customItems)) return raw.customItems;
    if (Array.isArray(raw.equipment)) return raw.equipment;
  }
  return [];
}

const rawDeleted = loadJson(STORAGE_KEYS.deleted, []);
let deletedIds = new Set(Array.isArray(rawDeleted) ? rawDeleted : []);
let customEquipment = normalizeCustomEquipment(loadJson(STORAGE_KEYS.editor, []));
let currentRoomId = 'floor1_corridor';
let hoveredItem = null;
let dragState = null;

function getAllEquipment() {
  const base = EQUIPMENT.filter((e) => !deletedIds.has(e.id));
  const extra = customEquipment.filter((e) => !deletedIds.has(e.id));
  return [...base, ...extra];
}

function getAllStaff() {
  const map = new Map();
  for (const s of [...STAFF, ...EXTRA_FLOOR1_STAFF]) {
    if (!deletedIds.has(s.id) && !map.has(s.id)) {
      map.set(s.id, { ...s, _targetIdx: 0 });
    }
  }
  return [...map.values()];
}

let staffRuntime = getAllStaff();

function syncDeletedStorage() {
  saveJson(STORAGE_KEYS.deleted, [...deletedIds]);
  saveJson(STORAGE_KEYS.editor, customEquipment);
}

function deleteSelectedOrItem(itemId) {
  const id = itemId || renderer.selectedId;
  if (!id) return false;
  deletedIds.add(id);
  customEquipment = customEquipment.filter((e) => e.id !== id);
  staffRuntime = staffRuntime.filter((s) => s.id !== id);
  if (renderer.selectedId === id) renderer.selectedId = null;
  if (hoveredItem && hoveredItem.id === id) hoveredItem = null;
  syncDeletedStorage();
  return true;
}

function restoreFloor1Defaults() {
  for (const id of [...deletedIds]) {
    if (!id.startsWith('custom_')) deletedIds.delete(id);
  }
  syncDeletedStorage();
  staffRuntime = getAllStaff();
}

function showToastModal(title, message, onConfirm = null, confirmLabel = 'Подтвердить') {
  modalContent.innerHTML = `
    <div class="modal-header">
      <div>
        <div class="modal-title">${title}</div>
      </div>
      <button type="button" id="mClose">✕</button>
    </div>
    <div class="modal-body">${message}</div>
    <div class="modal-actions">
      ${onConfirm ? `<button type="button" class="primary" id="mConfirm">${confirmLabel}</button>` : ''}
      <button type="button" id="mOk">${onConfirm ? 'Отмена' : 'Закрыть'}</button>
    </div>
  `;
  modalBackdrop.classList.add('open');
  const close = () => modalBackdrop.classList.remove('open');
  modalContent.querySelector('#mClose').onclick = close;
  modalContent.querySelector('#mOk').onclick = close;
  const confirmBtn = modalContent.querySelector('#mConfirm');
  if (confirmBtn) {
    confirmBtn.onclick = () => {
      close();
      onConfirm();
    };
  }
}

function syncHeaderUI() {
  const room = ALL_ROOMS[currentRoomId] || ALL_ROOMS.floor1_corridor;
  const floor = FLOORS.find((f) => f.id === room.floorId) || FLOORS[1];
  roomTitleEl.textContent = room.name;
  roomSubtitleEl.textContent = room.subtitle || '';
  floorNameEl.textContent = floor.name;

  if (!navControls) return;

  let cycleBtn = document.getElementById('btnSampleCycle');
  if (currentRoomId === 'press_hall') {
    if (!cycleBtn) {
      cycleBtn = document.createElement('button');
      cycleBtn.id = 'btnSampleCycle';
      cycleBtn.type = 'button';
      cycleBtn.textContent = '📋 Цикл пробы';
      cycleBtn.onclick = () => showToastModal(
        'Цикл пробы (Прессовый зал)',
        '1. Приёмка и описание керна<br>2. Распил, шлифовка и сушка/криокамера<br>3. Механические испытания и протокол'
      );
      navControls.insertBefore(cycleBtn, btnFloors);
    }
  } else if (cycleBtn) {
    cycleBtn.remove();
  }

  let profBtn = document.getElementById('profBtn');
  if (!profBtn) {
    profBtn = document.createElement('button');
    profBtn.id = 'profBtn';
    profBtn.type = 'button';
    profBtn.textContent = 'Я новый сотрудник';
    profBtn.onclick = () => {
      badgeCtrl.show('Добро пожаловать в компанию', 'Профиль на 1 этаже готов — можно исследовать кабинеты и оснащение.');
    };
    navControls.appendChild(profBtn);
  }

  let editBtn = document.getElementById('btnEditMode');
  if (!editBtn) {
    editBtn = document.createElement('button');
    editBtn.id = 'btnEditMode';
    editBtn.type = 'button';
    editBtn.onclick = () => {
      renderer.editMode = !renderer.editMode;
      editBtn.classList.toggle('primary', renderer.editMode);
      openEditorPanel();
    };
    navControls.appendChild(editBtn);
  }
  editBtn.textContent = renderer.editMode ? 'Редактор: ВКЛ' : 'Редактор / Удаление';
}

function fitRoomToView(room) {
  if (!room || !renderer) return;
  renderer.resetCamera();
  if (typeof renderer.zoom === 'number') {
    const baseW = room.width || 900;
    const baseH = room.height || 680;
    const targetScale = Math.min(1.15, Math.max(0.75, Math.min(920 / baseW, 620 / baseH)));
    renderer.zoom = Number(targetScale.toFixed(2));
  }
}

function setRoom(roomId) {
  if (!ALL_ROOMS[roomId]) return;
  currentRoomId = roomId;
  hoveredItem = null;
  renderer.selectedId = null;
  fitRoomToView(ALL_ROOMS[roomId]);
  syncHeaderUI();
}

function openEditorPanel() {
  const room = ALL_ROOMS[currentRoomId];
  const roomEq = getAllEquipment().filter((e) => e.roomId === currentRoomId);
  const selectedEq = roomEq.find((e) => e.id === renderer.selectedId) || null;

  modalContent.innerHTML = `
    <div class="modal-header">
      <div>
        <div class="modal-title">Окружение и каталог (${room.name})</div>
        <div class="modal-tag">Добавление и удаление объектов</div>
      </div>
      <button type="button" id="edClose">✕</button>
    </div>
    <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;">
      <div>
        <strong>Добавить из каталога:</strong>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
          ${FULL_CATALOG.slice(0, 8).map((item) => `
            <button type="button" class="cat-add" data-cat="${item.id}" style="font-size:12px;padding:5px 8px;">+ ${item.name}</button>
          `).join('')}
        </div>
      </div>
      <div>
        <strong>Выбранный объект:</strong>
        ${selectedEq
          ? `<div style="margin-top:4px;display:flex;align-items:center;justify-content:space-between;gap:8px;background:#0f172a;padding:8px 10px;border-radius:8px;border:1px solid #475569;">
               <span>${selectedEq.name} (${selectedEq.id})</span>
               <button type="button" id="edDeleteSelected" style="background:#991b1b;border-color:#ef4444;">Удалить</button>
             </div>`
          : `<div style="margin-top:4px;color:#94a3b8;font-size:12px;">Кликните по объекту на сцене, чтобы выбрать его для удаления.</div>`
        }
      </div>
      <div style="display:flex;justify-content:space-between;gap:8px;margin-top:4px;">
        <button type="button" id="edRestore">Восстановить удалённые</button>
        <button type="button" class="primary" id="edDone">Готово</button>
      </div>
    </div>
  `;
  modalBackdrop.classList.add('open');

  const close = () => modalBackdrop.classList.remove('open');
  modalContent.querySelector('#edClose').onclick = close;
  modalContent.querySelector('#edDone').onclick = close;

  modalContent.querySelectorAll('.cat-add').forEach((btn) => {
    btn.onclick = () => {
      const tpl = FULL_CATALOG.find((c) => c.id === btn.dataset.cat);
      if (!tpl) return;
      const newObj = {
        ...tpl,
        id: 'custom_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        roomId: currentRoomId,
        x: 240 + (customEquipment.length % 5) * 35,
        y: 260 + (customEquipment.length % 4) * 30,
        rot: 0
      };
      customEquipment.push(newObj);
      renderer.selectedId = newObj.id;
      syncDeletedStorage();
      openEditorPanel();
    };
  });

  const delBtn = modalContent.querySelector('#edDeleteSelected');
  if (delBtn && selectedEq) {
    delBtn.onclick = () => {
      deleteSelectedOrItem(selectedEq.id);
      openEditorPanel();
    };
  }

  modalContent.querySelector('#edRestore').onclick = () => {
    restoreFloor1Defaults();
    openEditorPanel();
  };
}

function openEquipmentModal(eq) {
  if (eq.minigame) {
    renderMiniGame(modalContent, { ...eq, gameType: eq.minigame }, () => modalBackdrop.classList.remove('open'));
    modalBackdrop.classList.add('open');
    return;
  }

  modalContent.innerHTML = `
    <div class="modal-header">
      <div>
        <div class="modal-title">${eq.name}</div>
        <div class="modal-tag">${eq.gost || 'Оборудование / Объект'}</div>
      </div>
      <button type="button" id="eqClose">✕</button>
    </div>
    <div class="modal-body">${eq.method || eq.desc || 'Лабораторный объект.'}</div>
    <div class="modal-actions">
      ${eq.interactive ? `<button type="button" class="primary" id="eqPlay">Запустить мини-игру</button>` : ''}
      <button type="button" id="eqDelete" style="background:#7f1d1d;border-color:#ef4444;">Удалить объект</button>
      <button type="button" id="eqOk">Закрыть</button>
    </div>
  `;
  modalBackdrop.classList.add('open');
  const close = () => modalBackdrop.classList.remove('open');
  modalContent.querySelector('#eqClose').onclick = close;
  modalContent.querySelector('#eqOk').onclick = close;

  const playBtn = modalContent.querySelector('#eqPlay');
  if (playBtn) {
    playBtn.onclick = () => renderMiniGame(modalContent, eq, close);
  }

  modalContent.querySelector('#eqDelete').onclick = () => {
    deleteSelectedOrItem(eq.id);
    close();
  };
}

function openStaffModal(npc) {
  modalContent.innerHTML = `
    <div class="modal-header">
      <div>
        <div class="modal-title">${npc.name}</div>
        <div class="modal-tag">${npc.role || 'Сотрудник'}</div>
      </div>
      <button type="button" id="stClose">✕</button>
    </div>
    <div class="modal-body">${npc.status || 'На рабочем месте.'}</div>
    <div class="modal-actions">
      <button type="button" id="stOk">Закрыть</button>
    </div>
  `;
  modalBackdrop.classList.add('open');
  const close = () => modalBackdrop.classList.remove('open');
  modalContent.querySelector('#stClose').onclick = close;
  modalContent.querySelector('#stOk').onclick = close;
}

function openFloor1SpotModal(spot) {
  if (spot.direct && spot.targetRoomId) {
    setRoom(spot.targetRoomId);
    return;
  }
  if (spot.minigame) {
    renderMiniGame(
      modalContent,
      {
        id: spot.id,
        name: spot.title,
        gameTitle: spot.title,
        gost: '1 этаж • Интерактивный стенд',
        gameType: spot.minigame
      },
      () => modalBackdrop.classList.remove('open')
    );
    modalBackdrop.classList.add('open');
    return;
  }

  const canEnter = spot.targetRoomId && ALL_ROOMS[spot.targetRoomId] && spot.targetRoomId !== currentRoomId;
  modalContent.innerHTML = `
    <div class="modal-header">
      <div>
        <div class="modal-title">${spot.title}</div>
        <div class="modal-tag">${spot.num || '1 этаж'}</div>
      </div>
      <button type="button" id="spClose">✕</button>
    </div>
    <div class="modal-body">${spot.desc || 'Помещение 1 этажа.'}</div>
    <div class="modal-actions">
      ${canEnter ? `<button type="button" class="primary" id="spEnter">Войти</button>` : ''}
      <button type="button" id="spOk">Закрыть</button>
    </div>
  `;
  modalBackdrop.classList.add('open');
  const close = () => modalBackdrop.classList.remove('open');
  modalContent.querySelector('#spClose').onclick = close;
  modalContent.querySelector('#spOk').onclick = close;
  const enterBtn = modalContent.querySelector('#spEnter');
  if (enterBtn) {
    enterBtn.onclick = () => {
      close();
      setRoom(spot.targetRoomId);
    };
  }
}

function openFloorsModal() {
  const room = ALL_ROOMS[currentRoomId];
  modalContent.innerHTML = `
    <div class="modal-header">
      <div class="modal-title">Этажи здания</div>
      <button type="button" id="flClose">✕</button>
    </div>
    <div class="route-list">
      ${FLOORS.map((f) => `
        <div class="route-item ${room.floorId === f.id ? 'active' : ''}" data-floor="${f.defaultRoom}">
          <div>
            <strong>${f.name}</strong>
            <div style="font-size:12px;color:#94a3b8;">${f.department}</div>
          </div>
          <span>→</span>
        </div>
      `).join('')}
    </div>
  `;
  modalBackdrop.classList.add('open');
  modalContent.querySelector('#flClose').onclick = () => modalBackdrop.classList.remove('open');
  modalContent.querySelectorAll('.route-item[data-floor]').forEach((el) => {
    el.onclick = () => {
      modalBackdrop.classList.remove('open');
      setRoom(el.dataset.floor);
    };
  });
}

function openExitsModal() {
  const room = ALL_ROOMS[currentRoomId];
  const exits = room.exits || [];
  modalContent.innerHTML = `
    <div class="modal-header">
      <div class="modal-title">Переходы из «${room.name}»</div>
      <button type="button" id="exClose">✕</button>
    </div>
    <div class="route-list">
      ${exits.map((ex) => `
        <div class="route-item" data-target="${ex.targetRoomId}">
          <div>
            <strong>${ex.label}</strong>
            <div style="font-size:12px;color:#94a3b8;">${ex.hint || ''}</div>
          </div>
          <span>→</span>
        </div>
      `).join('')}
    </div>
  `;
  modalBackdrop.classList.add('open');
  modalContent.querySelector('#exClose').onclick = () => modalBackdrop.classList.remove('open');
  modalContent.querySelectorAll('.route-item[data-target]').forEach((el) => {
    el.onclick = () => {
      modalBackdrop.classList.remove('open');
      setRoom(el.dataset.target);
    };
  });
}

function getCanvasCoords(e) {
  const rect = canvas.getBoundingClientRect();
  const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
  const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
  return { sx, sy };
}

function hitTestScene(sx, sy) {
  const room = ALL_ROOMS[currentRoomId];
  const roomStaff = staffRuntime.filter((s) => s.roomId === currentRoomId);
  for (let i = roomStaff.length - 1; i >= 0; i--) {
    const npc = roomStaff[i];
    const sp = renderer.worldToScreen(npc.x, npc.y, room, 0);
    if (Math.hypot(sx - sp.x, sy - (sp.y - 18)) <= 20) {
      return { kind: 'npc', data: npc };
    }
  }

  const roomEq = getAllEquipment().filter((e) => e.roomId === currentRoomId);
  for (let i = roomEq.length - 1; i >= 0; i--) {
    const eq = roomEq[i];
    const p0 = renderer.worldToScreen(eq.x, eq.y, room, 0);
    const p1 = renderer.worldToScreen(eq.x + eq.w, eq.y + eq.h, room, 0);
    const minX = Math.min(p0.x, p1.x) - 6;
    const maxX = Math.max(p0.x, p1.x) + 6;
    const minY = Math.min(p0.y, p1.y) - 18;
    const maxY = Math.max(p0.y, p1.y) + 8;
    if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY) {
      return { kind: 'eq', data: eq };
    }
  }

  const spotHit = renderer.hitTestFloor1Full3D(sx, sy, room);
  if (spotHit) return spotHit;

  return null;
}

canvas.addEventListener('mousemove', (e) => {
  const { sx, sy } = getCanvasCoords(e);
  if (dragState && renderer.editMode) {
    const room = ALL_ROOMS[currentRoomId];
    const wp = renderer.screenToWorld(sx, sy, room);
    dragState.eq.x = Math.round(wp.x - dragState.offsetX);
    dragState.eq.y = Math.round(wp.y - dragState.offsetY);
    return;
  }
  const hit = hitTestScene(sx, sy);
  hoveredItem = hit ? hit.data : null;
  canvas.style.cursor = hit ? 'pointer' : 'default';
});

canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || !renderer.editMode) return;
  const { sx, sy } = getCanvasCoords(e);
  const hit = hitTestScene(sx, sy);
  if (hit && hit.kind === 'eq') {
    renderer.selectedId = hit.data.id;
    const room = ALL_ROOMS[currentRoomId];
    const wp = renderer.screenToWorld(sx, sy, room);
    dragState = { eq: hit.data, offsetX: wp.x - hit.data.x, offsetY: wp.y - hit.data.y };
  }
});

window.addEventListener('mouseup', () => {
  if (dragState) {
    dragState = null;
    syncDeletedStorage();
  }
});

canvas.addEventListener('click', (e) => {
  if (e.button !== 0 || dragState) return;
  const { sx, sy } = getCanvasCoords(e);
  const hit = hitTestScene(sx, sy);
  if (!hit) {
    renderer.selectedId = null;
    return;
  }

  if (renderer.editMode) {
    renderer.selectedId = hit.data.id;
    return;
  }

  if (hit.kind === 'npc') openStaffModal(hit.data);
  else if (hit.kind === 'eq') openEquipmentModal(hit.data);
  else if (hit.kind === 'spot3d') openFloor1SpotModal(hit.data);
});

window.addEventListener('keydown', (e) => {
  if ((e.key === 'Delete' || e.key === 'Backspace') && renderer.editMode && renderer.selectedId) {
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    e.preventDefault();
    deleteSelectedOrItem(renderer.selectedId);
  }
});

btnFloors.onclick = openFloorsModal;
btnExit.onclick = openExitsModal;
modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) modalBackdrop.classList.remove('open');
});

function updateStaff(dt) {
  for (const npc of staffRuntime) {
    if (npc.roomId !== currentRoomId) continue;
    const wps = npc.waypoints || [];
    if (!wps.length) continue;
    const target = wps[npc._targetIdx % wps.length];
    if (!target || target.roomId !== npc.roomId) continue;
    const dx = target.x - npc.x;
    const dy = target.y - npc.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      npc._targetIdx = (npc._targetIdx + 1) % wps.length;
      npc._working = true;
    } else {
      npc._working = false;
      const step = Math.min(dist, 36 * dt);
      npc.x += (dx / dist) * step;
      npc.y += (dy / dist) * step;
    }
  }
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  updateStaff(dt);
  const room = ALL_ROOMS[currentRoomId] || ALL_ROOMS.floor1_corridor;
  const roomEq = getAllEquipment().filter((e) => e.roomId === currentRoomId);
  const roomStaff = staffRuntime.filter((s) => s.roomId === currentRoomId);
  renderer.render(room, roomEq, roomStaff, hoveredItem);
  requestAnimationFrame(loop);
}

setRoom('floor1_corridor');
requestAnimationFrame(loop);



