import { FLOORS, ROOMS } from './config/building.js';
import { EQUIPMENT } from './config/equipment.js';
import { STAFF } from './config/staff.js';
import { LabRenderer } from './render/LabRenderer.js';
import { renderMiniGame } from './minigames/MiniGames.js';
import { mountSkillGame } from './minigames/SkillGames.js';
import { escapeHtml } from './ui/safeHtml.js';

const canvas = document.getElementById('labCanvas');
const renderer = new LabRenderer(canvas);
const backdrop = document.getElementById('modalBackdrop');
const modalContent = document.getElementById('modalContent');

let currentFloorId = 'basement';
let currentRoomId = 'press_hall';
let hoveredItem = null;

const STORAGE_KEY = 'labtwin_editor_state_v1';

// ==================== VISUAL LAYOUT EDITOR STATE ====================
let editMode = false;
let edTool = 'eq'; // 'eq' | 'wall' | 'door'
let selectedEq = null;
let selectedWallIdx = -1;
let selectedDoor = null; // { list: 'doors' | 'rollerDoors', index: number }
let selectedStaff = null;
let routeDrawingMode = false;
let dragAction = null; // 'move' | 'resize' | 'wall_p1' | 'wall_p2' | 'wall_move' | 'door_move' | 'npc_move' | 'wp_move'
let dragWpIndex = -1;
let dragOffset = { x: 0, y: 0 };
const SNAP = 4;

// ==================== MOBILE & TOUCH ADAPTATION STYLES ====================
const mobileStyle = document.createElement('style');
mobileStyle.id = 'labtwin-mobile-style';
mobileStyle.textContent = `
  html, body {
    overscroll-behavior: none;
    -webkit-tap-highlight-color: transparent;
  }
  #labCanvas, #mgCanvas {
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }
  #modalBackdrop {
    padding: 12px;
    box-sizing: border-box;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
  }
  #modalContent {
    max-height: calc(100dvh - 24px);
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    box-sizing: border-box;
  }
  #modalContent button,
  .editor-bar button {
    min-height: 36px;
    touch-action: manipulation;
  }
    @media (max-width: 768px) {
    .editor-bar {
      padding: 3px 6px !important;
      gap: 3px !important;
      max-width: 96vw !important;
      font-size: 10px !important;
    }
    .editor-bar button {
      padding: 3px 6px !important;
      font-size: 10px !important;
      min-height: 26px !important;
    }#edInfo {
      max-width: 100% !important;
      width: 100%;
      font-size: 11px !important;
    }
    #modalContent {
      width: 100% !important;
      max-width: 96vw !important;
      padding: 12px !important;
      font-size: 13px;
    }
    .modal-actions {
      flex-wrap: wrap !important;
    }
    .modal-actions button {
      flex: 1 1 120px;
    }
  }
`;
if (!document.getElementById('labtwin-mobile-style')) {
  document.head.appendChild(mobileStyle);
}
const editorBar = document.createElement('div');
editorBar.className = 'editor-bar';
editorBar.style.cssText = 'position:fixed;top:56px;left:12px;transform:none;z-index:900;background:rgba(15,23,42,0.92);border:1px solid rgba(56,189,248,0.65);border-radius:8px;padding:4px 8px;display:flex;gap:4px;flex-wrap:wrap;align-items:center;max-width:96vw;font-family:sans-serif;font-size:10.5px;color:#f8fafc;box-shadow:0 6px 18px rgba(0,0,0,0.35);';
editorBar.innerHTML = `
  <button id="edToggle" style="background:#0284c7;color:#fff;border:none;border-radius:5px;padding:3px 7px;font-size:10.5px;font-weight:700;cursor:pointer;line-height:1.2;">🛠 Редактор: ВЫКЛ</button>
  <button id="edModeEq" style="display:none;background:#1e293b;color:#e2e8f0;border:1px solid #475569;border-radius:6px;padding:5px 8px;cursor:pointer;">Приборы/Люди</button>
  <button id="edModeWall" style="display:none;background:#1e293b;color:#e2e8f0;border:1px solid #475569;border-radius:6px;padding:5px 8px;cursor:pointer;">Стены</button>
  <button id="edModeDoor" style="display:none;background:#1e293b;color:#e2e8f0;border:1px solid #475569;border-radius:6px;padding:5px 8px;cursor:pointer;">Двери/Роллеты</button>
  <button id="edRouteBtn" style="display:none;background:#166534;color:#fff;border:1px solid #22c55e;border-radius:6px;padding:5px 8px;cursor:pointer;">📍 Маршрут</button>
  <button id="edClearRoute" style="display:none;background:#334155;color:#e2e8f0;border:1px solid #475569;border-radius:6px;padding:5px 8px;cursor:pointer;">✕ Сброс точек</button>
  <button id="edAddStaff" style="display:none;background:#0f766e;color:#fff;border:none;border-radius:6px;padding:5px 8px;cursor:pointer;">+ Сотрудник</button>
  <button id="edAddWall" style="display:none;background:#0369a1;color:#fff;border:none;border-radius:6px;padding:5px 8px;cursor:pointer;">+ Стена</button>
  <button id="edWallThickMinus" style="display:none;background:#334155;color:#fff;border:1px solid #475569;border-radius:6px;padding:5px 8px;cursor:pointer;">Ширина -</button>
  <button id="edWallThickPlus" style="display:none;background:#334155;color:#fff;border:1px solid #475569;border-radius:6px;padding:5px 8px;cursor:pointer;">Ширина +</button>
  <button id="edPlanBack" style="display:none;background:#334155;color:#fff;border:1px solid #475569;border-radius:6px;padding:5px 8px;cursor:pointer;">⬇ На задний план</button>
  <button id="edPlanFront" style="display:none;background:#334155;color:#fff;border:1px solid #475569;border-radius:6px;padding:5px 8px;cursor:pointer;">⬆ На передний план</button>
  <button id="edAddDoor" style="display:none;background:#0369a1;color:#fff;border:none;border-radius:6px;padding:5px 8px;cursor:pointer;">+ Дверь</button>
  <button id="edAddRoller" style="display:none;background:#0369a1;color:#fff;border:none;border-radius:6px;padding:5px 8px;cursor:pointer;">+ Роллета</button>
  <button id="edRotateDoor" style="display:none;background:#334155;color:#fff;border:1px solid #475569;border-radius:6px;padding:5px 8px;cursor:pointer;">↻ Развернуть дверь/рол.</button>
  <button id="edDelete" style="display:none;background:#991b1b;color:#fff;border:none;border-radius:6px;padding:5px 8px;cursor:pointer;">🗑 Удалить</button>
  <span id="edInfo" style="color:#94a3b8;display:none;max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Тяни маркер сотрудника · «📍 Маршрут» = клики по карте</span>
  <button id="edRotate" style="display:none;background:#334155;color:#fff;border:1px solid #475569;border-radius:6px;padding:6px 10px;cursor:pointer;">↻ Повернуть (90°)</button>
  <button id="edExport" style="display:none;background:#16a34a;color:#fff;border:none;border-radius:6px;padding:6px 10px;font-weight:700;cursor:pointer;">📋 Код для файлов</button>
`;
document.body.appendChild(editorBar);

const edToggle = editorBar.querySelector('#edToggle');
const edModeEq = editorBar.querySelector('#edModeEq');
const edModeWall = editorBar.querySelector('#edModeWall');
const edModeDoor = editorBar.querySelector('#edModeDoor');
const edRouteBtn = editorBar.querySelector('#edRouteBtn');
const edClearRoute = editorBar.querySelector('#edClearRoute');
const edAddStaff = editorBar.querySelector('#edAddStaff');
const edAddWall = editorBar.querySelector('#edAddWall');
const edWallThickMinus = editorBar.querySelector('#edWallThickMinus');
const edWallThickPlus = editorBar.querySelector('#edWallThickPlus');
const edPlanBack = editorBar.querySelector('#edPlanBack');
const edPlanFront = editorBar.querySelector('#edPlanFront');
const edAddDoor = editorBar.querySelector('#edAddDoor');
const edAddRoller = editorBar.querySelector('#edAddRoller');
const edRotateDoor = editorBar.querySelector('#edRotateDoor');
const edDelete = editorBar.querySelector('#edDelete');
const edInfo = editorBar.querySelector('#edInfo');
const edRotate = editorBar.querySelector('#edRotate');
const edExport = editorBar.querySelector('#edExport');

const npcState = STAFF.map((s) => ({
  ...s,
  avatar: { ...(s.avatar || { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' }) },
  waypoints: Array.isArray(s.waypoints) && s.waypoints.length ? s.waypoints.map((w) => ({ ...w })) : [{ roomId: s.roomId, x: s.x, y: s.y }],
  wpIndex: 0,
  waitTimer: Math.random() * 120
}));

function saveEditorState() {
  try {
    const roomsSnapshot = {};
    for (const [rId, r] of Object.entries(ROOMS)) {
      roomsSnapshot[rId] = {
        walls: (r.walls || []).map((w) => ({ ...w })),
        doors: (r.doors || []).map(({ _open, ...rest }) => ({ ...rest })),
        rollerDoors: (r.rollerDoors || []).map((d) => ({ ...d }))
      };
    }
    const eqSnapshot = EQUIPMENT.map((e) => ({
      id: e.id,
      roomId: e.roomId,
      x: e.x,
      y: e.y,
      w: e.w,
      h: e.h,
      rot: e.rot || 0,
      depthBias: e.depthBias || 0
    }));
    const staffSnapshot = npcState.map((n) => ({
      id: n.id,
      name: n.name,
      role: n.role,
      status: n.status,
      color: n.color,
      roomId: n.roomId,
      x: n.x,
      y: n.y,
      avatar: { ...n.avatar },
      waypoints: (n.waypoints || []).map((w) => ({ ...w }))
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ rooms: roomsSnapshot, equipment: eqSnapshot, staff: staffSnapshot }));
  } catch (_) {}
}

function loadEditorState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.rooms) {
      for (const [rId, rData] of Object.entries(saved.rooms)) {
        if (!ROOMS[rId]) continue;
        if (Array.isArray(rData.walls)) ROOMS[rId].walls = rData.walls;
        if (Array.isArray(rData.doors)) ROOMS[rId].doors = rData.doors;
        if (Array.isArray(rData.rollerDoors)) ROOMS[rId].rollerDoors = rData.rollerDoors;
      }
    }
    if (Array.isArray(saved.equipment)) {
      for (const item of saved.equipment) {
        const target = EQUIPMENT.find((e) => e.id === item.id && e.roomId === item.roomId);
        if (target) {
          target.x = item.x;
          target.y = item.y;
          target.w = item.w;
          target.h = item.h;
          target.rot = item.rot || 0;
          target.depthBias = item.depthBias || 0;
        }
      }
    }
    if (Array.isArray(saved.staff) && saved.staff.length) {
      npcState.length = 0;
      for (const s of saved.staff) {
        npcState.push({
          ...s,
          avatar: { ...(s.avatar || { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' }) },
          waypoints: Array.isArray(s.waypoints) && s.waypoints.length ? s.waypoints.map((w) => ({ ...w })) : [{ roomId: s.roomId, x: s.x, y: s.y }],
          wpIndex: 0,
          waitTimer: Math.random() * 120
        });
      }
    }
  } catch (_) {}
}

loadEditorState();

function openStaffEditorModal(npc) {
  const av = npc.avatar || { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' };
  const presets = [
    { label: 'Спецовка синяя', shirt: '#0284c7', pants: '#1e293b' },
    { label: 'Спецовка зелёная', shirt: '#16a34a', pants: '#0f172a' },
    { label: 'Спецовка оранжевая', shirt: '#ea580c', pants: '#1c1917' },
    { label: 'Спецовка фиолетовая', shirt: '#9333ea', pants: '#0f172a' }
  ];
  const presetHtml = presets
    .map(
      (p, idx) =>
        `<button type="button" data-preset="${idx}" style="background:${p.shirt};color:#fff;border:1px solid rgba(255,255,255,0.3);border-radius:6px;padding:5px 8px;font-size:11px;cursor:pointer;">${p.label}</button>`
    )
    .join('');

  openModal(`
    <div class="modal-header">
      <div>
        <div class="modal-title">Сотрудник: ${escapeHtml(npc.name)}</div>
        <div class="modal-tag">Профиль и спецодежда · Маршрут задаётся прямо на карте</div>
      </div>
      <button id="mClose">✕</button>
    </div>
    <div class="modal-body" style="display:flex;flex-direction:column;gap:9px;">
      <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">
        <span>Имя сотрудника</span>
        <input id="stName" type="text" value="${escapeHtml(npc.name)}" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:6px 8px;" />
      </label>
      <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">
        <span>Должность / специализация</span>
        <input id="stRole" type="text" value="${escapeHtml(npc.role || '')}" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:6px 8px;" />
      </label>
      <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">
        <span>Текущая задача</span>
        <input id="stStatus" type="text" value="${escapeHtml(npc.status || '')}" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:6px 8px;" />
      </label>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">${presetHtml}</div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:12px;">
        <label style="display:flex;flex-direction:column;gap:4px;">
          <span>Спецодежда</span>
          <input id="stShirt" type="color" value="${av.shirt}" style="width:100%;height:30px;background:none;border:none;cursor:pointer;" />
        </label>
        <label style="display:flex;flex-direction:column;gap:4px;">
          <span>Брюки</span>
          <input id="stPants" type="color" value="${av.pants}" style="width:100%;height:30px;background:none;border:none;cursor:pointer;" />
        </label>
        <label style="display:flex;flex-direction:column;gap:4px;">
          <span>Волосы</span>
          <input id="stHair" type="color" value="${av.hair}" style="width:100%;height:30px;background:none;border:none;cursor:pointer;" />
        </label>
      </div>
    </div>
    <div class="modal-actions">
      <button id="mDrawRoute">📍 Проложить маршрут на карте</button>
      <button class="primary" id="mSaveStaff">Сохранить</button>
    </div>
  `);

  modalContent.querySelector('#mClose').onclick = closeModal;
  modalContent.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.onclick = () => {
      const p = presets[Number(btn.dataset.preset)];
      if (!p) return;
      modalContent.querySelector('#stShirt').value = p.shirt;
      modalContent.querySelector('#stPants').value = p.pants;
    };
  });

  const applyForm = () => {
    const newName = modalContent.querySelector('#stName').value.trim();
    if (newName) npc.name = newName;
    npc.role = modalContent.querySelector('#stRole').value.trim() || npc.role;
    npc.status = modalContent.querySelector('#stStatus').value.trim() || npc.status;
    av.shirt = modalContent.querySelector('#stShirt').value;
    av.pants = modalContent.querySelector('#stPants').value;
    av.hair = modalContent.querySelector('#stHair').value;
    npc.color = av.shirt;
    selectedStaff = npc;
    saveEditorState();
  };

  modalContent.querySelector('#mSaveStaff').onclick = () => {
    applyForm();
    closeModal();
  };

  modalContent.querySelector('#mDrawRoute').onclick = () => {
    applyForm();
    closeModal();
    setRouteDrawingMode(true);
  };
}

function setRouteDrawingMode(active) {
  if (!selectedStaff && npcState.length) {
    selectedStaff = npcState.find((n) => n.roomId === currentRoomId) || npcState[0];
  }
  if (!selectedStaff) return;
  routeDrawingMode = Boolean(active);
  if (routeDrawingMode) {
    selectedStaff.roomId = currentRoomId;
    if (!Array.isArray(selectedStaff.waypoints) || !selectedStaff.waypoints.length) {
      selectedStaff.waypoints = [{ roomId: currentRoomId, x: selectedStaff.x, y: selectedStaff.y }];
    }
    edRouteBtn.textContent = '✔ Готово';
    edRouteBtn.style.background = '#16a34a';
  } else {
    edRouteBtn.textContent = '📍 Маршрут';
    edRouteBtn.style.background = '#166534';
    selectedStaff.wpIndex = 0;
    saveEditorState();
  }
  renderer.routeEditStaff = selectedStaff;
  updateEdInfo();
}

edRouteBtn.onclick = () => setRouteDrawingMode(!routeDrawingMode);

edClearRoute.onclick = () => {
  if (!selectedStaff) return;
  selectedStaff.waypoints = [{ roomId: currentRoomId, x: selectedStaff.x, y: selectedStaff.y }];
  selectedStaff.wpIndex = 0;
  renderer.routeEditStaff = selectedStaff;
  saveEditorState();
  updateEdInfo();
};

edAddStaff.onclick = () => {
  const room = ROOMS[currentRoomId];
  if (!room) return;
  const idx = npcState.length + 1;
  const startX = Math.min((room.width || 800) - 80, 260 + ((idx * 48) % 420));
  const startY = 495;
  const newNpc = {
    id: `emp_custom_${Date.now()}`,
    name: `Сотрудник ${idx}`,
    role: 'Специалист лаборатории геотехники',
    status: 'Работает в зоне пробоподготовки и испытаний',
    color: '#0284c7',
    avatar: { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' },
    roomId: currentRoomId,
    x: startX,
    y: startY,
    waypoints: [{ roomId: currentRoomId, x: startX, y: startY }],
    wpIndex: 0,
    waitTimer: 20
  };
  npcState.push(newNpc);
  selectedStaff = newNpc;
  renderer.routeEditStaff = newNpc;
  saveEditorState();
  openStaffEditorModal(newNpc);
};

function syncRendererEditorState() {
  renderer.selectedId = edTool === 'eq' && selectedEq ? selectedEq.id : null;
  renderer.selectedWallIndex = edTool === 'wall' ? selectedWallIdx : -1;
  renderer.selectedDoor = edTool === 'door' ? selectedDoor : null;
  renderer.routeEditStaff = editMode ? selectedStaff : null;
}

function setEditorTool(tool) {
  edTool = tool;
  const activeStyle = 'background:#38bdf8;color:#0f172a;border:1px solid #7dd3fc;border-radius:6px;padding:5px 8px;font-weight:700;cursor:pointer;';
  const idleStyle = 'background:#1e293b;color:#e2e8f0;border:1px solid #475569;border-radius:6px;padding:5px 8px;cursor:pointer;';
  edModeEq.style.cssText = (tool === 'eq' ? activeStyle : idleStyle) + (editMode ? ';display:inline-block;' : ';display:none;');
  edModeWall.style.cssText = (tool === 'wall' ? activeStyle : idleStyle) + (editMode ? ';display:inline-block;' : ';display:none;');
  edModeDoor.style.cssText = (tool === 'door' ? activeStyle : idleStyle) + (editMode ? ';display:inline-block;' : ';display:none;');

  edRouteBtn.style.display = editMode && tool === 'eq' ? 'inline-block' : 'none';
  edClearRoute.style.display = editMode && tool === 'eq' && selectedStaff ? 'inline-block' : 'none';
  edAddStaff.style.display = editMode ? 'inline-block' : 'none';
  edAddWall.style.display = editMode && tool === 'wall' ? 'inline-block' : 'none';
  edWallThickMinus.style.display = editMode && tool === 'wall' ? 'inline-block' : 'none';
  edWallThickPlus.style.display = editMode && tool === 'wall' ? 'inline-block' : 'none';
  edPlanBack.style.display = editMode && (tool === 'wall' || tool === 'eq') ? 'inline-block' : 'none';
  edPlanFront.style.display = editMode && (tool === 'wall' || tool === 'eq') ? 'inline-block' : 'none';
  edAddDoor.style.display = editMode && tool === 'door' ? 'inline-block' : 'none';
  edAddRoller.style.display = editMode && tool === 'door' ? 'inline-block' : 'none';
  edRotateDoor.style.display = editMode && tool === 'door' ? 'inline-block' : 'none';
  edDelete.style.display = editMode && (tool === 'wall' || tool === 'door') ? 'inline-block' : 'none';
  edRotate.style.display = editMode && tool === 'eq' ? 'inline-block' : 'none';

  syncRendererEditorState();
  updateEdInfo();
}

function toggleEditMode(force) {
  const wantEdit = typeof force === 'boolean' ? force : !editMode;
  // Редактор и режим игры несовместимы: вход в редактор сначала выключает игру за персонажа.
  if (wantEdit && typeof window.__isPlayModeActive === 'function' && window.__isPlayModeActive()) {
    if (typeof window.__exitPlayMode === 'function') window.__exitPlayMode();
  }
  editMode = wantEdit;
  renderer.editMode = editMode;
  if (!editMode) {
    selectedEq = null;
    selectedWallIdx = -1;
    selectedDoor = null;
    routeDrawingMode = false;
    edRouteBtn.textContent = '📍 Маршрут';
    edRouteBtn.style.background = '#166534';
    dragAction = null;
    if (renderer) { renderer.viewMode = 'iso'; renderer.resetCamera(); }
    saveEditorState();
  } else if (!selectedStaff) {
    selectedStaff = npcState.find((n) => n.roomId === currentRoomId) || npcState[0] || null;
  }
  edToggle.textContent = editMode ? '🛠 Редактор: ВКЛ' : '🛠 Редактор: ВЫКЛ';
  edToggle.style.background = editMode ? '#f59e0b' : '#0284c7';
  edToggle.style.color = editMode ? '#0f172a' : '#fff';
  edInfo.style.display = editMode ? 'inline' : 'none';
  edExport.style.display = editMode ? 'inline-block' : 'none';
  setEditorTool(edTool);
}

edToggle.onclick = () => toggleEditMode();
edModeEq.onclick = () => setEditorTool('eq');
edModeWall.onclick = () => setEditorTool('wall');
edModeDoor.onclick = () => setEditorTool('door');

edAddWall.onclick = () => {
  const room = ROOMS[currentRoomId];
  if (!room) return;
  room.walls = room.walls || [];
  room.walls.push({ x1: 320, y1: 360, x2: 520, y2: 360, thickness: 7, depthBias: 0 });
  selectedWallIdx = room.walls.length - 1;
  syncRendererEditorState();
  updateEdInfo();
  saveEditorState();
};

edWallThickMinus.onclick = () => {
  const room = ROOMS[currentRoomId];
  const w = room && room.walls && room.walls[selectedWallIdx];
  if (!w) return;
  w.thickness = Math.max(3, (w.thickness || 7) - 2);
  updateEdInfo();
  saveEditorState();
};

edWallThickPlus.onclick = () => {
  const room = ROOMS[currentRoomId];
  const w = room && room.walls && room.walls[selectedWallIdx];
  if (!w) return;
  w.thickness = Math.min(36, (w.thickness || 7) + 2);
  updateEdInfo();
  saveEditorState();
};

edPlanBack.onclick = () => {
  const room = ROOMS[currentRoomId];
  if (edTool === 'wall' && room && room.walls && room.walls[selectedWallIdx]) {
    const w = room.walls[selectedWallIdx];
    w.depthBias = (w.depthBias || 0) - 25;
  } else if (edTool === 'eq' && selectedEq) {
    selectedEq.depthBias = (selectedEq.depthBias || 0) - 25;
  }
  updateEdInfo();
  saveEditorState();
};

edPlanFront.onclick = () => {
  const room = ROOMS[currentRoomId];
  if (edTool === 'wall' && room && room.walls && room.walls[selectedWallIdx]) {
    const w = room.walls[selectedWallIdx];
    w.depthBias = (w.depthBias || 0) + 25;
  } else if (edTool === 'eq' && selectedEq) {
    selectedEq.depthBias = (selectedEq.depthBias || 0) + 25;
  }
  updateEdInfo();
  saveEditorState();
};

edAddDoor.onclick = () => {
  const room = ROOMS[currentRoomId];
  if (!room) return;
  room.doors = room.doors || [];
  room.doors.push({ x: 300, y: 356, w: 48, h: 8, color: '#94a3b8' });
  selectedDoor = { list: 'doors', index: room.doors.length - 1 };
  syncRendererEditorState();
  updateEdInfo();
  saveEditorState();
};

edAddRoller.onclick = () => {
  const room = ROOMS[currentRoomId];
  if (!room) return;
  room.rollerDoors = room.rollerDoors || [];
  room.rollerDoors.push({ x: 1152, y: 196, w: 8, h: 116 });
  selectedDoor = { list: 'rollerDoors', index: room.rollerDoors.length - 1 };
  syncRendererEditorState();
  updateEdInfo();
  saveEditorState();
};

edRotateDoor.onclick = () => {
  const room = ROOMS[currentRoomId];
  if (!room || !selectedDoor) return;
  const arr = room[selectedDoor.list];
  const d = arr && arr[selectedDoor.index];
  if (!d) return;
  const oldW = d.w;
  d.w = d.h;
  d.h = oldW;
  updateEdInfo();
  saveEditorState();
};

edDelete.onclick = () => {
  const room = ROOMS[currentRoomId];
  if (!room) return;
  if (edTool === 'wall' && selectedWallIdx >= 0 && room.walls && room.walls[selectedWallIdx]) {
    room.walls.splice(selectedWallIdx, 1);
    selectedWallIdx = -1;
  } else if (edTool === 'door' && selectedDoor) {
    const arr = room[selectedDoor.list];
    if (arr && arr[selectedDoor.index]) {
      arr.splice(selectedDoor.index, 1);
    }
    selectedDoor = null;
  }
  syncRendererEditorState();
  updateEdInfo();
  saveEditorState();
};

window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)) return;
  // В режиме игры клавиша E — это «взаимодействовать», а не переключатель редактора.
  if (typeof window.__isPlayModeActive === 'function' && window.__isPlayModeActive()) return;
  // Не переключаем редактор, пока открыто модальное окно или бейдж достижения.
  const backdropEl = document.getElementById('modalBackdrop');
  const badgeEl = document.getElementById('spinningBadgeOverlay');
  if ((backdropEl && backdropEl.classList.contains('open')) || (badgeEl && badgeEl.style.display !== 'none' && badgeEl.style.display !== '')) return;
  if (e.key === 'Escape' && editMode) { toggleEditMode(false); return; }
  if (e.key === 'e' || e.key === 'E' || e.key === 'у' || e.key === 'У') toggleEditMode();
  if ((e.key === 'q' || e.key === 'Q' || e.key === 'й' || e.key === 'Й') && editMode && edTool === 'eq' && selectedEq) {
    rotateSelected();
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && editMode && (edTool === 'wall' || edTool === 'door')) {
    edDelete.click();
  }
});

function rotateSelected() {
  if (!selectedEq) return;
  selectedEq.rot = ((selectedEq.rot || 0) + 90) % 360;
  const oldW = selectedEq.w;
  selectedEq.w = selectedEq.h;
  selectedEq.h = oldW;
  updateEdInfo();
  saveEditorState();
}

function updateEdInfo() {
  if (routeDrawingMode && selectedStaff) {
    const cnt = (selectedStaff.waypoints || []).filter((w) => w.roomId === currentRoomId).length;
    edInfo.textContent = `Маршрут (${selectedStaff.name}): кликай по карте (${cnt} точек), «✔ Готово»`;
    return;
  }
  if (edTool === 'wall') {
    const room = ROOMS[currentRoomId];
    const w = room && room.walls && room.walls[selectedWallIdx];
    edInfo.textContent = w
      ? `Стена #${selectedWallIdx}: толщ=${w.thickness || 7}, план=${w.depthBias || 0}`
      : 'Стены: кликни стену · автосохранение ВКЛ';
    return;
  }
  if (edTool === 'door') {
    const room = ROOMS[currentRoomId];
    const d = room && selectedDoor && room[selectedDoor.list] && room[selectedDoor.list][selectedDoor.index];
    edInfo.textContent = d
      ? `${selectedDoor.list === 'rollerDoors' ? 'Роллета' : 'Дверь'}: x=${d.x}, y=${d.y}, w=${d.w}, h=${d.h}`
      : 'Двери/Роллеты: кликни элемент · автосохранение ВКЛ';
    return;
  }
  if (selectedStaff) {
    edInfo.textContent = `Маркер ${selectedStaff.name}: тяни или нажми «📍 Маршрут»`;
    return;
  }
  if (!selectedEq) {
    edInfo.textContent = 'Тяни сотрудника как маркер · «📍 Маршрут» = клики';
    return;
  }
  edInfo.textContent = `${selectedEq.name}: x=${selectedEq.x}, y=${selectedEq.y}, план=${selectedEq.depthBias || 0}`;
}

edRotate.onclick = rotateSelected;

edExport.onclick = () => {
  const room = ROOMS[currentRoomId] || {};
  const eqLines = EQUIPMENT.filter((e) => e.roomId === currentRoomId).map(
    (e) => `  { id: '${e.id}', name: '${e.name}', x: ${e.x}, y: ${e.y}, w: ${e.w}, h: ${e.h}, rot: ${e.rot || 0}${e.depthBias ? `, depthBias: ${e.depthBias}` : ''} },`
  );
  const wallsJson = JSON.stringify(room.walls || [], null, 2);
  const doorsJson = JSON.stringify(room.doors || [], null, 2);
  const rollersJson = JSON.stringify(room.rollerDoors || [], null, 2);

  const dump = [
    `// Координаты оборудования для ${currentRoomId}:`,
    ...eqLines,
    ``,
    `// walls для ${currentRoomId} (src/config/building.js):`,
    `walls: ${wallsJson},`,
    `doors: ${doorsJson},`,
    `rollerDoors: ${rollersJson},`
  ].join('\n');

  navigator.clipboard?.writeText(dump);
  openModal(`
    <div class="modal-header">
      <div>
        <div class="modal-title">Код для постоянного сохранения (${currentRoomId})</div>
        <div class="modal-tag">Локально уже сохранено автоматически • Скопировано в буфер</div>
      </div>
      <button id="mClose">✕</button>
    </div>
    <textarea readonly style="width:100%;height:260px;background:#0f172a;color:#38bdf8;border:1px solid #334155;border-radius:8px;padding:10px;font-family:monospace;font-size:12px;">${escapeHtml(dump)}</textarea>
  `);
  modalContent.querySelector('#mClose').onclick = closeModal;
};

function setRoom(roomId) {
  const room = ROOMS[roomId];
  if (!room) return;
  currentRoomId = roomId;
  currentFloorId = room.floorId;
  const floor = FLOORS.find((f) => f.id === currentFloorId);

  document.getElementById('roomTitle').textContent = room.name;
  document.getElementById('roomSubtitle').textContent = room.subtitle;
  document.getElementById('floorName').textContent = floor ? floor.name : '';
  selectedWallIdx = -1;
  selectedDoor = null;
  if (editMode) {
    selectedStaff = npcState.find((n) => n.roomId === currentRoomId) || selectedStaff;
  }
  syncRendererEditorState();
  closeModal();
}

// === STAFF AVATAR LIVE PREVIEW IN EDITOR START ===
(function attachStaffAvatarLivePreview() {
  if (window.__staffAvatarLivePreviewAttached) return;
  window.__staffAvatarLivePreviewAttached = true;

  const origOpenModal = openModal;
  openModal = function patchedOpenModal(html) {
    origOpenModal(html);
    const shirtInp = modalContent.querySelector('#stShirt');
    const pantsInp = modalContent.querySelector('#stPants');
    const hairInp = modalContent.querySelector('#stHair');
    const nameInp = modalContent.querySelector('#stName');
    if (!shirtInp || !pantsInp || !hairInp) return;

    let pvCanvas = modalContent.querySelector('#stAvatarPreviewCanvas');
    if (!pvCanvas) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;align-items:center;gap:12px;background:#0f172a;border:1px solid #334155;border-radius:8px;padding:8px 10px;';
      pvCanvas = document.createElement('canvas');
      pvCanvas.id = 'stAvatarPreviewCanvas';
      pvCanvas.width = 92;
      pvCanvas.height = 104;
      pvCanvas.style.cssText = 'width:92px;height:104px;border-radius:6px;background:#1e293b;border:1px solid #475569;flex-shrink:0;';
      const infoBox = document.createElement('div');
      infoBox.style.cssText = 'font-size:11.5px;color:#cbd5e1;line-height:1.45;';
      infoBox.innerHTML = '<div style="font-weight:700;color:#38bdf8;margin-bottom:2px;">Предпросмотр аватара</div><div>Меняй форму, брюки и волосы — силуэт и детали обновляются в реальном времени.</div>';
      wrap.appendChild(pvCanvas);
      wrap.appendChild(infoBox);
      const bodyEl = modalContent.querySelector('.modal-body');
      if (bodyEl) bodyEl.insertBefore(wrap, bodyEl.firstChild);
    }

    const drawPreview = () => {
      const pctx = pvCanvas.getContext('2d');
      if (!pctx) return;
      pctx.clearRect(0, 0, pvCanvas.width, pvCanvas.height);
      const av = {
        shirt: shirtInp.value || '#0284c7',
        pants: pantsInp.value || '#0f172a',
        hair: hairInp.value || '#1e293b',
        skin: '#f1c29b'
      };
      const lbl = (nameInp && nameInp.value.trim()) ? nameInp.value.trim() : 'Сотрудник';
      if (renderer && typeof renderer._drawDetailedFigure === 'function') {
        renderer._drawDetailedFigure(pctx, pvCanvas.width * 0.5, pvCanvas.height - 14, av, false, 0.4, false, 0, true, lbl, 1.35);
      }
    };

    drawPreview();
    shirtInp.addEventListener('input', drawPreview);
    pantsInp.addEventListener('input', drawPreview);
    hairInp.addEventListener('input', drawPreview);
    if (nameInp) nameInp.addEventListener('input', drawPreview);
  };
})();
// === STAFF AVATAR LIVE PREVIEW IN EDITOR END ===

function openModal(html) {
  modalContent.innerHTML = html;
  backdrop.classList.add('open');
}

// ==================== МИНИ-ИГРЫ ПРОФЕССИЙ (SkillGames) ====================
const SKILL_GAME_META = {
  nails: {
    title: 'Стенд «Сломай гвоздь руками»',
    tag: 'Александр (Евгенич) • гни гвоздь вверх, переворачивай и гни вниз; точный перегиб в зелёной зоне экономит итерации',
    badge: ['Мастер гвоздей', 'Ты сломал стальной гвоздь голыми руками — металл раскалился и не выдержал перегибов!']
  },
  barbell: {
    title: 'Жим штанги',
    tag: 'Эдуардыч • подход с небольшой штангой в кабинете',
    badge: ['Атлет-геотехник', 'Подход выполнен чисто: 5 повторений с фиксацией в верхней точке.']
  },
  printer: {
    title: '3D-принтер',
    tag: 'Саня • калибровка стола, нагрев сопла и печать держателя датчика',
    badge: ['Оператор 3D-печати', 'Деталь напечатана: точный зазор, сопло 215°C и ровный первый слой.']
  },
  solder: {
    title: 'Паяльная станция',
    tag: 'Саня • пайка пяти контактов и прозвонка цепи',
    badge: ['Мастер пайки', 'Все пять контактов запаяны, цепь прозвонена — 0.12 Ом.']
  },
  microscope: {
    title: 'Радиомикроскоп',
    tag: 'Юлия • фокусировка шлифа и определение минерала',
    badge: ['Минералог', 'Ты сфокусировал радиомикроскоп и верно определил минерал по текстуре.']
  }
};

function grantSkillAchievement(kind) {
  const meta = SKILL_GAME_META[kind];
  if (!meta) return;
  const ACH_KEY = 'labtwin_skill_achievements_v1';
  let state = {};
  try { state = JSON.parse(localStorage.getItem(ACH_KEY) || '{}') || {}; } catch (_) {}
  if (state[kind]) return;
  state[kind] = Date.now();
  try { localStorage.setItem(ACH_KEY, JSON.stringify(state)); } catch (_) {}
  if (typeof window.__showLabBadge === 'function') {
    window.__showLabBadge(meta.badge[0], meta.badge[1]);
  } else {
    showToast(`Новое достижение: ${meta.badge[0]}`, 'success');
  }
}

function openSkillGame(kind) {
  const meta = SKILL_GAME_META[kind] || { title: 'Мини-игра', tag: 'Демо-режим' };
  if (activeSkillGame) {
    try { activeSkillGame.destroy(); } catch (_) {}
    activeSkillGame = null;
  }
  openModal(`
    <div class="modal-header">
      <div>
        <div class="modal-title">${escapeHtml(meta.title)}</div>
        <div class="modal-tag">${escapeHtml(meta.tag)}</div>
      </div>
      <button id="mClose">✕</button>
    </div>
    <div class="modal-body" id="skillGameBody"></div>
  `);
  modalContent.querySelector('#mClose').onclick = closeModal;
  const body = modalContent.querySelector('#skillGameBody');
  activeSkillGame = mountSkillGame(kind, body, {
    onComplete: (msg) => {
      showToast(msg, 'success');
      grantSkillAchievement(kind);
    }
  });
}

// Неблокирующее уведомление (замена alert для демо-режима).
function showToast(message, tone = 'info') {
  let host = document.getElementById('ltToastHost');
  if (!host) {
    host = document.createElement('div');
    host.id = 'ltToastHost';
    host.setAttribute('aria-live', 'polite');
    document.body.appendChild(host);
  }
  const toast = document.createElement('div');
  toast.className = `lt-toast lt-toast--${tone}`;
  toast.textContent = String(message || '');
  host.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('lt-toast--in'));
  setTimeout(() => {
    toast.classList.remove('lt-toast--in');
    setTimeout(() => toast.remove(), 260);
  }, 3200);
}

let activeSkillGame = null;

function closeModal() {
  if (activeSkillGame) {
    try { activeSkillGame.destroy(); } catch (_) {}
    activeSkillGame = null;
  }
  backdrop.classList.remove('open');
}

let _lastBackdropCloseAt = 0;
function safeCloseModal() {
  const now = Date.now();
  if (now - _lastBackdropCloseAt < 180) return;
  _lastBackdropCloseAt = now;
  closeModal();
}

backdrop.addEventListener('click', (e) => {
  if (e.target === backdrop) safeCloseModal();
});
backdrop.addEventListener('touchend', (e) => {
  if (e.target === backdrop) {
    e.preventDefault();
    safeCloseModal();
  }
}, { passive: false });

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
          ${f.unlocked ? 'Доступно (интерактивные залы и сотрудники)' : 'Запланировано на следующий этап'}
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

function bindReliableTap(el, handler) {
  if (!el) return;
  let sx = 0, sy = 0, moved = false;
  el.addEventListener('touchstart', (e) => {
    if (!e.touches || !e.touches[0]) return;
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
    moved = false;
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (!e.touches || !e.touches[0]) return;
    if (Math.hypot(e.touches[0].clientX - sx, e.touches[0].clientY - sy) > 10) moved = true;
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (moved) return;
    e.preventDefault();
    e.stopPropagation();
    handler(e);
  }, { passive: false });
}

bindReliableTap(document.getElementById('btnExit'), () => document.getElementById('btnExit')?.click());
bindReliableTap(document.getElementById('btnFloors'), () => document.getElementById('btnFloors')?.click());
function getCanvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  const sx = ((e.clientX - rect.left) / rect.width) * canvas.width;
  const sy = ((e.clientY - rect.top) / rect.height) * canvas.height;
  return renderer.screenToWorld(sx, sy, ROOMS[currentRoomId]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function hitTestWall(x, y) {
  const room = ROOMS[currentRoomId];
  const walls = (room && room.walls) || [];
  for (let i = walls.length - 1; i >= 0; i--) {
    const w = walls[i];
    if (Math.hypot(x - w.x1, y - w.y1) <= 14) return { index: i, part: 'p1', wall: w };
    if (Math.hypot(x - w.x2, y - w.y2) <= 14) return { index: i, part: 'p2', wall: w };
    if (distToSegment(x, y, w.x1, w.y1, w.x2, w.y2) <= 12) return { index: i, part: 'move', wall: w };
  }
  return null;
}

function hitTestDoor(x, y) {
  const room = ROOMS[currentRoomId];
  if (!room) return null;
  for (const listName of ['rollerDoors', 'doors']) {
    const arr = room[listName] || [];
    for (let i = arr.length - 1; i >= 0; i--) {
      const d = arr[i];
      const pad = 10;
      if (x >= d.x - pad && x <= d.x + d.w + pad && y >= d.y - pad && y <= d.y + d.h + pad) {
        return { list: listName, index: i, item: d };
      }
    }
  }
  return null;
}

function hitTestStaff(x, y) {
  const visibleStaff = npcState.filter((n) => n.roomId === currentRoomId);
  for (const npc of visibleStaff) {
    if (Math.hypot(x - npc.x, y - npc.y) <= 34) return { kind: 'npc', data: npc };
  }
  return null;
}

function hitTestWaypoint(x, y) {
  if (!selectedStaff || !Array.isArray(selectedStaff.waypoints)) return -1;
  for (let i = 0; i < selectedStaff.waypoints.length; i++) {
    const wp = selectedStaff.waypoints[i];
    if (wp.roomId === currentRoomId && Math.hypot(x - wp.x, y - wp.y) <= 14) {
      return i;
    }
  }
  return -1;
}

function hitTest(x, y) {
  if (editMode) {
    if (edTool === 'wall') {
      const wh = hitTestWall(x, y);
      return wh ? { kind: 'wall', data: wh } : null;
    }
    if (edTool === 'door') {
      const dh = hitTestDoor(x, y);
      return dh ? { kind: 'door', data: dh } : null;
    }
    const wpIdx = hitTestWaypoint(x, y);
    if (wpIdx >= 0) return { kind: 'wp', index: wpIdx };
    const sh = hitTestStaff(x, y);
    if (sh) return sh;
    const allEq = EQUIPMENT.filter((eq) => eq.roomId === currentRoomId);
    for (let i = allEq.length - 1; i >= 0; i--) {
      const eq = allEq[i];
      if (x >= eq.x && x <= eq.x + eq.w && y >= eq.y && y <= eq.y + eq.h) {
        return { kind: 'eq', data: eq };
      }
    }
    return null;
  }

  const sh = hitTestStaff(x, y);
  if (sh) return sh;
  const room = ROOMS[currentRoomId];
  const visibleEq = EQUIPMENT.filter((eq) => eq.roomId === currentRoomId && eq.interactive);
  for (const eq of visibleEq) {
    if (x >= eq.x - 20 && x <= eq.x + eq.w + 20 && y >= eq.y - 20 && y <= eq.y + eq.h + 20) {
      return { kind: 'eq', data: eq };
    }
    const centerDist = Math.hypot(x - (eq.x + eq.w * 0.5), y - (eq.y + eq.h * 0.5));
    if (centerDist <= Math.max(36, Math.min(eq.w, eq.h) * 0.65) && room) {
      return { kind: 'eq', data: eq };
    }
  }
  return null;
}

canvas.addEventListener('mousedown', (e) => {
  if (!editMode || e.button !== 0) return;
  const { x, y } = getCanvasPos(e);

  if (routeDrawingMode && selectedStaff) {
    const wpIdx = hitTestWaypoint(x, y);
    if (wpIdx >= 0) {
      dragAction = 'wp_move';
      dragWpIndex = wpIdx;
      return;
    }
    const sx = Math.round(x / SNAP) * SNAP;
    const sy = Math.round(y / SNAP) * SNAP;
    selectedStaff.waypoints = selectedStaff.waypoints || [];
    selectedStaff.waypoints.push({ roomId: currentRoomId, x: sx, y: sy });
    selectedStaff.wpIndex = 0;
    renderer.routeEditStaff = selectedStaff;
    updateEdInfo();
    saveEditorState();
    return;
  }

  const hit = hitTest(x, y);

  if (edTool === 'wall') {
    if (hit && hit.kind === 'wall') {
      selectedWallIdx = hit.data.index;
      syncRendererEditorState();
      updateEdInfo();
      const w = hit.data.wall;
      if (hit.data.part === 'p1') dragAction = 'wall_p1';
      else if (hit.data.part === 'p2') dragAction = 'wall_p2';
      else {
        dragAction = 'wall_move';
        dragOffset = { x: x - w.x1, y: y - w.y1, dx: w.x2 - w.x1, dy: w.y2 - w.y1 };
      }
    } else {
      selectedWallIdx = -1;
      syncRendererEditorState();
      updateEdInfo();
    }
    return;
  }

  if (edTool === 'door') {
    if (hit && hit.kind === 'door') {
      selectedDoor = { list: hit.data.list, index: hit.data.index };
      syncRendererEditorState();
      updateEdInfo();
      dragAction = 'door_move';
      dragOffset = { x: x - hit.data.item.x, y: y - hit.data.item.y };
    } else {
      selectedDoor = null;
      syncRendererEditorState();
      updateEdInfo();
    }
    return;
  }

  if (hit && hit.kind === 'wp') {
    dragAction = 'wp_move';
    dragWpIndex = hit.index;
    return;
  }

  if (hit && hit.kind === 'npc') {
    selectedStaff = hit.data;
    selectedEq = null;
    renderer.routeEditStaff = selectedStaff;
    edClearRoute.style.display = 'inline-block';
    dragAction = 'npc_move';
    dragOffset = { x: x - hit.data.x, y: y - hit.data.y };
    updateEdInfo();
    return;
  }

  if (hit && hit.kind === 'eq') {
    selectedEq = hit.data;
    syncRendererEditorState();
    updateEdInfo();
    const nearCorner = x >= selectedEq.x + selectedEq.w - 14 && y >= selectedEq.y + selectedEq.h - 14;
    dragAction = nearCorner ? 'resize' : 'move';
    dragOffset = { x: x - selectedEq.x, y: y - selectedEq.y };
  } else {
    selectedEq = null;
    syncRendererEditorState();
    updateEdInfo();
  }
});

canvas.addEventListener('dblclick', () => {
  if (routeDrawingMode) setRouteDrawingMode(false);
});

canvas.addEventListener('mousemove', (e) => {
  const { x, y } = getCanvasPos(e);
  const room = ROOMS[currentRoomId];

  if (editMode && dragAction) {
    if (dragAction === 'npc_move' && selectedStaff) {
      selectedStaff.x = Math.round((x - dragOffset.x) / SNAP) * SNAP;
      selectedStaff.y = Math.round((y - dragOffset.y) / SNAP) * SNAP;
      selectedStaff.roomId = currentRoomId;
      if (!selectedStaff.waypoints || !selectedStaff.waypoints.length) {
        selectedStaff.waypoints = [{ roomId: currentRoomId, x: selectedStaff.x, y: selectedStaff.y }];
      } else {
        selectedStaff.waypoints[0] = { roomId: currentRoomId, x: selectedStaff.x, y: selectedStaff.y };
      }
      selectedStaff.wpIndex = 0;
    } else if (dragAction === 'wp_move' && selectedStaff && dragWpIndex >= 0 && selectedStaff.waypoints[dragWpIndex]) {
      selectedStaff.waypoints[dragWpIndex].x = Math.round(x / SNAP) * SNAP;
      selectedStaff.waypoints[dragWpIndex].y = Math.round(y / SNAP) * SNAP;
    } else if (dragAction === 'move' && selectedEq) {
      selectedEq.x = Math.round((x - dragOffset.x) / SNAP) * SNAP;
      selectedEq.y = Math.round((y - dragOffset.y) / SNAP) * SNAP;
    } else if (dragAction === 'resize' && selectedEq) {
      selectedEq.w = Math.max(24, Math.round((x - selectedEq.x) / SNAP) * SNAP);
      selectedEq.h = Math.max(24, Math.round((y - selectedEq.y) / SNAP) * SNAP);
    } else if (room && room.walls && room.walls[selectedWallIdx]) {
      const w = room.walls[selectedWallIdx];
      const sx = Math.round(x / SNAP) * SNAP;
      const sy = Math.round(y / SNAP) * SNAP;
      if (dragAction === 'wall_p1') {
        w.x1 = sx;
        w.y1 = sy;
      } else if (dragAction === 'wall_p2') {
        w.x2 = sx;
        w.y2 = sy;
      } else if (dragAction === 'wall_move') {
        const nx1 = Math.round((x - dragOffset.x) / SNAP) * SNAP;
        const ny1 = Math.round((y - dragOffset.y) / SNAP) * SNAP;
        w.x1 = nx1;
        w.y1 = ny1;
        w.x2 = nx1 + dragOffset.dx;
        w.y2 = ny1 + dragOffset.dy;
      }
    } else if (dragAction === 'door_move' && room && selectedDoor) {
      const arr = room[selectedDoor.list];
      const d = arr && arr[selectedDoor.index];
      if (d) {
        d.x = Math.round((x - dragOffset.x) / SNAP) * SNAP;
        d.y = Math.round((y - dragOffset.y) / SNAP) * SNAP;
      }
    }
    updateEdInfo();
    return;
  }

  const hit = hitTest(x, y);
  hoveredItem = hit && hit.kind !== 'wall' && hit.kind !== 'door' && hit.kind !== 'wp' ? hit.data : null;
  canvas.style.cursor = editMode ? (routeDrawingMode ? 'crosshair' : hit ? 'grab' : 'default') : hit ? 'pointer' : 'default';
});

window.addEventListener('mouseup', () => {
  if (dragAction) saveEditorState();
  dragAction = null;
  dragWpIndex = -1;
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
          <div class="modal-title">${escapeHtml(npc.name)}</div>
          <div class="modal-tag">${escapeHtml(npc.role)}</div>
        </div>
        <button id="mClose">✕</button>
      </div>
      <div class="modal-body">
        <p><strong>Текущая задача:</strong> ${escapeHtml(npc.status)}</p>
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
      showToast(`Заявка на экскурсию к сотруднику «${npc.name}» сформирована (демо-режим).`, 'success');
    };
    modalContent.querySelector('#mChat').onclick = () => {
      showToast(`Чат с «${npc.name}» появится при интеграции с корпоративным порталом (демо-режим).`, 'info');
    };
  }
});

let _touchTapStart = null;
canvas.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  _touchTapStart = { x: t.clientX, y: t.clientY, time: Date.now() };
  const fakeMouse = { clientX: t.clientX, clientY: t.clientY, button: 0 };
  if (editMode) {
    canvas.dispatchEvent(new MouseEvent('mousedown', fakeMouse));
  }
}, { passive: true });

canvas.addEventListener('touchmove', (e) => {
  if (e.touches.length !== 1 || !editMode || !dragAction) return;
  const t = e.touches[0];
  canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: t.clientX, clientY: t.clientY }));
}, { passive: true });

canvas.addEventListener('touchend', (e) => {
  const start = _touchTapStart;
  _touchTapStart = null;
  const changed = e.changedTouches && e.changedTouches[0];
  if (editMode && dragAction) {
    if (changed) {
      canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: changed.clientX, clientY: changed.clientY }));
    }
    window.dispatchEvent(new MouseEvent('mouseup'));
  }
  if (!editMode && start && changed) {
    const moved = Math.hypot(changed.clientX - start.x, changed.clientY - start.y);
    const elapsed = Date.now() - start.time;
    if (moved < 12 && elapsed < 500) {
      canvas.dispatchEvent(new MouseEvent('click', { clientX: changed.clientX, clientY: changed.clientY, bubbles: true }));
    }
  }
}, { passive: true });
function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  return (
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
  );
}

function isBehindEquipmentWallZone(x, y, roomId) {
  const roomEq = EQUIPMENT.filter((eq) => eq.roomId === roomId);
  for (const eq of roomEq) {
    const pad = 8;
    if (x >= eq.x - pad && x <= eq.x + eq.w + pad && y >= eq.y - pad && y <= eq.y + eq.h + pad) {
      return true;
    }
    if (roomId === 'sample_prep' && eq.y >= 370 && eq.y <= 430) {
      if (x >= eq.x - 4 && x <= eq.x + eq.w + 4 && y >= 354 && y < eq.y) {
        return true;
      }
    }
  }
  return false;
}

function isPositionBlocked(x, y, room) {
  if (!room) return false;
  if (isBehindEquipmentWallZone(x, y, room.id)) return true;
  const walls = room.walls || [];
  for (const w of walls) {
    if (w.behindRacks) continue;
    if (distToSegment(x, y, w.x1, w.y1, w.x2, w.y2) < 12) return true;
  }
  return false;
}

function pathBlockedByWall(x1, y1, x2, y2, room) {
  if (!room) return null;
  if (isPositionBlocked(x2, y2, room)) return true;
  const walls = room.walls || [];
  for (const w of walls) {
    if (w.behindRacks) continue;
    if (segmentsIntersect(x1, y1, x2, y2, w.x1, w.y1, w.x2, w.y2)) {
      return w;
    }
  }
  return null;
}

function nudgeOutOfObstacle(npc, room) {
  if (!room || !isPositionBlocked(npc.x, npc.y, room)) return;
  const dirs = [
    [0, 12], [0, -12], [12, 0], [-12, 0],
    [10, 10], [-10, 10], [10, -10], [-10, -10]
  ];
  for (const [ox, oy] of dirs) {
    if (!isPositionBlocked(npc.x + ox, npc.y + oy, room)) {
      npc.x += ox;
      npc.y += oy;
      return;
    }
  }
}

function updateDoorsForStaff(room, staffList) {
  if (!room || !Array.isArray(room.doors)) return;
  for (const dr of room.doors) {
    const dcx = dr.x + dr.w * 0.5;
    const dcy = dr.y + dr.h * 0.5;
    const near = staffList.some((n) => n.roomId === room.id && Math.hypot(n.x - dcx, n.y - dcy) <= 46);
    const cur = dr._open || 0;
    dr._open = near ? Math.min(1, cur + 0.08) : Math.max(0, cur - 0.06);
  }
}

let bballTick = 0;
function updateBasketballMatch(room, staffList) {
  if (!room || !room.isBasketballCourt) return;
  if (room._hallDim) return;
  if ((room.sportMode || 'basketball') === 'fitness') return;
  const players = staffList.filter((n) => n.roomId === 'sports_hall' && (n.team === 'blue' || n.team === 'orange'));
  if (players.length < 10) return;

  if (!room._score) room._score = { blue: 12, orange: 10 };
  if (!room._ball) room._ball = { x: 560, y: 345, z: 0 };

  bballTick++;
  const cycleLen = 240; // 4 seconds per possession
  const possIdx = Math.floor(bballTick / cycleLen);
  const phase = (bballTick % cycleLen) / cycleLen;
  const attackingBlue = possIdx % 2 === 0;
  const attackDir = attackingBlue ? 1 : -1;

  const teamPlayers = players.filter((p) => (attackingBlue ? p.team === 'blue' : p.team === 'orange'));
  const handler = teamPlayers[possIdx % teamPlayers.length];

  for (const p of players) {
    const isAtt = (attackingBlue && p.team === 'blue') || (!attackingBlue && p.team === 'orange');
    const shiftX = isAtt ? attackDir * 145 : attackDir * 95;
    const waveX = Math.sin(bballTick * 0.045 + p.homeY * 0.03) * 38;
    const waveY = Math.cos(bballTick * 0.055 + p.homeX * 0.02) * 34;

    let tx = Math.max(130, Math.min(990, p.homeX + shiftX + waveX));
    let ty = Math.max(115, Math.min(595, p.homeY + waveY));

    if (p === handler) {
      tx = attackingBlue ? 885 + Math.sin(bballTick * 0.06) * 28 : 235 + Math.sin(bballTick * 0.06) * 28;
      ty = 345 + Math.cos(bballTick * 0.05) * 65;
    }

    const dx = tx - p.x;
    const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1.5) {
      p.x += (dx / dist) * 2.15;
      p.y += (dy / dist) * 2.15;
      p._walking = true;
      p._phase = (p._phase || 0) + 0.24;
    }
    p._working = p === handler;
  }

  // Ball movement: dribble -> pass -> shot at rim
  const hoopX = attackingBlue ? 1012 : 108;
  const hoopY = 345;
  if (phase < 0.78) {
    room._ball.x = handler.x + attackDir * 10;
    room._ball.y = handler.y - 4;
    room._ball.z = Math.abs(Math.sin(bballTick * 0.28)) * 12;
  } else {
    const shotT = (phase - 0.78) / 0.22;
    room._ball.x = handler.x + (hoopX - handler.x) * shotT;
    room._ball.y = handler.y + (hoopY - handler.y) * shotT;
    room._ball.z = Math.sin(shotT * Math.PI) * 56;
    if (bballTick % cycleLen === cycleLen - 1) {
      if (attackingBlue) room._score.blue += 2;
      else room._score.orange += 2;
    }
  }
}
function ensureLabAndCourtPeople() {
  if (typeof npcState === 'undefined' || !Array.isArray(npcState)) return;

  const juliaId = 'emp_julia';
  let julia = npcState.find((n) => n.id === juliaId);
  if (!julia) {
    julia = {
      id: juliaId,
      name: 'Юлия',
      role: 'Специалист радиомикроскопии',
      status: 'Анализирует микротекстуры шлифов на радиомикроскопе',
      color: '#f8fafc',
      isLabCoat: true,
      avatar: { hair: '#92400e', shirt: '#f8fafc', skin: '#f5cba7', pants: '#e2e8f0', skinId: 'lab_coat' },
      roomId: 'xray_lab',
      x: 565,
      y: 310,
      waypoints: [
        { roomId: 'xray_lab', x: 565, y: 310 },
        { roomId: 'xray_lab', x: 635, y: 310 },
        { roomId: 'xray_lab', x: 485, y: 385 }
      ],
      wpIndex: 0,
      waitTimer: 20
    };
    npcState.push(julia);
  } else {
    julia.roomId = 'xray_lab';
    julia.isLabCoat = true;
    julia.avatar = { ...(julia.avatar || {}), shirt: '#f8fafc', pants: '#e2e8f0' };
  }

  const blueCoords = [
    [320, 345], [430, 210], [450, 480], [610, 255], [650, 420]
  ];
  const orangeCoords = [
    [790, 345], [690, 205], [670, 485], [500, 255], [470, 420]
  ];

  for (let i = 1; i <= 5; i++) {
    const bId = 'bball_blue_' + i;
    let bNpc = npcState.find((n) => n.id === bId);
    if (!bNpc) {
      bNpc = {
        id: bId,
        name: 'Игрок ' + i + ' (Синие)',
        role: 'Баскетбол 5×5 • Синие',
        status: 'Играет в баскетбол 5×5',
        color: '#0284c7',
        avatar: { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#1e3a8a', skinId: 'sport' },
        waypoints: [],
        wpIndex: 0,
        waitTimer: 0
      };
      npcState.push(bNpc);
    }
    bNpc.roomId = 'sports_hall';
    bNpc.team = 'blue';
    bNpc.homeX = blueCoords[i - 1][0];
    bNpc.homeY = blueCoords[i - 1][1];
    if (typeof bNpc.x !== 'number') bNpc.x = bNpc.homeX;
    if (typeof bNpc.y !== 'number') bNpc.y = bNpc.homeY;

    const oId = 'bball_orange_' + i;
    let oNpc = npcState.find((n) => n.id === oId);
    if (!oNpc) {
      oNpc = {
        id: oId,
        name: 'Игрок ' + i + ' (Оранж.)',
        role: 'Баскетбол 5×5 • Оранжевые',
        status: 'Играет в баскетбол 5×5',
        color: '#ea580c',
        avatar: { hair: '#0f172a', shirt: '#ea580c', skin: '#e6b891', pants: '#7c2d12', skinId: 'sport' },
        waypoints: [],
        wpIndex: 0,
        waitTimer: 0
      };
      npcState.push(oNpc);
    }
    oNpc.roomId = 'sports_hall';
    oNpc.team = 'orange';
    oNpc.homeX = orangeCoords[i - 1][0];
    oNpc.homeY = orangeCoords[i - 1][1];
    if (typeof oNpc.x !== 'number') oNpc.x = oNpc.homeX;
    if (typeof oNpc.y !== 'number') oNpc.y = oNpc.homeY;
  }
}

function forceShowSportsHallHubAndPlayers() {
  if (currentRoomId !== 'sports_hall') return;
  if (typeof ensureSportsHallScene === 'function') ensureSportsHallScene();
  if (typeof renderSportsHallControls === 'function') renderSportsHallControls();

  const bluePos = [
    [280, 320], [380, 200], [400, 460], [520, 240], [540, 420], [450, 340]
  ];
  const orangePos = [
    [660, 320], [580, 200], [570, 460], [470, 240], [460, 420], [530, 340]
  ];
  const count = (typeof currentSportMode !== 'undefined' && currentSportMode === 'volleyball') ? 6 : 5;

  for (let i = 1; i <= 6; i++) {
    const bId = 'bball_blue_' + i;
    let bp = npcState.find((n) => n.id === bId);
    if (!bp) {
      bp = {
        id: bId,
        name: 'Игрок ' + i + ' (Синие)',
        role: 'Команда «Синие»',
        status: 'На площадке',
        color: '#0284c7',
        avatar: { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#1e3a8a', skinId: 'sport' },
        waypoints: [],
        wpIndex: 0,
        waitTimer: 0
      };
      npcState.push(bp);
    }
    if (i <= count) {
      bp.roomId = 'sports_hall';
      bp.team = 'blue';
      bp.homeX = bluePos[i - 1][0];
      bp.homeY = bluePos[i - 1][1];
      if (typeof bp.x !== 'number' || Number.isNaN(bp.x)) bp.x = bp.homeX;
      if (typeof bp.y !== 'number' || Number.isNaN(bp.y)) bp.y = bp.homeY;
    } else {
      bp.roomId = '_bench_sports_hall';
    }

    const oId = 'bball_orange_' + i;
    let op = npcState.find((n) => n.id === oId);
    if (!op) {
      op = {
        id: oId,
        name: 'Игрок ' + i + ' (Оранж.)',
        role: 'Команда «Оранжевые»',
        status: 'На площадке',
        color: '#ea580c',
        avatar: { hair: '#0f172a', shirt: '#ea580c', skin: '#e6b891', pants: '#7c2d12', skinId: 'sport' },
        waypoints: [],
        wpIndex: 0,
        waitTimer: 0
      };
      npcState.push(op);
    }
    if (i <= count) {
      op.roomId = 'sports_hall';
      op.team = 'orange';
      op.homeX = orangePos[i - 1][0];
      op.homeY = orangePos[i - 1][1];
      if (typeof op.x !== 'number' || Number.isNaN(op.x)) op.x = op.homeX;
      if (typeof op.y !== 'number' || Number.isNaN(op.y)) op.y = op.homeY;
    } else {
      op.roomId = '_bench_sports_hall';
    }
  }
}

function syncSportsHallRuntime() {
  if (typeof currentRoomId === 'undefined' || currentRoomId !== 'sports_hall') {
    const bar = document.getElementById('sportsHallHubBar');
    if (bar) bar.style.display = 'none';
    return;
  }

  const mode = typeof currentSportMode !== 'undefined' ? currentSportMode : 'basketball';
  const count = mode === 'volleyball' ? 6 : 5;
  const blueCoords = [
    [320, 345], [430, 210], [450, 480], [610, 255], [650, 420], [520, 345]
  ];
  const orangeCoords = [
    [790, 345], [690, 205], [670, 485], [500, 255], [470, 420], [615, 345]
  ];

  for (let i = 1; i <= 6; i++) {
    const bId = 'bball_blue_' + i;
    let bp = npcState.find((n) => n.id === bId);
    if (!bp) {
      bp = {
        id: bId,
        name: 'Игрок ' + i + ' (Синие)',
        role: 'Команда «Синие»',
        status: 'На площадке',
        color: '#0284c7',
        avatar: { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#1e3a8a', skinId: 'sport' },
        waypoints: [],
        wpIndex: 0,
        waitTimer: 0
      };
      npcState.push(bp);
    }
    bp.roomId = i <= count ? 'sports_hall' : '_bench_sports_hall';
    bp.team = 'blue';
    bp.homeX = blueCoords[i - 1][0];
    bp.homeY = blueCoords[i - 1][1];
    if (typeof bp.x !== 'number' || Number.isNaN(bp.x)) bp.x = bp.homeX;
    if (typeof bp.y !== 'number' || Number.isNaN(bp.y)) bp.y = bp.homeY;

    const oId = 'bball_orange_' + i;
    let op = npcState.find((n) => n.id === oId);
    if (!op) {
      op = {
        id: oId,
        name: 'Игрок ' + i + ' (Оранж.)',
        role: 'Команда «Оранжевые»',
        status: 'На площадке',
        color: '#ea580c',
        avatar: { hair: '#0f172a', shirt: '#ea580c', skin: '#e6b891', pants: '#7c2d12', skinId: 'sport' },
        waypoints: [],
        wpIndex: 0,
        waitTimer: 0
      };
      npcState.push(op);
    }
    op.roomId = i <= count ? 'sports_hall' : '_bench_sports_hall';
    op.team = 'orange';
    op.homeX = orangeCoords[i - 1][0];
    op.homeY = orangeCoords[i - 1][1];
    if (typeof op.x !== 'number' || Number.isNaN(op.x)) op.x = op.homeX;
    if (typeof op.y !== 'number' || Number.isNaN(op.y)) op.y = op.homeY;
  }

  let bar = document.getElementById('sportsHallHubBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'sportsHallHubBar';
    bar.style.cssText = 'position:fixed;top:48px;right:14px;z-index:920;background:rgba(15,23,42,0.94);border:1px solid rgba(56,189,248,0.6);border-radius:10px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;max-width:320px;font-family:sans-serif;color:#f8fafc;box-shadow:0 8px 22px rgba(0,0,0,0.45);';
    document.body.appendChild(bar);
  }
  bar.style.display = 'flex';

  if (!bar.dataset.bound) {
    bar.dataset.bound = '1';
    const modes = [
      ['basketball', 'Баскетбол 5×5'],
      ['volleyball', 'Волейбол 6×6'],
      ['futsal', 'Мини-футбол 5×5'],
      ['fitness', 'Функционал / ОФП']
    ];
    bar.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <span id="shActiveLabel" style="font-size:11.5px;font-weight:700;color:#38bdf8;">Баскетбол 5×5</span>
        <span style="font-size:10.5px;color:#22c55e;font-weight:700;">Бесплатно</span>
      </div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;">
        ${modes.map(([id, lbl]) => `<button type="button" data-sh-mode="${id}" style="padding:4px 7px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:10.5px;cursor:pointer;">${lbl}</button>`).join('')}
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" id="shTrainBtn" style="flex:1 1 125px;background:#16a34a;color:#fff;border:none;border-radius:6px;padding:6px 8px;font-size:11px;font-weight:700;cursor:pointer;">🏋️ Записаться на тренировку</button>
        <button type="button" id="shBookBtn" style="flex:1 1 125px;background:#d97706;color:#fff;border:none;border-radius:6px;padding:6px 8px;font-size:11px;font-weight:700;cursor:pointer;">🏟 Забронировать зал</button>
      </div>
    `;
    bar.querySelectorAll('[data-sh-mode]').forEach((btn) => {
      btn.onclick = () => {
        if (typeof setSportMode === 'function') setSportMode(btn.dataset.shMode);
        else currentSportMode = btn.dataset.shMode;
      };
    });
    bar.querySelector('#shTrainBtn').onclick = () => {
      if (typeof openTrainingSignupModal === 'function') openTrainingSignupModal(currentSportMode);
    };
    bar.querySelector('#shBookBtn').onclick = () => {
      if (typeof openHallBookingModal === 'function') openHallBookingModal(currentSportMode);
    };
  }

  const activeMap = {
    basketball: 'Баскетбол 5×5',
    volleyball: 'Волейбол 6×6',
    futsal: 'Мини-футбол 5×5',
    fitness: 'Функционал / ОФП'
  };
  const lblEl = bar.querySelector('#shActiveLabel');
  if (lblEl) lblEl.textContent = activeMap[mode] || 'Спортзал';
  bar.querySelectorAll('[data-sh-mode]').forEach((btn) => {
    const isAct = btn.dataset.shMode === mode;
    btn.style.background = isAct ? '#0284c7' : '#1e293b';
    btn.style.borderColor = isAct ? '#38bdf8' : '#334155';
    btn.style.fontWeight = isAct ? '700' : '500';
  });
}

function loop() {
  // Не тратим CPU/батарею, пока вкладка или приложение свёрнуто.
  if (document.hidden) {
    requestAnimationFrame(loop);
    return;
  }
  updateBasketballMatch(ROOMS[currentRoomId], npcState);
  if (typeof syncSportsHallRuntime === 'function') syncSportsHallRuntime();
  if (typeof window.__updatePlayMode === 'function') window.__updatePlayMode(1 / 60);
  for (const npc of npcState) {
    if (npc._isPlayer) continue;
    if (npc.roomId === 'sports_hall') continue;
    const npcRoom = ROOMS[npc.roomId];
    if (!editMode || dragAction !== 'npc_move' || selectedStaff !== npc) {
      nudgeOutOfObstacle(npc, npcRoom);
    }
    if (editMode && (selectedStaff === npc || routeDrawingMode)) {
      npc._walking = false;
      npc._working = false;
      continue;
    }
    if (npc.waitTimer > 0) {
      npc.waitTimer--;
      npc._working = npc.waitTimer > 20;
      continue;
    }
    npc._working = false;
    const target = npc.waypoints[npc.wpIndex];
    if (!target) continue;
    if (npc.roomId !== target.roomId) {
      npc.roomId = target.roomId;
      npc.x = target.x;
      npc.y = target.y;
      npc.waitTimer = 180;
      npc._working = true;
      npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
      continue;
    }
    const dx = target.x - npc.x;
    const dy = target.y - npc.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) {
      npc.waitTimer = 150 + Math.random() * 180;
      npc._working = true;
      npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
    } else {
      const stepX = (dx / dist) * 0.9;
      const stepY = (dy / dist) * 0.9;
      const nextX = npc.x + stepX;
      const nextY = npc.y + stepY;
      if (!pathBlockedByWall(npc.x, npc.y, nextX, nextY, npcRoom)) {
        npc.x = nextX;
        npc.y = nextY;
      } else if (!pathBlockedByWall(npc.x, npc.y, nextX, npc.y, npcRoom)) {
        npc.x = nextX;
      } else if (!pathBlockedByWall(npc.x, npc.y, npc.x, nextY, npcRoom)) {
        npc.y = nextY;
      } else {
        npc.waitTimer = 45;
        npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
      }
    }
  }

  for (const r of Object.values(ROOMS)) updateDoorsForStaff(r, npcState);
  const room = ROOMS[currentRoomId];
  const visibleEq = EQUIPMENT.filter((eq) => eq.roomId === currentRoomId);
  const visibleStaff = npcState.filter((n) => n.roomId === currentRoomId);
  renderer.render(room, visibleEq, visibleStaff, hoveredItem);

  if (typeof window.renderStableExtensionsOverlay === 'function') window.renderStableExtensionsOverlay();
  if (typeof window.renderFloor1VolumetricDepth === 'function') window.renderFloor1VolumetricDepth();
  if (typeof window.renderFloor1SuitePlanView === 'function') window.renderFloor1SuitePlanView();
  requestAnimationFrame(loop);
}

setRoom('floor1_corridor');
ensureLabAndCourtPeople();
loop();
// === LABTWIN MOBILE & STAFF TAP PATCH START ===
function openStaffProfileModal(npc) {
  if (!npc) return;
  openModal(`
    <div class="modal-header">
      <div>
        <div class="modal-title">${escapeHtml(npc.name)}</div>
        <div class="modal-tag">${escapeHtml(npc.role || 'Сотрудник лаборатории')}</div>
      </div>
      <button id="mClose">✕</button>
    </div>
    <div class="modal-body">
      <p><strong>Текущая задача:</strong> ${escapeHtml(npc.status || 'Работает в зале')}</p>
      <p style="margin-top:8px;font-size:12px;color:#94a3b8;">
        Модуль коммуникации портала: в полной версии здесь будет доступен прямой чат с сотрудником и запись на экскурсию в лабораторию.
      </p>
    </div>
    <div class="modal-actions">
      <button id="mTour">📅 Записаться на экскурсию</button>
      <button class="primary" id="mChat">💬 Написать в чат</button>
    </div>
  `);
  const closeBtn = modalContent.querySelector('#mClose');
  if (closeBtn) {
    closeBtn.onclick = (e) => { e.stopPropagation(); closeModal(); };
    closeBtn.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); closeModal(); }, { passive: false });
  }
  const tourBtn = modalContent.querySelector('#mTour');
  if (tourBtn) tourBtn.onclick = () => showToast(`Заявка на экскурсию к сотруднику «${npc.name}» сформирована (демо-режим).`, 'success');
  const chatBtn = modalContent.querySelector('#mChat');
  if (chatBtn) chatBtn.onclick = () => showToast(`Чат с «${npc.name}» появится при интеграции с корпоративным порталом (демо-режим).`, 'info');
}

(function attachMobileStaffTap() {
  if (window.__labTwinMobileStaffTapAttached) return;
  window.__labTwinMobileStaffTapAttached = true;

  let tStart = null;
  canvas.addEventListener('touchstart', (e) => {
    if (!e.touches || e.touches.length !== 1) return;
    const t = e.touches[0];
    tStart = { x: t.clientX, y: t.clientY, time: Date.now() };
  }, { passive: true });

  canvas.addEventListener('touchend', (e) => {
    const start = tStart;
    tStart = null;
    const changed = e.changedTouches && e.changedTouches[0];
    if (editMode || !start || !changed) return;

    const moved = Math.hypot(changed.clientX - start.x, changed.clientY - start.y);
    const elapsed = Date.now() - start.time;
    if (moved > 16 || elapsed > 700) return;

    const rect = canvas.getBoundingClientRect();
    const sx = ((changed.clientX - rect.left) / rect.width) * canvas.width;
    const sy = ((changed.clientY - rect.top) / rect.height) * canvas.height;
    const room = ROOMS[currentRoomId];
    const wp = renderer.screenToWorld(sx, sy, room);
    const visibleStaff = npcState.filter((n) => n.roomId === currentRoomId);

    for (const npc of visibleStaff) {
      const worldHit = Math.hypot(wp.x - npc.x, wp.y - npc.y) <= 42 || Math.hypot(wp.x - npc.x, wp.y - (npc.y - 18)) <= 38;
      let screenHit = false;
      if (room && typeof renderer.worldToScreen === 'function') {
        const sp = renderer.worldToScreen(npc.x, npc.y, room, 16);
        screenHit = Math.hypot(sx - sp.x, sy - sp.y) <= 36;
      }
      if (worldHit || screenHit) {
        e.preventDefault();
        openStaffProfileModal(npc);
        return;
      }
    }
  }, { passive: false });
})();
// === LABTWIN MOBILE & STAFF TAP PATCH END ===


// === STABLE FLOOR 1 SCHEME, SPORTS HUB, PROFILE & WAYPOINTS START ===
(function initCleanWhiteBlueFloor1Full() {
  if (window.__cleanWhiteBlueFloor1Mounted) return;
  window.__cleanWhiteBlueFloor1Mounted = true;

  const SCHEME_KEY = 'labtwin_floor1_scheme_full_v9';
  const PROFILE_KEY = 'labtwin_custom_player_profile_v1';
  const CUSTOM_NPC_ID = 'emp_player_custom';
  const FONT_STACK = '"Inter","Segoe UI",system-ui,-apple-system,sans-serif';

  // Гарантируем, что узел со спуском в подвал открывается как отдельное помещение floor1_suite
  if (ROOMS.floor1_suite) {
    ROOMS.floor1_suite.name = 'Помещение со спуском в подвал и смежными зонами';
    ROOMS.floor1_suite.subtitle = '1 этаж • Отдельное помещение: вход, лестница вниз, переходы и примыкающие отсеки';
  }

  const defaultScheme = {
    blockLetter: 'Б',
    selectedRoomId: 'fp_k_suite',
    hoveredRoomId: null,
    wallDrawMode: false,
    wallStart: null,
    pointer: { x: 0, y: 0 },
    rooms: [
      // Левый торец и санблок
      { id: 'fp_09', num: '09', title: 'Пом. 09', desc: 'Левое крыло: служебное помещение у торца', x: 76, y: 84, w: 62, h: 120, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_san', num: 'С/У', title: 'Санблок', desc: 'Санитарно-бытовой узел в левой части этажа', x: 140, y: 84, w: 54, h: 120, targetRoomId: 'floor1_corridor', accent: 'blue' },
      // Верхний ряд помещений вдоль коридора
      { id: 'fp_10', num: '10', title: 'Зона отдыха (Д, *)', desc: 'Угловой диван (Д), цветы (*) и кофемашина у коридора', x: 196, y: 84, w: 66, h: 120, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_11', num: '11', title: 'Пом. 11', desc: 'Верхний ряд: кабинет вдоль коридора', x: 264, y: 84, w: 66, h: 120, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_12', num: '12', title: 'Пом. 12', desc: 'Верхний ряд: кабинет вдоль коридора', x: 332, y: 84, w: 72, h: 120, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_13', num: '13', title: 'Пом. 13', desc: 'Верхний ряд: рабочий зал вдоль коридора', x: 406, y: 84, w: 86, h: 120, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_14', num: '14', title: 'Пом. 14', desc: 'Верхний ряд: крупное помещение вдоль коридора', x: 494, y: 84, w: 104, h: 120, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_15', num: '15', title: 'Пом. 15', desc: 'Верхний ряд: малый отсек у коридора', x: 600, y: 84, w: 42, h: 120, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_16', num: '16', title: 'Пом. 16', desc: 'Верхний ряд: кабинет вдоль коридора', x: 644, y: 84, w: 58, h: 120, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_17', num: '17', title: 'Пом. 17', desc: 'Верхний ряд: примыкающий отсек', x: 704, y: 84, w: 42, h: 120, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_18_m', num: '18 (М)', title: 'Микроскоп (М)', desc: 'Кабинет радиомикроскопа и примыкающие отсеки', x: 748, y: 76, w: 158, h: 128, targetRoomId: 'xray_lab', accent: 'blue' },

      // Лестничный узел в левой части и отдельное помещение со спуском вниз (не проваливает в подвал сразу)
      { id: 'fp_stair_l', num: 'Лестн.', title: 'Лестница', desc: 'Лестничный узел в левой части этажа', x: 96, y: 428, w: 68, h: 120, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_k_suite', num: '06-07 (К)', title: 'Чайхона', desc: 'Отдельное помещение со своей структурой и лестницей вниз в подвал', x: 166, y: 378, w: 168, h: 170, targetRoomId: 'floor1_suite', accent: 'orange' },

      // Нижний ряд помещений вдоль коридора справа от блока со спуском вниз
      { id: 'fp_05', num: '05', title: 'Пом. 05', desc: 'Примыкает к блоку со спуском вниз', x: 336, y: 378, w: 84, h: 160, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_04', num: '04', title: 'Пом. 04', desc: 'Нижний ряд: помещение вдоль коридора', x: 422, y: 378, w: 76, h: 160, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_03', num: '03', title: 'Пом. 03', desc: 'Нижний ряд: помещение вдоль коридора', x: 500, y: 378, w: 86, h: 160, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_03a', num: '03а', title: 'Узел / проход', desc: 'Нижний ряд: перегородки и проходы', x: 588, y: 378, w: 76, h: 160, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_02', num: '02', title: 'Пом. 02', desc: 'Нижний ряд: просторное помещение вдоль коридора', x: 666, y: 378, w: 124, h: 160, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_01', num: '01', title: 'Пом. 01', desc: 'Нижний ряд: помещение правого крыла', x: 792, y: 378, w: 58, h: 160, targetRoomId: 'floor1_corridor', accent: 'blue' },
      { id: 'fp_00', num: '00', title: 'Правый отсек', desc: 'Правое крыло нижнего ряда', x: 852, y: 378, w: 62, h: 160, targetRoomId: 'floor1_corridor', accent: 'blue' }
    ],
    walls: [
      { x1: 76, y1: 216, x2: 914, y2: 216 },
      { x1: 166, y1: 366, x2: 914, y2: 366 },
      { x1: 76, y1: 216, x2: 76, y2: 366 },
      { x1: 914, y1: 216, x2: 914, y2: 366 }
    ],
    doors: [
      { x: 222, y: 212, w: 22, h: 8 },
      { x: 290, y: 212, w: 22, h: 8 },
      { x: 362, y: 212, w: 22, h: 8 },
      { x: 444, y: 212, w: 24, h: 8 },
      { x: 540, y: 212, w: 24, h: 8 },
      { x: 666, y: 212, w: 22, h: 8 },
      { x: 815, y: 212, w: 26, h: 8 },
      { x: 238, y: 362, w: 26, h: 8 },
      { x: 372, y: 362, w: 22, h: 8 },
      { x: 454, y: 362, w: 22, h: 8 },
      { x: 536, y: 362, w: 22, h: 8 },
      { x: 720, y: 362, w: 24, h: 8 }
    ],
    downShaftMarker: { x: 226, y: 396, w: 64, h: 30, label: 'Спуск вниз' }
  };

  function loadScheme() {
    try {
      const raw = localStorage.getItem(SCHEME_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          ...defaultScheme,
          ...p,
          rooms: Array.isArray(p.rooms) && p.rooms.length ? p.rooms : defaultScheme.rooms,
          walls: Array.isArray(p.walls) && p.walls.length ? p.walls : defaultScheme.walls,
          doors: Array.isArray(p.doors) && p.doors.length ? p.doors : defaultScheme.doors,
          downShaftMarker: p.downShaftMarker || defaultScheme.downShaftMarker
        };
      }
    } catch (_) {}
    return {
      ...defaultScheme,
      rooms: defaultScheme.rooms.map((r) => ({ ...r })),
      walls: defaultScheme.walls.map((w) => ({ ...w })),
      doors: defaultScheme.doors.map((d) => ({ ...d }))
    };
  }

  const sch = loadScheme();
  window.__floor1SchemeState = sch;

  function saveSch() {
    try {
      localStorage.setItem(SCHEME_KEY, JSON.stringify({
        blockLetter: sch.blockLetter,
        selectedRoomId: sch.selectedRoomId,
        rooms: sch.rooms,
        walls: sch.walls,
        doors: sch.doors,
        downShaftMarker: sch.downShaftMarker
      }));
    } catch (_) {}
  }

  const ARCHETYPES = [
    { id: 'geotech', label: 'Геотехник', role: 'Инженер-испытатель', status: 'Проводит испытания', shirt: '#1d4ed8', pants: '#1e3a8a', hair: '#1e293b', skin: '#f1c29b', isLabCoat: false },
    { id: 'labcoat', label: 'В халате', role: 'Специалист анализа', status: 'Работает с приборами', shirt: '#f8fafc', pants: '#dbeafe', hair: '#334155', skin: '#f5cba7', isLabCoat: true },
    { id: 'prep', label: 'Пробоподготовка', role: 'Специалист по образцам', status: 'Готовит образцы', shirt: '#0284c7', pants: '#0f172a', hair: '#1e293b', skin: '#e6b891', isLabCoat: false },
    { id: 'accent', label: 'Акцентный', role: 'Координатор смен', status: 'На объекте', shirt: '#ea580c', pants: '#1e3a8a', hair: '#0f172a', skin: '#f1c29b', isLabCoat: false }
  ];

  function loadProf() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { name: 'Мой сотрудник', role: ARCHETYPES[0].role, status: ARCHETYPES[0].status, shirt: ARCHETYPES[0].shirt, pants: ARCHETYPES[0].pants, hair: ARCHETYPES[0].hair, skin: ARCHETYPES[0].skin, isLabCoat: false, roomId: currentRoomId || 'press_hall' };
  }

  function applyProfToNpc(p) {
    if (!Array.isArray(npcState)) return;
    const rid = (p.roomId && ROOMS[p.roomId]) ? p.roomId : (currentRoomId || 'press_hall');
    let npc = npcState.find((n) => n.id === CUSTOM_NPC_ID);
    if (!npc) {
      npc = {
        id: CUSTOM_NPC_ID,
        name: p.name || 'Мой сотрудник',
        role: p.role || 'Сотрудник',
        status: p.status || 'На смене',
        color: p.shirt || '#1d4ed8',
        isLabCoat: Boolean(p.isLabCoat),
        avatar: { hair: p.hair || '#1e293b', shirt: p.shirt || '#1d4ed8', skin: p.skin || '#f1c29b', pants: p.pants || '#1e3a8a', skinId: 'custom_player' },
        roomId: rid,
        x: 340,
        y: 360,
        waypoints: [{ roomId: rid, x: 340, y: 360 }],
        wpIndex: 0,
        waitTimer: 50
      };
      npcState.push(npc);
    } else {
      npc.name = p.name || npc.name;
      npc.role = p.role || npc.role;
      npc.status = p.status || npc.status;
      npc.color = p.shirt || npc.color;
      npc.isLabCoat = Boolean(p.isLabCoat);
      npc.roomId = rid;
      npc.avatar = { hair: p.hair || '#1e293b', shirt: p.shirt || '#1d4ed8', skin: p.skin || '#f1c29b', pants: p.pants || '#1e3a8a', skinId: 'custom_player' };
    }
    saveEditorState();
  }

  function openProfModal() {
    const draft = { ...loadProf() };
    const roomOpts = Object.values(ROOMS || {}).map((r) => `<option value="${r.id}" ${draft.roomId === r.id ? 'selected' : ''}>${r.name}</option>`).join('');
    const renderForm = () => {
      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">Профиль сотрудника</div>
            <div class="modal-tag">Внешность, должность, статус и помещение</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:9px;font-size:12px;">
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            ${ARCHETYPES.map((a) => `<button type="button" data-arch="${a.id}" style="padding:4px 8px;border-radius:6px;border:1px solid #93c5fd;background:#eff6ff;color:#1e3a8a;font-size:11px;font-weight:600;cursor:pointer;">${a.label}</button>`).join('')}
          </div>
          <label>Имя<input id="prN" type="text" value="${draft.name || ''}" style="width:100%;background:#ffffff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 8px;margin-top:3px;" /></label>
          <label>Должность<input id="prR" type="text" value="${draft.role || ''}" style="width:100%;background:#ffffff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 8px;margin-top:3px;" /></label>
          <label>Статус<input id="prS" type="text" value="${draft.status || ''}" style="width:100%;background:#ffffff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 8px;margin-top:3px;" /></label>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;font-size:11px;">
            <label>Форма<input id="prSh" type="color" value="${draft.shirt || '#1d4ed8'}" style="width:100%;height:26px;background:none;border:none;cursor:pointer;" /></label>
            <label>Брюки<input id="prPa" type="color" value="${draft.pants || '#1e3a8a'}" style="width:100%;height:26px;background:none;border:none;cursor:pointer;" /></label>
            <label>Волосы<input id="prHa" type="color" value="${draft.hair || '#1e293b'}" style="width:100%;height:26px;background:none;border:none;cursor:pointer;" /></label>
            <label>Кожа<input id="prSk" type="color" value="${draft.skin || '#f1c29b'}" style="width:100%;height:26px;background:none;border:none;cursor:pointer;" /></label>
          </div>
          <label>Помещение<select id="prRm" style="width:100%;background:#ffffff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 8px;margin-top:3px;">${roomOpts}</select></label>
        </div>
        <div class="modal-actions">
          <button id="mCancel">Отмена</button>
          <button class="primary" id="mSaveP">Сохранить</button>
        </div>
      `);
      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#mCancel').onclick = closeModal;
      modalContent.querySelectorAll('[data-arch]').forEach((b) => {
        b.onclick = () => {
          const found = ARCHETYPES.find((a) => a.id === b.dataset.arch);
          if (found) { Object.assign(draft, found); renderForm(); }
        };
      });
      modalContent.querySelector('#mSaveP').onclick = () => {
        draft.name = (modalContent.querySelector('#prN').value || 'Мой сотрудник').trim();
        draft.role = (modalContent.querySelector('#prR').value || 'Сотрудник').trim();
        draft.status = (modalContent.querySelector('#prS').value || 'На смене').trim();
        draft.shirt = modalContent.querySelector('#prSh').value;
        draft.pants = modalContent.querySelector('#prPa').value;
        draft.hair = modalContent.querySelector('#prHa').value;
        draft.skin = modalContent.querySelector('#prSk').value;
        draft.roomId = modalContent.querySelector('#prRm').value;
        try { localStorage.setItem(PROFILE_KEY, JSON.stringify(draft)); } catch (_) {}
        applyProfToNpc(draft);
        if (draft.roomId && ROOMS[draft.roomId] && currentRoomId !== draft.roomId) setRoom(draft.roomId);
        else closeModal();
      };
    };
    renderForm();
  }

  const PRESETS = [
    { key: 'press', title: 'Пресс', keywords: 'пресс сжатие испытание', item: { id: 'press_russia', name: 'Пресс', w: 96, h: 68, rot: 0, color: '#1d4ed8', interactive: true, gost: 'ГОСТ 21153.2-84', method: 'Одноосное сжатие.', gameType: 'uniaxial_compression', gameTitle: 'Одноосное сжатие' } },
    { key: 'microscope', title: 'Микроскоп', keywords: 'микроскоп шлиф текстура', item: { id: 'radio_microscope', name: 'Микроскоп', w: 150, h: 150, rot: 0, color: '#0284c7', interactive: true, gost: 'Микротекстуры', method: 'Анализ микротекстур.', gameType: 'texture_match', gameTitle: 'Микротекстуры' } },
    { key: 'saw', title: 'Станок резки', keywords: 'резка пила образец', item: { id: 'saw_1', name: 'Станок резки', w: 68, h: 52, rot: 0, color: '#2563eb', interactive: true, gost: 'Подготовка образцов', method: 'Резка образцов.', gameType: 'core_cutting', gameTitle: 'Резка образцов' } },
    { key: 'coffee', title: 'Кофемашина', keywords: 'кофе кофемашина зона', item: { id: 'suite_coffee_machine', name: 'Кофемашина', w: 48, h: 36, rot: 0, color: '#ea580c', interactive: false } }
  ];

  function openHubModal() {
    openModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">Хаб оборудования</div>
          <div class="modal-tag">Вставка по ключевому слову в текущее помещение</div>
        </div>
        <button id="mClose">✕</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;gap:6px;">
          <input id="hbKw" type="text" placeholder="Ключ: пресс, микроскоп, резка, кофе" style="flex:1;background:#ffffff;color:#0f172a;border:1px solid #60a5fa;border-radius:6px;padding:6px 8px;font-size:12px;" />
          <button type="button" class="primary" id="hbGo">Вставить</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;max-height:200px;overflow-y:auto;">
          ${PRESETS.map((p, i) => `<div style="display:flex;justify-content:space-between;align-items:center;background:#f8fafc;border:1px solid #cbd5e1;border-radius:7px;padding:7px 9px;"><div><div style="font-size:12px;font-weight:600;color:#0f172a;">${p.title}</div><div style="font-size:10.5px;color:#475569;">${p.keywords}</div></div><button type="button" data-pidx="${i}" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:5px 9px;font-size:11px;font-weight:600;cursor:pointer;">Добавить</button></div>`).join('')}
        </div>
      </div>
    `);
    const insertPreset = (p) => {
      if (!p || !p.item) return;
      const eq = {
        ...p.item,
        id: `${p.item.id}_${Date.now().toString().slice(-4)}`,
        roomId: currentRoomId,
        x: 240 + ((EQUIPMENT.length * 24) % 260),
        y: 250 + ((EQUIPMENT.length * 18) % 160)
      };
      EQUIPMENT.push(eq);
      selectedEq = eq;
      syncRendererEditorState();
      updateEdInfo();
      saveEditorState();
      closeModal();
    };
    modalContent.querySelector('#mClose').onclick = closeModal;
    modalContent.querySelector('#hbGo').onclick = () => {
      const q = (modalContent.querySelector('#hbKw').value || '').trim().toLowerCase();
      const found = PRESETS.find((pr) => pr.title.toLowerCase().includes(q) || pr.keywords.toLowerCase().includes(q)) || PRESETS[0];
      insertPreset(found);
    };
    modalContent.querySelectorAll('[data-pidx]').forEach((b) => {
      b.onclick = () => insertPreset(PRESETS[Number(b.dataset.pidx)]);
    });
  }

  function openSchemeModal() {
    const cur = sch.rooms.find((r) => r.id === sch.selectedRoomId) || sch.rooms[0];
    openModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">Редактор этажа • Блок ${sch.blockLetter}</div>
          <div class="modal-tag">Номер и название помещения, описание при наведении, стены</div>
        </div>
        <button id="mClose">✕</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:9px;font-size:12px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <label>Литера блока: <input id="scB" type="text" value="${sch.blockLetter}" style="width:60px;background:#ffffff;color:#0f172a;border:1px solid #93c5fd;border-radius:5px;padding:4px 6px;" /></label>
          <button type="button" id="scW" style="background:${sch.wallDrawMode ? '#ea580c' : '#1d4ed8'};color:#fff;border:none;border-radius:6px;padding:5px 9px;font-weight:600;cursor:pointer;">
            ${sch.wallDrawMode ? 'Стены: ВКЛ (2 клика)' : 'Рисовать стену'}
          </button>
          <button type="button" id="scAdd" style="background:#0284c7;color:#fff;border:none;border-radius:6px;padding:5px 9px;font-weight:600;cursor:pointer;">+ Помещение</button>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;max-height:110px;overflow-y:auto;">
          ${sch.rooms.map((rm) => `<button type="button" data-rmid="${rm.id}" style="padding:3px 7px;border-radius:6px;border:1px solid ${cur && cur.id === rm.id ? '#ea580c' : '#93c5fd'};background:${cur && cur.id === rm.id ? '#dbeafe' : '#ffffff'};color:#0f172a;font-size:10.5px;font-weight:600;cursor:pointer;">№ ${rm.num} • ${rm.title}</button>`).join('')}
        </div>
        ${cur ? `
          <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:6px;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <label>Номер: <input id="scNum" type="text" value="${cur.num}" style="width:80px;background:#ffffff;color:#0f172a;border:1px solid #93c5fd;border-radius:5px;padding:4px 6px;" /></label>
              <label>Название: <input id="scTit" type="text" value="${cur.title}" style="width:155px;background:#ffffff;color:#0f172a;border:1px solid #93c5fd;border-radius:5px;padding:4px 6px;" /></label>
              <label>Зал:
                <select id="scTgt" style="background:#ffffff;color:#0f172a;border:1px solid #93c5fd;border-radius:5px;padding:4px 6px;">
                  ${Object.entries(ROOMS || {}).map(([k, r]) => `<option value="${k}" ${cur.targetRoomId === k ? 'selected' : ''}>${r.name}</option>`).join('')}
                </select>
              </label>
            </div>
            <label>Описание при наведении: <input id="scDsc" type="text" value="${cur.desc}" style="width:100%;background:#ffffff;color:#0f172a;border:1px solid #93c5fd;border-radius:5px;padding:4px 6px;" /></label>
            <div style="display:flex;gap:6px;">
              <button type="button" id="scIn" style="background:#1d4ed8;color:#fff;border:none;border-radius:5px;padding:4px 9px;font-weight:600;cursor:pointer;">Открыть помещение</button>
              <button type="button" id="scDel" style="background:#ea580c;color:#fff;border:none;border-radius:5px;padding:4px 9px;cursor:pointer;">Удалить</button>
            </div>
          </div>
        ` : ''}
      </div>
      <div class="modal-actions">
        <button id="mCancel">Закрыть</button>
        <button class="primary" id="mSaveS">Сохранить</button>
      </div>
    `);
    modalContent.querySelector('#mClose').onclick = closeModal;
    modalContent.querySelector('#mCancel').onclick = closeModal;
    modalContent.querySelectorAll('[data-rmid]').forEach((b) => {
      b.onclick = () => { sch.selectedRoomId = b.dataset.rmid; saveSch(); openSchemeModal(); };
    });
    const wBtn = modalContent.querySelector('#scW');
    if (wBtn) {
      wBtn.onclick = () => { sch.wallDrawMode = !sch.wallDrawMode; sch.wallStart = null; saveSch(); closeModal(); };
    }
    const addBtn = modalContent.querySelector('#scAdd');
    if (addBtn) {
      addBtn.onclick = () => {
        const n = sch.rooms.length + 1;
        const nr = { id: 'rm_' + Date.now().toString().slice(-4), num: String(110 + n), title: 'Пом. ' + (110 + n), desc: 'Помещение этажа', x: 145 + ((n * 110) % 620), y: 84, w: 96, h: 120, targetRoomId: 'floor1_corridor', accent: 'blue' };
        sch.rooms.push(nr);
        sch.selectedRoomId = nr.id;
        saveSch();
        openSchemeModal();
      };
    }
    if (cur) {
      modalContent.querySelector('#scIn').onclick = () => {
        const t = modalContent.querySelector('#scTgt').value || cur.targetRoomId;
        closeModal();
        if (t && ROOMS[t]) setRoom(t);
      };
      modalContent.querySelector('#scDel').onclick = () => {
        sch.rooms = sch.rooms.filter((r) => r.id !== cur.id);
        sch.selectedRoomId = sch.rooms[0]?.id || null;
        saveSch();
        openSchemeModal();
      };
    }
    modalContent.querySelector('#mSaveS').onclick = () => {
      const bVal = modalContent.querySelector('#scB')?.value;
      if (bVal && bVal.trim()) sch.blockLetter = bVal.trim().slice(0, 8);
      if (cur) {
        cur.num = (modalContent.querySelector('#scNum')?.value || cur.num).trim();
        cur.title = (modalContent.querySelector('#scTit')?.value || cur.title).trim();
        cur.desc = (modalContent.querySelector('#scDsc')?.value || cur.desc).trim();
        cur.targetRoomId = modalContent.querySelector('#scTgt')?.value || cur.targetRoomId;
      }
      saveSch();
      closeModal();
    };
  }

  let profBtn = document.getElementById('btnMyProfileClean');
  if (!profBtn) {
    profBtn = document.createElement('button');
    profBtn.id = 'btnMyProfileClean';
    profBtn.type = 'button';
    profBtn.textContent = 'Профиль';
    profBtn.style.cssText = 'position:fixed;top:10px;right:12px;z-index:1250;background:#1d4ed8;color:#fff;border:1px solid #93c5fd;border-radius:6px;padding:3px 9px;font-family:"Inter","Segoe UI",system-ui,sans-serif;font-size:11px;font-weight:600;cursor:pointer;';
    profBtn.onclick = openProfModal;
    document.body.appendChild(profBtn);
  }

  if (editorBar && !editorBar.querySelector('[data-stable-hub-btn]')) {
    const bHub = document.createElement('button');
    bHub.type = 'button';
    bHub.setAttribute('data-stable-hub-btn', '1');
    bHub.textContent = 'Хаб';
    bHub.style.cssText = 'background:#1e40af;color:#fff;border:none;border-radius:5px;padding:3px 8px;font-size:10.5px;font-weight:600;cursor:pointer;';
    bHub.onclick = openHubModal;
    editorBar.appendChild(bHub);

    const bPlan = document.createElement('button');
    bPlan.type = 'button';
    bPlan.setAttribute('data-stable-hub-btn', '1');
    bPlan.textContent = 'План этажа';
    bPlan.style.cssText = 'background:#0284c7;color:#fff;border:none;border-radius:5px;padding:3px 8px;font-size:10.5px;font-weight:600;cursor:pointer;';
    bPlan.onclick = openSchemeModal;
    editorBar.appendChild(bPlan);
  }

  canvas.addEventListener('mousemove', (e) => {
    const pt = getCanvasPos(e);
    if (currentRoomId !== 'floor1_corridor') { sch.hoveredRoomId = null; return; }
    sch.pointer = { x: pt.x, y: pt.y };
    const hit = sch.rooms.find((r) => pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h);
    sch.hoveredRoomId = hit ? hit.id : null;
  });

  canvas.addEventListener('click', (e) => {
    if (currentRoomId !== 'floor1_corridor') return;
    const pt = getCanvasPos(e);
    if (sch.wallDrawMode) {
      const sx = Math.round(pt.x / 10) * 10;
      const sy = Math.round(pt.y / 10) * 10;
      if (!sch.wallStart) sch.wallStart = { x: sx, y: sy };
      else {
        sch.walls.push({ x1: sch.wallStart.x, y1: sch.wallStart.y, x2: sx, y2: sy });
        sch.wallStart = null;
        saveSch();
      }
      return;
    }

    // При нажатии на помещение (включая блок со спуском вниз) открываем само помещение со своей структурой, а не сразу подвал
    const hit = sch.rooms.find((r) => pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h);
    if (hit) {
      sch.selectedRoomId = hit.id;
      saveSch();
      if (editMode) openSchemeModal();
      else if (hit.targetRoomId && ROOMS[hit.targetRoomId]) setRoom(hit.targetRoomId);
    }
  });

  applyProfToNpc(loadProf());

  window.renderStableExtensionsOverlay = function renderStableExtensionsOverlay() {
    const ctx = (typeof renderer !== 'undefined' && renderer && renderer.ctx) ? renderer.ctx : canvas.getContext('2d');
    if (!ctx) return;

    if (editMode && routeDrawingMode && selectedStaff && Array.isArray(selectedStaff.waypoints)) {
      const pts = selectedStaff.waypoints.filter((w) => w.roomId === currentRoomId);
      if (pts.length > 0) {
        ctx.save();
        ctx.strokeStyle = '#1d4ed8';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        pts.forEach((wp, idx) => {
          const sp = (renderer && typeof renderer.isIsoActive === 'function' && renderer.isIsoActive(ROOMS[currentRoomId]))
            ? renderer.worldToScreen(wp.x, wp.y, ROOMS[currentRoomId], 4)
            : { x: wp.x, y: wp.y };
          if (idx === 0) ctx.moveTo(sp.x, sp.y); else ctx.lineTo(sp.x, sp.y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
        pts.forEach((wp, idx) => {
          const sp = (renderer && typeof renderer.isIsoActive === 'function' && renderer.isIsoActive(ROOMS[currentRoomId]))
            ? renderer.worldToScreen(wp.x, wp.y, ROOMS[currentRoomId], 4)
            : { x: wp.x, y: wp.y };
          ctx.fillStyle = idx === pts.length - 1 ? '#ea580c' : '#1d4ed8';
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 10, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.font = `600 10.5px ${FONT_STACK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(idx + 1), sp.x, sp.y + 0.5);
        });
        ctx.restore();
      }
    }

    if (false && currentRoomId === 'floor1_corridor') {
      ctx.save();
      return;

      // Центральный коридор всего этажа
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(76, 216, 838, 150);
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(76, 216, 838, 150);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = `600 12px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText(`Коридор • 1 этаж • Блок ${sch.blockLetter}`, 495, 296);

      for (const r of sch.rooms) {
        const isHov = sch.hoveredRoomId === r.id;
        const isSel = sch.selectedRoomId === r.id;
        const isOrange = r.accent === 'orange';

        ctx.fillStyle = isHov ? '#dbeafe' : (isOrange ? '#fff7ed' : '#ffffff');
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = isSel ? '#ea580c' : (isOrange ? '#fb923c' : '#3b82f6');
        ctx.lineWidth = isSel ? 2 : 1.5;
        ctx.strokeRect(r.x, r.y, r.w, r.h);

        ctx.fillStyle = isOrange ? '#c2410c' : '#1e3a8a';
        ctx.font = `600 9.5px ${FONT_STACK}`;
        ctx.textAlign = 'left';
        ctx.fillText(`№ ${r.num} • ${r.title}`, r.x + 2, Math.max(17, r.y - 4), r.w - 4);

        const bw = Math.min(54, r.w - 10), bh = 18;
        const bx = r.x + r.w * 0.5 - bw * 0.5;
        const by = r.y + r.h - bh - 5;
        if (bw >= 28) {
          ctx.fillStyle = isOrange ? '#ea580c' : '#1d4ed8';
          ctx.fillRect(bx, by, bw, bh);
          ctx.fillStyle = '#ffffff';
          ctx.font = `600 9.5px ${FONT_STACK}`;
          ctx.textAlign = 'center';
          ctx.fillText('Войти', bx + bw * 0.5, by + 12);
        }
      }

      // Обозначение узла со спуском вниз внутри помещения (не перебрасывает в подвал напрямую по клику на схему)
      if (sch.downShaftMarker) {
        const s = sch.downShaftMarker;
        ctx.fillStyle = '#ffedd5';
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = '#9a3412';
        ctx.font = `600 8.5px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillText(s.label || 'Спуск вниз', s.x + s.w * 0.5, s.y + s.h * 0.5 + 3);
      }

      for (const d of sch.doors) {
        ctx.fillStyle = '#c49a6c';
        ctx.fillRect(d.x, d.y, d.w, d.h);
        ctx.strokeStyle = '#85582d';
        ctx.lineWidth = 1;
        ctx.strokeRect(d.x, d.y, d.w, d.h);
      }

      for (const w of sch.walls) { ctx.strokeStyle = '#cbb799'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(w.x1 + 2, w.y1 + 3); ctx.lineTo(w.x2 + 2, w.y2 + 3); ctx.stroke(); ctx.strokeStyle = '#efe5d6'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke(); }
      if (false && sch.walls) {
        ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke();
      }
      if (sch.wallDrawMode && sch.wallStart) {
        ctx.strokeStyle = '#ea580c';
        ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(sch.wallStart.x, sch.wallStart.y); ctx.lineTo(sch.pointer.x, sch.pointer.y); ctx.stroke();
        ctx.setLineDash([]);
      }

      const hov = sch.rooms.find((r) => r.id === sch.hoveredRoomId);
      if (hov && hov.desc) {
        const msg = `№ ${hov.num} (${hov.title}): ${hov.desc}`;
        ctx.font = `500 11.5px ${FONT_STACK}`;
        const tw = Math.min(580, ctx.measureText(msg).width + 20);
        const tx = Math.max(12, Math.min(canvas.width - tw - 12, sch.pointer.x + 12));
        const ty = Math.max(54, sch.pointer.y - 34);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(tx, ty, tw, 26);
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(tx, ty, tw, 26);
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(msg, tx + 10, ty + 13.5, tw - 20);
      }

      ctx.restore();
    }
  };
})();
// === STABLE FLOOR 1 SCHEME, SPORTS HUB, PROFILE & WAYPOINTS END ===

// === FLOOR1 SUITE WHITE-BLUE PLAN ALIGNMENT START ===
(function alignFloor1SuiteToPlanAndTheme() {
  if (window.__floor1SuiteAligned) return;
  window.__floor1SuiteAligned = true;

  const FONT_STACK = '"Inter","Segoe UI",system-ui,-apple-system,sans-serif';
  // Узкая левая часть отсека: занимает около 2/3 высоты (y: 145..435 при высоте отсека 440)
  const STAIR_HITBOX = { x: 132, y: 145, w: 86, h: 290 };

  if (ROOMS && ROOMS.floor1_suite) {
    ROOMS.floor1_suite.name = 'Блок со спуском в подвал (06–07)';
    ROOMS.floor1_suite.subtitle = '1 этаж • Лестница в левой части (~2/3) ведёт в прессовый зал';
    ROOMS.floor1_suite.isMultiSuite = false;
    ROOMS.floor1_suite.stairs = null;
    ROOMS.floor1_suite.walls = [
      { x1: 115, y1: 120, x2: 865, y2: 120, thickness: 6 },
      { x1: 115, y1: 120, x2: 115, y2: 560, thickness: 6 },
      { x1: 115, y1: 560, x2: 865, y2: 560, thickness: 6 },
      { x1: 865, y1: 120, x2: 865, y2: 560, thickness: 6 },
      { x1: 235, y1: 120, x2: 235, y2: 560, thickness: 5 },
      { x1: 355, y1: 120, x2: 355, y2: 330, thickness: 5 },
      { x1: 355, y1: 330, x2: 560, y2: 330, thickness: 5 },
      { x1: 560, y1: 120, x2: 560, y2: 560, thickness: 5 }
    ];
    ROOMS.floor1_suite.doors = [
      { x: 111, y: 240, w: 9, h: 48, color: '#c49a6c' },
      { x: 231, y: 185, w: 9, h: 44, color: '#c49a6c' },
      { x: 351, y: 245, w: 9, h: 44, color: '#c49a6c' },
      { x: 556, y: 215, w: 9, h: 46, color: '#c49a6c' },
      { x: 556, y: 420, w: 9, h: 46, color: '#c49a6c' }
    ];
  }

  // Клик по лестнице в узкой левой части переводит в прессовый зал (только плоский план; в 3D работает хит-тест спотов)
  canvas.addEventListener('click', (e) => {
    if (editMode || currentRoomId !== 'floor1_suite') return;
    if (renderer && typeof renderer.isIsoActive === 'function' && renderer.isIsoActive(ROOMS.floor1_suite)) return;
    const pt = getCanvasPos(e);
    if (
      pt.x >= STAIR_HITBOX.x &&
      pt.x <= STAIR_HITBOX.x + STAIR_HITBOX.w &&
      pt.y >= STAIR_HITBOX.y &&
      pt.y <= STAIR_HITBOX.y + STAIR_HITBOX.h
    ) {
      e.stopPropagation();
      if (ROOMS && ROOMS.press_hall) setRoom('press_hall');
    }
  }, true);

  function drawVolumetricWallSegment(ctx, x1, y1, x2, y2, thick, extrudeX, extrudeY) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Объёмная боковая грань / тень
    ctx.strokeStyle = '#cbb799';
    ctx.lineWidth = thick + 2;
    ctx.beginPath();
    ctx.moveTo(x1 + extrudeX, y1 + extrudeY);
    ctx.lineTo(x2 + extrudeX, y2 + extrudeY);
    ctx.stroke();

    // Светло-бежевая верхняя грань стены
    ctx.strokeStyle = '#efe5d6';
    ctx.lineWidth = thick;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Тонкий синий контур для читаемости границ
    ctx.strokeStyle = 'rgba(30, 58, 138, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function drawVolumetricDoor(ctx, d) {
    ctx.save();
    // Объёмная тень двери
    ctx.fillStyle = '#9c7348';
    ctx.fillRect(d.x + 2, d.y + 3, d.w, d.h);

    // Светло-коричневое полотно двери
    ctx.fillStyle = '#c49a6c';
    ctx.fillRect(d.x, d.y, d.w, d.h);

    ctx.strokeStyle = '#7c552d';
    ctx.lineWidth = 1;
    ctx.strokeRect(d.x, d.y, d.w, d.h);
    ctx.restore();
  }

  window.renderFloor1SuitePlanView = function renderFloor1SuitePlanView() { return;
    const ctx = (typeof renderer !== 'undefined' && renderer && renderer.ctx) ? renderer.ctx : canvas.getContext('2d');
    return; // Используем изометрический 3D-рендер комнаты floor1_suite

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(37, 99, 235, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = 40; gx < canvas.width; gx += 40) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, canvas.height); ctx.stroke();
    }
    for (let gy = 40; gy < canvas.height; gy += 40) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(canvas.width, gy); ctx.stroke();
    }

    const compartments = [
      { x: 115, y: 120, w: 120, h: 440, fill: '#f0f9ff', label: 'Вход и лестница' },
      { x: 235, y: 120, w: 120, h: 210, fill: '#eff6ff', label: 'Северный отсек' },
      { x: 235, y: 330, w: 325, h: 230, fill: '#f8fafc', label: 'Основной примыкающий зал' },
      { x: 355, y: 120, w: 205, h: 210, fill: '#e0f2fe', label: 'Проход и смежный отсек' },
      { x: 560, y: 120, w: 305, h: 440, fill: '#f0f9ff', label: 'Правый примыкающий отсек' }
    ];

    for (const c of compartments) {
      // Мягкий объём отсека
      ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.fillRect(c.x + 3, c.y + 4, c.w, c.h);

      ctx.fillStyle = c.fill;
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(c.x, c.y, c.w, c.h);

      ctx.fillStyle = '#1e3a8a';
      ctx.font = `600 11px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText(c.label, c.x + c.w * 0.5, c.y + 20, c.w - 14);
    }

    // Лестница в узкой левой части (~2/3 высоты отсека) -> переход в прессовый зал
    const st = STAIR_HITBOX;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(st.x + 3, st.y + 4, st.w, st.h);

    ctx.fillStyle = '#fff7ed';
    ctx.fillRect(st.x, st.y, st.w, st.h);
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(st.x, st.y, st.w, st.h);

    const stepsCount = 12;
    for (let i = 1; i < stepsCount; i++) {
      const sy = st.y + (st.h / stepsCount) * i;
      ctx.strokeStyle = i % 2 === 0 ? '#ea580c' : '#fdba74';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(st.x + 5, sy);
      ctx.lineTo(st.x + st.w - 5, sy);
      ctx.stroke();
    }

    ctx.fillStyle = '#c2410c';
    ctx.font = `600 10.5px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.fillText('Лестница • В прессовый зал', st.x + st.w * 0.5, st.y + st.h + 15);

    // Объёмные светло-бежевые стены
    for (const w of (ROOMS.floor1_suite.walls || [])) {
      drawVolumetricWallSegment(ctx, w.x1, w.y1, w.x2, w.y2, w.thickness || 6, 3, 4);
    }

    // Объёмные светло-коричневые двери
    for (const d of (ROOMS.floor1_suite.doors || [])) {
      drawVolumetricDoor(ctx, d);
    }

    const visibleStaff = (typeof npcState !== 'undefined' && Array.isArray(npcState))
      ? npcState.filter((n) => n.roomId === 'floor1_suite')
      : [];
    for (const npc of visibleStaff) {
      if (renderer && typeof renderer.drawAvatar === 'function') {
        renderer.drawAvatar(ctx, npc, false);
      }
    }

    const visibleEq = (typeof EQUIPMENT !== 'undefined' && Array.isArray(EQUIPMENT))
      ? EQUIPMENT.filter((eq) => eq.roomId === 'floor1_suite')
      : [];
    for (const eq of visibleEq) {
      if (renderer && typeof renderer.drawVolumetric25DMachine === 'function') {
        renderer.drawVolumetric25DMachine(ctx, eq, false);
      }
    }

    ctx.restore();
  };
})();
// === FLOOR1 SUITE WHITE-BLUE PLAN ALIGNMENT END ===

// === FLOOR 1 VOLUMETRIC RENDERING UPGRADE START ===
(function applyFloor1VolumetricPatch() {
  if (window.__floor1VolumetricPatchApplied) return;
  window.__floor1VolumetricPatchApplied = true;

  const FONT_STACK = '"Inter","Segoe UI",system-ui,-apple-system,sans-serif';

  function drawVolWall(ctx, x1, y1, x2, y2, thick) {
    const w = thick || 5;
    const liftX = -2.5;
    const liftY = -6.0;
    const shX = 4.0;
    const shY = 5.5;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Тень стены на полу
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.lineWidth = w + 3;
    ctx.beginPath();
    ctx.moveTo(x1 + shX, y1 + shY);
    ctx.lineTo(x2 + shX, y2 + shY);
    ctx.stroke();

    // Объёмная боковая грань высоты стены
    ctx.strokeStyle = '#cbb799';
    ctx.lineWidth = w + 2.5;
    ctx.beginPath();
    ctx.moveTo(x1 + liftX * 0.5, y1 + liftY * 0.5);
    ctx.lineTo(x2 + liftX * 0.5, y2 + liftY * 0.5);
    ctx.stroke();

    // Светло-бежевая верхняя плоскость стены
    ctx.strokeStyle = '#f3eadc';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1 + liftX, y1 + liftY);
    ctx.lineTo(x2 + liftX, y2 + liftY);
    ctx.stroke();

    // Аккуратная синяя кромка
    ctx.strokeStyle = 'rgba(29, 78, 216, 0.36)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1 + liftX, y1 + liftY);
    ctx.lineTo(x2 + liftX, y2 + liftY);
    ctx.stroke();

    ctx.restore();
  }

  function drawVolDoor(ctx, d) {
    const liftX = -2.5;
    const liftY = -6.0;
    const dx = d.x + liftX;
    const dy = d.y + liftY;

    ctx.save();
    // Тень двери
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.fillRect(dx + 3, dy + 4, d.w, d.h);

    // Коробка / объёмный торец
    ctx.fillStyle = '#9c7348';
    ctx.fillRect(dx - 1, dy - 1, d.w + 2, d.h + 2);

    // Светло-коричневое полотно двери
    const grad = ctx.createLinearGradient(dx, dy, dx + d.w, dy + d.h);
    grad.addColorStop(0, '#d6ad7e');
    grad.addColorStop(1, '#b88958');
    ctx.fillStyle = grad;
    ctx.fillRect(dx, dy, d.w, d.h);

    ctx.strokeStyle = '#7c552d';
    ctx.lineWidth = 1;
    ctx.strokeRect(dx, dy, d.w, d.h);
    ctx.restore();
  }

  function drawVolRoom(ctx, r, isHov, isSel) {
    const isOrange = r.accent === 'orange';
    const liftX = -2;
    const liftY = -4;

    ctx.save();
    // Тень под помещением
    ctx.fillStyle = 'rgba(15, 23, 42, 0.11)';
    ctx.fillRect(r.x + 4, r.y + 5, r.w, r.h);

    // Объёмный край плиты помещения
    ctx.fillStyle = isOrange ? '#fed7aa' : '#bfdbfe';
    ctx.fillRect(r.x + liftX * 0.5, r.y + liftY * 0.5, r.w, r.h);

    // Поверхность помещения в бело-синих тонах (или с оранжевым акцентом)
    ctx.fillStyle = isHov ? (isOrange ? '#ffedd5' : '#dbeafe') : (isOrange ? '#fffaf5' : '#ffffff');
    ctx.fillRect(r.x + liftX, r.y + liftY, r.w, r.h);

    // Внутренняя фаска
    ctx.strokeStyle = isOrange ? 'rgba(234, 88, 12, 0.25)' : 'rgba(59, 130, 246, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x + liftX + 2, r.y + liftY + 2, Math.max(0, r.w - 4), Math.max(0, r.h - 4));

    // Контур помещения
    ctx.strokeStyle = isSel ? '#ea580c' : (isOrange ? '#f97316' : '#3b82f6');
    ctx.lineWidth = isSel ? 2.2 : 1.5;
    ctx.strokeRect(r.x + liftX, r.y + liftY, r.w, r.h);

    // Подпись номера и краткого названия
    ctx.fillStyle = isOrange ? '#c2410c' : '#1e3a8a';
    ctx.font = `600 9.5px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.fillText(`№ ${r.num} • ${r.title}`, r.x + liftX + 2, Math.max(17, r.y + liftY - 4), r.w - 4);

    // Объёмная кнопка "Войти"
    const bw = Math.min(54, r.w - 10);
    const bh = 18;
    const bx = r.x + liftX + r.w * 0.5 - bw * 0.5;
    const by = r.y + liftY + r.h - bh - 5;
    if (bw >= 28) {
      ctx.fillStyle = isOrange ? '#9a3412' : '#1e3a8a';
      ctx.fillRect(bx, by + 2, bw, bh);
      ctx.fillStyle = isOrange ? '#ea580c' : '#1d4ed8';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#ffffff';
      ctx.font = `600 9.5px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText('Войти', bx + bw * 0.5, by + 12);
    }

    ctx.restore();
  }

  window.renderFloor1VolumetricDepth = function renderFloor1VolumetricDepth() { return;
    const ctx = (typeof renderer !== 'undefined' && renderer && renderer.ctx) ? renderer.ctx : canvas.getContext('2d');
    if (!ctx || currentRoomId !== 'floor1_corridor') return;

    const sch = window.__floor1SchemeState;
    if (!sch) return;

    ctx.save();
    // Чистый белый фон с мягкой сеткой
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(37, 99, 235, 0.05)';
    ctx.lineWidth = 1;
    for (let gx = 40; gx < canvas.width; gx += 40) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, canvas.height); ctx.stroke();
    }
    for (let gy = 40; gy < canvas.height; gy += 40) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(canvas.width, gy); ctx.stroke();
    }

    // Объёмный коридор с тенью и градиентом
    ctx.fillStyle = 'rgba(15, 23, 42, 0.09)';
    ctx.fillRect(80, 220, 838, 150);

    const corGrad = ctx.createLinearGradient(76, 216, 76, 366);
    corGrad.addColorStop(0, '#dbeafe');
    corGrad.addColorStop(0.5, '#eff6ff');
    corGrad.addColorStop(1, '#dbeafe');
    ctx.fillStyle = corGrad;
    ctx.fillRect(76, 216, 838, 150);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(76, 216, 838, 150);

    // Тень от верхней стены на пол коридора
    const topShadow = ctx.createLinearGradient(0, 216, 0, 240);
    topShadow.addColorStop(0, 'rgba(30, 58, 138, 0.16)');
    topShadow.addColorStop(1, 'rgba(30, 58, 138, 0)');
    ctx.fillStyle = topShadow;
    ctx.fillRect(76, 216, 838, 24);

    ctx.fillStyle = '#1e3a8a';
    ctx.font = `600 12px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.fillText(`Коридор • 1 этаж • Блок ${sch.blockLetter}`, 495, 296);

    // Помещения
    for (const r of sch.rooms) {
      const isHov = sch.hoveredRoomId === r.id;
      const isSel = sch.selectedRoomId === r.id;
      drawVolRoom(ctx, r, isHov, isSel);
    }

    // Узел со спуском вниз (оранжевый акцент)
    if (sch.downShaftMarker) {
      const s = sch.downShaftMarker;
      ctx.fillStyle = 'rgba(154, 52, 18, 0.16)';
      ctx.fillRect(s.x + 2, s.y + 3, s.w, s.h);

      ctx.fillStyle = '#fff7ed';
      ctx.fillRect(s.x - 1, s.y - 2, s.w, s.h);
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(s.x - 1, s.y - 2, s.w, s.h);

      for (let i = 1; i < 5; i++) {
        const sy = s.y - 2 + (s.h / 5) * i;
        ctx.strokeStyle = 'rgba(234, 88, 12, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(s.x + 2, sy);
        ctx.lineTo(s.x + s.w - 4, sy);
        ctx.stroke();
      }

      ctx.fillStyle = '#9a3412';
      ctx.font = `600 8.5px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText(s.label || 'Спуск вниз', s.x - 1 + s.w * 0.5, s.y - 2 + s.h * 0.5 + 3);
    }

    // Объёмные светло-бежевые стены
    for (const w of sch.walls) {
      drawVolWall(ctx, w.x1, w.y1, w.x2, w.y2, w.thickness || 5);
    }
    if (sch.wallDrawMode && sch.wallStart) {
      ctx.strokeStyle = '#ea580c';
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(sch.wallStart.x, sch.wallStart.y);
      ctx.lineTo(sch.pointer.x, sch.pointer.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Объёмные светло-коричневые двери
    for (const d of sch.doors) {
      drawVolDoor(ctx, d);
    }

    // Тултип при наведении
    const hov = sch.rooms.find((r) => r.id === sch.hoveredRoomId);
    if (hov && hov.desc) {
      const msg = `№ ${hov.num} (${hov.title}): ${hov.desc}`;
      ctx.font = `500 11.5px ${FONT_STACK}`;
      const tw = Math.min(580, ctx.measureText(msg).width + 20);
      const tx = Math.max(12, Math.min(canvas.width - tw - 12, sch.pointer.x + 12));
      const ty = Math.max(54, sch.pointer.y - 34);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.fillRect(tx + 2, ty + 3, tw, 26);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(tx, ty, tw, 26);
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(tx, ty, tw, 26);
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(msg, tx + 10, ty + 13.5, tw - 20);
    }

    ctx.restore();
  };
})();
// === FLOOR 1 VOLUMETRIC RENDERING UPGRADE END ===

// === FLOOR1 3D SCREEN HITTEST HOOK START ===
(function attachFloor1AccurateHitTest() {
  if (window.__floor1AccurateHitAttached) return;
  window.__floor1AccurateHitAttached = true;

  function toCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height
    };
  }

  function findHitOnFloor1(e) {
    const room = ROOMS[currentRoomId];
    if (!room) return null;
    const pt = toCanvasCoords(e);

    if (renderer && typeof renderer.isIsoActive === 'function' && renderer.isIsoActive(room) && typeof renderer.hitTestFloor1Full3D === 'function') {
      return renderer.hitTestFloor1Full3D(pt.x, pt.y, room);
    }

    const sch = window.__floor1SchemeState;
    if (!sch || !Array.isArray(sch.rooms)) return null;
    for (let i = sch.rooms.length - 1; i >= 0; i--) {
      const r = sch.rooms[i];
      if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) {
        return { kind: 'room3d', data: r };
      }
    }
    return null;
  }

  canvas.addEventListener('mousemove', (e) => {
    if (currentRoomId !== 'floor1_corridor' && currentRoomId !== 'floor1_suite') return;
    const hit = findHitOnFloor1(e);
    const sch = window.__floor1SchemeState;
    if (sch) {
      sch.pointer = { x: e.clientX, y: e.clientY };
      sch.hoveredRoomId = hit && hit.kind === 'room3d' ? hit.data.id : null;
    }
    hoveredItem = hit ? hit.data : null;
    canvas.style.cursor = hit ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (e) => {
    if (editMode) return;
    if (false && currentRoomId !== 'floor1_corridor' && currentRoomId !== 'floor1_suite') return;
    const hit = findHitOnFloor1(e);
    if (!hit) return;

    e.stopImmediatePropagation();
    if (hit.kind === 'spot3d' && hit.data) {
      if (typeof window.__handleFloor1SpotClick === 'function') {
        window.__handleFloor1SpotClick(hit.data);
      } else if (hit.data.targetRoomId && ROOMS[hit.data.targetRoomId]) {
        setRoom(hit.data.targetRoomId);
      }
      return;
    }
    if (hit.kind === 'stair3d') {
      if (ROOMS.press_hall) setRoom('press_hall');
      return;
    }
    if (hit.kind === 'shaft') {
      if (ROOMS.floor1_suite) setRoom('floor1_suite');
      return;
    }
    if (hit.kind === 'room3d' && hit.data && hit.data.targetRoomId && ROOMS[hit.data.targetRoomId]) {
      setRoom(hit.data.targetRoomId);
    }
  }, true);
})();
// === FLOOR1 3D SCREEN HITTEST HOOK END ===

// === FLOOR1 SUITE STAIRS & STAFF ROUTE CONTROL FIX START ===
(function fixSuiteStairsAndStaffControls() {
  if (window.__suiteStairsAndStaffControlsFixed) return;
  window.__suiteStairsAndStaffControlsFixed = true;

  // При двойном клике по сотруднику в режиме редактора открываем его профиль/настройку (одиночный клик — выделение и перетаскивание)
  canvas.addEventListener('dblclick', (e) => {
    if (!editMode || routeDrawingMode) return;
    const { x, y } = getCanvasPos(e);
    const hit = hitTestStaff(x, y);
    if (hit && hit.data) {
      e.stopImmediatePropagation();
      selectedStaff = hit.data;
      renderer.routeEditStaff = selectedStaff;
      updateEdInfo();
      openStaffEditorModal(hit.data);
    }
  }, true);

  // Добавляем кнопку "⚙ Настроить" в редактор для выбранного сотрудника
  if (editorBar && !editorBar.querySelector('#edCfgStaff')) {
    const btnCfg = document.createElement('button');
    btnCfg.id = 'edCfgStaff';
    btnCfg.type = 'button';
    btnCfg.textContent = '⚙ Сотрудник';
    btnCfg.style.cssText = 'display:none;background:#0f766e;color:#fff;border:none;border-radius:5px;padding:5px 8px;font-size:10.5px;font-weight:700;cursor:pointer;';
    btnCfg.onclick = () => {
      const target = selectedStaff || npcState.find((n) => n.roomId === currentRoomId) || npcState[0];
      if (target) openStaffEditorModal(target);
    };
    editorBar.insertBefore(btnCfg, edExport);

    const origUpdateEdInfo = updateEdInfo;
    updateEdInfo = function patchedUpdateEdInfo() {
      origUpdateEdInfo();
      btnCfg.style.display = (editMode && edTool === 'eq') ? 'inline-block' : 'none';
    };
  }

  // Отрисовываем лестницу в узкой левой части (около 2/3 высоты) в комнате floor1_suite поверх 3D-макета
  const origRenderExt = window.renderStableExtensionsOverlay;
  window.renderStableExtensionsOverlay = function patchedRenderExt() {
    if (typeof origRenderExt === 'function') origRenderExt();
    if (currentRoomId !== 'floor1_suite') return;
    const ctx = (renderer && renderer.ctx) ? renderer.ctx : canvas.getContext('2d');
    if (!ctx) return;

    const stX = 500, stY = 100, stW = 180, stH = 120;
    const isIso = renderer && typeof renderer.isIsoActive === 'function' && renderer.isIsoActive(ROOMS.floor1_suite);

    ctx.save();
    if (isIso && typeof renderer._drawIsoPrism === 'function') {
      renderer._drawIsoPrism(ctx, ROOMS.floor1_suite, stX, stY, stW, stH, 10, 14, '#fff7ed', '#fdba74', '#ea580c', '#c2410c', 0.96);
      for (let i = 1; i < 10; i++) {
        const sy = stY + (stH / 10) * i;
        renderer._drawIsoPrism(ctx, ROOMS.floor1_suite, stX + 8, sy, stW - 16, 6, 24, 3, '#fed7aa', '#ea580c', '#c2410c', 'rgba(154,52,18,0.35)', 0.95);
      }
      const sp = renderer.worldToScreen(stX + stW * 0.5, stY + stH * 0.5, ROOMS.floor1_suite, 32);
      ctx.fillStyle = '#9a3412';
      ctx.font = '600 10px "Inter","Segoe UI",system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Лестница в прессовый зал', sp.x, sp.y);
    } else {
      ctx.fillStyle = '#fff7ed';
      ctx.fillRect(stX, stY, stW, stH);
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 2;
      ctx.strokeRect(stX, stY, stW, stH);
      for (let i = 1; i < 10; i++) {
        const sy = stY + (stH / 10) * i;
        ctx.beginPath(); ctx.moveTo(stX + 6, sy); ctx.lineTo(stX + stW - 6, sy); ctx.stroke();
      }
      ctx.fillStyle = '#9a3412';
      ctx.font = '600 10px "Inter","Segoe UI",system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Лестница в прессовый зал', stX + stW * 0.5, stY + stH + 14);
    }
    ctx.restore();
  };

  // Клик по лестнице в floor1_suite переводит в прессовый зал
  canvas.addEventListener('click', (e) => {
    if (editMode || currentRoomId !== 'floor1_suite') return;
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    const room = ROOMS.floor1_suite;
    const x0 = 28, y0 = 36;
    const stX = x0 + 44, stY = y0 + 52, stW = 76, stH = 245;

    let hitStairs = false;
    if (renderer && typeof renderer.isIsoActive === 'function' && renderer.isIsoActive(room)) {
      const pts = [
        renderer.worldToScreen(stX, stY, room, 24),
        renderer.worldToScreen(stX + stW, stY, room, 24),
        renderer.worldToScreen(stX + stW, stY + stH, room, 24),
        renderer.worldToScreen(stX, stY + stH, room, 24)
      ];
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
        if (((yi > sy) !== (yj > sy)) && (sx < (xj - xi) * (sy - yi) / ((yj - yi) || 1e-6) + xi)) {
          inside = !inside;
        }
      }
      hitStairs = inside;
    } else {
      const wp = renderer.screenToWorld(sx, sy, room);
      hitStairs = wp.x >= stX && wp.x <= stX + stW && wp.y >= stY && wp.y <= stY + stH;
    }

    if (hitStairs && ROOMS.press_hall) {
      e.stopImmediatePropagation();
      setRoom('press_hall');
    }
  }, true);
})();
// === FLOOR1 SUITE STAIRS & STAFF ROUTE CONTROL FIX END ===

// === SANYA (ELECTRICIAN + MINIGAMES) & MAXIM (OFFICE 2 MONITORS) START ===
(function initElectricianAndOfficeCharacters() {
  if (window.__electricianAndOfficeInit) return;
  window.__electricianAndOfficeInit = true;

  if (Array.isArray(npcState)) {
    if (!npcState.some((n) => n.id === 'emp_sanya')) {
      npcState.push({
        id: 'emp_sanya',
        name: 'Саня',
        role: 'Электронщик (3D-печать и пайка)',
        status: 'Настраивает 3D-принтер и паяльную станцию',
        color: '#0284c7',
        avatar: { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' },
        roomId: 'floor1_suite',
        x: 185,
        y: 395,
        waypoints: [
          { roomId: 'floor1_suite', x: 185, y: 395 },
          { roomId: 'floor1_suite', x: 162, y: 378 },
          { roomId: 'floor1_suite', x: 208, y: 378 }
        ],
        wpIndex: 0,
        waitTimer: 30
      });
    }
    if (!npcState.some((n) => n.id === 'emp_maxim')) {
      npcState.push({
        id: 'emp_maxim',
        name: 'Максим',
        role: 'Специалист офиса (2 монитора и ПК)',
        status: 'Работает за столом с двумя мониторами',
        color: '#1d4ed8',
        avatar: { hair: '#334155', shirt: '#1d4ed8', skin: '#f1c29b', pants: '#1e293b', skinId: 'classic' },
        roomId: 'floor1_suite',
        x: 365,
        y: 395,
        waypoints: [
          { roomId: 'floor1_suite', x: 365, y: 395 },
          { roomId: 'floor1_suite', x: 350, y: 382 },
          { roomId: 'floor1_suite', x: 385, y: 382 }
        ],
        wpIndex: 0,
        waitTimer: 35
      });
    }
  }

  // Мини-игры у Сани (3D-принтер и паяльная станция) при клике в кабинете электрика
  canvas.addEventListener('click', (e) => {
    if (editMode || currentRoomId !== 'floor1_suite') return;
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    const wp = renderer.screenToWorld(sx, sy, ROOMS.floor1_suite);

    // Клик по зоне 3D-принтера (x: 145..178, y: 345..376)
    if (wp.x >= 142 && wp.x <= 180 && wp.y >= 342 && wp.y <= 380) {
      e.stopImmediatePropagation();
      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">3D-принтер • Кабинет электрика (Саня)</div>
            <div class="modal-tag">Мини-игра калибровки и печати оснастки</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
          <div>Саня печатает держатели датчиков и корпуса. Выбери режим калибровки стола перед запуском слоя:</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="mg3dBed" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:7px 11px;font-weight:600;cursor:pointer;">Выровнять стол (0.05 мм)</button>
            <button type="button" id="mg3dTemp" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:7px 11px;font-weight:600;cursor:pointer;">Прогреть сопло (215°C)</button>
          </div>
          <div id="mg3dRes" style="color:#1e3a8a;font-weight:600;">Статус: Ожидание калибровки</div>
        </div>
      `);
      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#mg3dBed').onclick = () => {
        modalContent.querySelector('#mg3dRes').textContent = 'Стол выровнен по 5 точкам — первый слой ложится ровно!';
      };
      modalContent.querySelector('#mg3dTemp').onclick = () => {
        modalContent.querySelector('#mg3dRes').textContent = 'Сопло 215°C и стол 60°C — экструзия стабильна!';
      };
      return;
    }

    // Клик по зоне паяльной станции (x: 188..224, y: 345..376)
    if (wp.x >= 186 && wp.x <= 226 && wp.y >= 342 && wp.y <= 380) {
      e.stopImmediatePropagation();
      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">Паяльная станция • Кабинет электрика (Саня)</div>
            <div class="modal-tag">Мини-игра пайки и проверки контактов</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
          <div>Проверь температуру жала и прозвонку шлейфа датчиков:</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="mgSoldHeat" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:7px 11px;font-weight:600;cursor:pointer;">Задать 340°C</button>
            <button type="button" id="mgSoldTest" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:7px 11px;font-weight:600;cursor:pointer;">Прозвонить контакт</button>
          </div>
          <div id="mgSoldRes" style="color:#9a3412;font-weight:600;">Состояние: Жало готово к работе</div>
        </div>
      `);
      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#mgSoldHeat').onclick = () => {
        modalContent.querySelector('#mgSoldRes').textContent = 'Температура 340°C стабилизирована — припой растекается чисто!';
      };
      modalContent.querySelector('#mgSoldTest').onclick = () => {
        modalContent.querySelector('#mgSoldRes').textContent = 'Сопротивление 0.1 Ом — пайка надёжная, замыканий нет.';
      };
    }
  }, true);
})();
// === SANYA (ELECTRICIAN + MINIGAMES) & MAXIM (OFFICE 2 MONITORS) END ===

// === FULL 3D FLOOR 1 OFFICES, SITTING AVATARS, MINIGAMES & LAB WORKFLOW START ===
(function initFull3DOfficesAndWorkflow() {
  if (window.__full3DOfficesAndWorkflowInit) return;
  window.__full3DOfficesAndWorkflowInit = true;

  const FONT = '"Inter","Segoe UI",system-ui,-apple-system,sans-serif';
  const MEETINGS_KEY = 'labtwin_map_meetings_v2';
  const WORKFLOW_KEY = 'labtwin_sample_cycle_v1';

  // Регистрируем помещения 1-го этажа в ROOMS
  ROOMS.floor1_suite = {
    ...ROOMS.floor1_suite,
    id: 'floor1_suite',
    floorId: 'floor_1',
    name: 'Чайхона',
    subtitle: '1 этаж • Спуск в прессовый зал, кухонька (К), кофемашина, Саня (3D-принтер, пайка) и Максим (2 монитора)',
    width: 960,
    height: 680,
    isoCorner: 'bottom_right',
    isMultiSuite: false,
    stairs: null,
    walls: [],
    doors: [],
    exits: [
      { targetRoomId: 'floor1_corridor', label: '1 этаж • Коридор этажа', hint: 'Выйти в коридор 1 этажа' },
      { targetRoomId: 'press_hall', label: 'Подвал (-1 этаж) • Прессовый зал', hint: 'Спуститься по лестнице в прессовый зал' }
    ]
  };

  ROOMS.floor1_nails = {
    id: 'floor1_nails',
    floorId: 'floor_1',
    name: 'Кабинет (Гвозди)',
    subtitle: '1 этаж • Кабинет справа от зоны отдыха — можно пообщаться и сломать стальной гвоздь',
    width: 820,
    height: 680,
    isoCorner: 'bottom_right',
    zones: [],
    walls: [],
    exits: [
      { targetRoomId: 'floor1_corridor', label: '1 этаж • Коридор этажа', hint: 'Выйти обратно в коридор 1 этажа' }
    ]
  };

  ROOMS.floor1_openspace = {
    id: 'floor1_openspace',
    floorId: 'floor_1',
    name: 'Большой офис (4 рабочих места)',
    subtitle: '1 этаж • Просторный зал: 4 сотрудника сидят за компьютерами с двумя мониторами каждый',
    width: 960,
    height: 680,
    isoCorner: 'bottom_right',
    zones: [],
    walls: [],
    exits: [
      { targetRoomId: 'floor1_corridor', label: '1 этаж • Коридор этажа', hint: 'Выйти обратно в коридор 1 этажа' }
    ]
  };

  ROOMS.floor1_gym_office = {
    id: 'floor1_gym_office',
    floorId: 'floor_1',
    name: 'Кабинет со штангой',
    subtitle: '1 этаж • Кабинет через один от Чайхоны с внутренним отсеком и небольшой штангой',
    width: 860,
    height: 680,
    isoCorner: 'bottom_right',
    zones: [],
    walls: [],
    exits: [
      { targetRoomId: 'floor1_corridor', label: '1 этаж • Коридор этажа', hint: 'Выйти обратно в коридор 1 этажа' }
    ]
  };

  // Добавляем сотрудников с позами (посадка за ПК, штанга, мастерская)
  function seedOfficeStaff() {
    if (!Array.isArray(npcState)) return;
    const upsert = (spec) => {
      let existing = npcState.find((n) => n.id === spec.id);
      if (!existing) {
        npcState.push({
          ...spec,
          waypoints: [{ roomId: spec.roomId, x: spec.x, y: spec.y }],
          wpIndex: 0,
          waitTimer: 999999
        });
      } else {
        Object.assign(existing, spec);
        // Сотрудники, привязанные к рабочему месту, стоят/сидят на месте и выполняют своё действие.
        existing.waypoints = [{ roomId: spec.roomId, x: spec.x, y: spec.y }];
        existing.wpIndex = 0;
        existing.waitTimer = 999999;
      }
    };

    // Чайхона: Саня (у стола с 3D-принтером/пайкой) и Максим (сидит за 2 мониторами)
    upsert({
      id: 'emp_sanya',
      name: 'Саня',
      role: 'Электронщик (3D-принтер и паяльная станция)',
      status: 'Калибрует 3D-принтер и паяет шлейф датчиков',
      color: '#0284c7',
      pose: 'stand',
      activityCycle: ['printer', 'soldering'],
      avatar: { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#0f172a' },
      roomId: 'floor1_suite',
      x: 178,
      y: 452
    });

    upsert({
      id: 'emp_maxim',
      name: 'Максим',
      role: 'Специалист офиса (2 монитора)',
      status: 'Сидит за столом с двумя мониторами, оформляет протоколы',
      color: '#1d4ed8',
      pose: 'sit_type',
      activity: 'typing',
      avatar: { hair: '#334155', shirt: '#1d4ed8', skin: '#f1c29b', pants: '#1e293b' },
      roomId: 'floor1_suite',
      x: 612,
      y: 458
    });

    // Кабинет с гвоздями
    upsert({
      id: 'emp_nails_master',
      name: 'Артём',
      role: 'Инженер (любитель ломать гвозди)',
      status: 'Ждёт гостей пообщаться и погнуть стальные гвозди',
      color: '#ea580c',
      pose: 'sit_type',
      avatar: { hair: '#0f172a', shirt: '#ea580c', skin: '#f1c29b', pants: '#1e293b' },
      roomId: 'floor1_nails',
      x: 215,
      y: 205
    });

    // Большой опенспейс: 4 человека сидят за столами с 2 мониторами
    const openPeople = [
      ['emp_os_1', 'Елена', 'Инженер-расчётчик', '#0284c7', 195, 208],
      ['emp_os_2', 'Дмитрий', 'Геомеханик-аналитик', '#1d4ed8', 535, 208],
      ['emp_os_3', 'Алексей', 'Специалист БД испытаний', '#0f766e', 195, 398],
      ['emp_os_4', 'Ольга', 'Ведущий инженер качества', '#4f46e5', 535, 398]
    ];
    for (const [id, name, role, shirt, x, y] of openPeople) {
      upsert({
        id,
        name,
        role,
        status: 'Печатает на клавиатуре, сверяет данные на двух мониторах',
        color: shirt,
        pose: 'sit_type',
        activity: 'typing',
        avatar: { hair: '#1e293b', shirt, skin: '#f1c29b', pants: '#0f172a' },
        roomId: 'floor1_openspace',
        x,
        y
      });
    }

    // Кабинет со штангой
    upsert({
      id: 'emp_gym_guy',
      name: 'Денис',
      role: 'Специалист (внутренний отсек со штангой)',
      status: 'Делает подход с небольшой штангой в перерыве',
      color: '#16a34a',
      pose: 'lift_barbell',
      avatar: { hair: '#292524', shirt: '#16a34a', skin: '#f1c29b', pants: '#0f172a' },
      roomId: 'floor1_gym_office',
      x: 580,
      y: 275
    });
  }

  seedOfficeStaff();

  // ==================== СКВОЗНОЙ ОБУЧАЮЩИЙ ЦИКЛ ПРОБЫ ====================
  const CYCLE_STEPS = [
    { id: 'intake', roomId: 'core_opening', title: '1. Приёмка и разметка керна', desc: 'Вскрой ящики с керном, сверь глубины и разметь интервалы под образцы.' },
    { id: 'prep', roomId: 'sample_prep', title: '2. Распиловка, шлифовка и крио/сушка', desc: 'Выпили цилиндры нужного H/D, отшлифуй торцы и выдержи в камере.' },
    { id: 'test', roomId: 'press_hall', title: '3. Механические испытания (Сжатие / Сдвиг / Vp-Vs)', desc: 'Проведи серию испытаний на прессах и ультразвуковом стенде.' },
    { id: 'report', roomId: 'floor1_openspace', title: '4. Обработка и выдача протокола', desc: 'Сформируй сводный отчёт по пробе с расчётными показателями.' }
  ];

  function loadCycle() {
    try {
      const raw = localStorage.getItem(WORKFLOW_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { done: {}, sampleCode: 'КРН-2026-048', rockType: 'Габбро-долерит' };
  }

  function saveCycle(st) {
    try { localStorage.setItem(WORKFLOW_KEY, JSON.stringify(st)); } catch (_) {}
  }

  let cycleState = loadCycle();

  function openCycleTrackerModal() {
    const doneCount = CYCLE_STEPS.filter((s) => cycleState.done[s.id]).length;
    const stepsHtml = CYCLE_STEPS.map((st) => {
      const isDone = Boolean(cycleState.done[st.id]);
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;background:${isDone ? '#ecfdf5' : '#f8fafc'};border:1px solid ${isDone ? '#10b981' : '#cbd5e1'};border-radius:8px;padding:8px 10px;">
          <div>
            <div style="font-size:12.5px;font-weight:700;color:#0f172a;">${isDone ? '✔ ' : ''}${st.title}</div>
            <div style="font-size:11px;color:#475569;margin-top:2px;">${st.desc}</div>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" data-go-step="${st.roomId}" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:5px 9px;font-size:11px;font-weight:600;cursor:pointer;">В зал</button>
            <button type="button" data-toggle-step="${st.id}" style="background:${isDone ? '#059669' : '#ea580c'};color:#fff;border:none;border-radius:6px;padding:5px 9px;font-size:11px;font-weight:600;cursor:pointer;">${isDone ? 'Готово' : 'Отметить'}</button>
          </div>
        </div>
      `;
    }).join('');

    const protocolHtml = doneCount === CYCLE_STEPS.length
      ? `<div style="background:#eff6ff;border:1px solid #3b82f6;border-radius:8px;padding:10px;color:#1e3a8a;font-size:12px;">
          <div style="font-weight:700;margin-bottom:4px;">📄 Итоговый протокол испытаний сформирован (${cycleState.sampleCode})</div>
          <div>Порода: <strong>${cycleState.rockType}</strong> • $\\sigma_{сж} = 148.4$ МПа • $E = 64.2$ ГПа • $\\nu = 0.24$ • $V_p = 5620$ м/с</div>
        </div>`
      : `<div style="font-size:11.5px;color:#64748b;">Выполнено этапов: ${doneCount} из ${CYCLE_STEPS.length}. Пройди все 4 этапа, чтобы сформировать итоговый протокол.</div>`;

    openModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">Цикл пробы: ${cycleState.sampleCode} (${cycleState.rockType})</div>
          <div class="modal-tag">Обучающий маршрут от приёмки керна до выдачи результатов</div>
        </div>
        <button id="mClose">✕</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:8px;">
        ${stepsHtml}
        ${protocolHtml}
      </div>
      <div class="modal-actions">
        <button type="button" id="mResetCycle">Сбросить цикл</button>
        <button class="primary" id="mClose2">Закрыть</button>
      </div>
    `);

    modalContent.querySelector('#mClose').onclick = closeModal;
    modalContent.querySelector('#mClose2').onclick = closeModal;
    modalContent.querySelector('#mResetCycle').onclick = () => {
      cycleState.done = {};
      saveCycle(cycleState);
      openCycleTrackerModal();
    };
    modalContent.querySelectorAll('[data-go-step]').forEach((b) => {
      b.onclick = () => {
        const target = b.dataset.goStep;
        closeModal();
        if (ROOMS[target]) setRoom(target);
      };
    });
    modalContent.querySelectorAll('[data-toggle-step]').forEach((b) => {
      b.onclick = () => {
        const sid = b.dataset.toggleStep;
        cycleState.done[sid] = !cycleState.done[sid];
        saveCycle(cycleState);
        openCycleTrackerModal();
      };
    });
  }

  if (!document.getElementById('btnCycleTracker')) {
    const cBtn = document.createElement('button');
    cBtn.id = 'btnCycleTracker';
    cBtn.type = 'button';
    cBtn.textContent = '📋 Цикл пробы';
    cBtn.style.cssText = 'position:fixed;top:10px;right:88px;z-index:1250;background:#ea580c;color:#fff;border:1px solid #fdba74;border-radius:6px;padding:3px 9px;font-family:"Inter","Segoe UI",system-ui,sans-serif;font-size:11px;font-weight:700;cursor:pointer;';
    cBtn.onclick = openCycleTrackerModal;
    document.body.appendChild(cBtn);
  }

  // ==================== МИНИ-ИГРЫ НОВЫХ КАБИНЕТОВ ====================
  function openOfficeMiniGame(kind) {
    openSkillGame(kind);
    return;
    if (kind === 'nails') {
      let bend = 0;
      const renderNails = () => {
        const broken = bend >= 100;
        openModal(`
          <div class="modal-header">
            <div>
              <div class="modal-title">Кабинет Артёма • Мини-игра «Сломай гвоздь»</div>
              <div class="modal-tag">Пообщаться и согнуть стальной гвоздь 200 мм</div>
            </div>
            <button id="mClose">✕</button>
          </div>
          <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
            <div>Усталость металла: <strong>${Math.min(100, bend)}%</strong></div>
            <div style="width:100%;height:14px;background:#e2e8f0;border-radius:7px;overflow:hidden;">
              <div style="width:${Math.min(100, bend)}%;height:100%;background:${broken ? '#16a34a' : '#ea580c'};transition:width 0.15s;"></div>
            </div>
            <div style="color:${broken ? '#15803d' : '#1e3a8a'};font-weight:600;">
              ${broken ? '💥 Хруст! Стальной гвоздь сломан пополам — отличный результат!' : 'Нажимай «Согнуть / Разогнуть», чтобы довести металл до излома.'}
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" id="btnBendNail" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:7px 13px;font-weight:700;cursor:pointer;">💪 Согнуть / Разогнуть</button>
              <button type="button" id="btnNewNail" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:7px 13px;font-weight:600;cursor:pointer;">Новый гвоздь</button>
            </div>
          </div>
        `);
        modalContent.querySelector('#mClose').onclick = closeModal;
        modalContent.querySelector('#btnBendNail').onclick = () => { bend += 25; renderNails(); };
        modalContent.querySelector('#btnNewNail').onclick = () => { bend = 0; renderNails(); };
      };
      renderNails();
      return;
    }

    if (kind === 'barbell') {
      let reps = 0;
      const renderBarbell = () => {
        openModal(`
          <div class="modal-header">
            <div>
              <div class="modal-title">Кабинет Дениса • Подход со штангой</div>
              <div class="modal-tag">Короткая разминка в офисе</div>
            </div>
            <button id="mClose">✕</button>
          </div>
          <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
            <div>Выполнено повторений: <strong>${reps}</strong></div>
            <div style="display:flex;gap:8px;">
              <button type="button" id="btnLiftRep" style="background:#16a34a;color:#fff;border:none;border-radius:6px;padding:7px 13px;font-weight:700;cursor:pointer;">🏋️ Сделать повтор</button>
              <button type="button" id="btnResetRep" style="background:#334155;color:#fff;border:none;border-radius:6px;padding:7px 13px;font-weight:600;cursor:pointer;">Сброс</button>
            </div>
          </div>
        `);
        modalContent.querySelector('#mClose').onclick = closeModal;
        modalContent.querySelector('#btnLiftRep').onclick = () => { reps += 1; renderBarbell(); };
        modalContent.querySelector('#btnResetRep').onclick = () => { reps = 0; renderBarbell(); };
      };
      renderBarbell();
      return;
    }

    if (kind === 'printer') {
      openModal(`
        <div class="modal-header">
          <div><div class="modal-title">3D-принтер • Кабинет Сани</div><div class="modal-tag">Калибровка и печать оснастки</div></div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="pCal" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Выровнять стол</button>
            <button type="button" id="pHot" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Прогреть сопло 215°C</button>
          </div>
          <div id="pSt" style="font-weight:600;color:#1e3a8a;">Готов к печати</div>
        </div>
      `);
      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#pCal').onclick = () => { modalContent.querySelector('#pSt').textContent = 'Стол откалиброван (0.05 мм).'; };
      modalContent.querySelector('#pHot').onclick = () => { modalContent.querySelector('#pSt').textContent = 'Сопло 215°C — печать запущена.'; };
      return;
    }

    openModal(`
      <div class="modal-header">
        <div><div class="modal-title">Паяльная станция • Кабинет Сани</div><div class="modal-tag">Пайка и прозвонка контактов</div></div>
        <button id="mClose">✕</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="sHot" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Запаять при 340°C</button>
          <button type="button" id="sPrb" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Прозвонить цепь</button>
        </div>
        <div id="sSt" style="font-weight:600;color:#9a3412;">Станция готова</div>
      </div>
    `);
    modalContent.querySelector('#mClose').onclick = closeModal;
    modalContent.querySelector('#sHot').onclick = () => { modalContent.querySelector('#sSt').textContent = 'Пайка выполнена чисто.'; };
    modalContent.querySelector('#sPrb').onclick = () => { modalContent.querySelector('#sSt').textContent = 'Цепь исправна, 0.1 Ом.'; };
  }

  // ==================== ВЫБОР МЕСТА НА 3D-КАРТЕ + НАЗНАЧЕНИЕ ВСТРЕЧИ ====================
  function loadMeetings() {
    try {
      const raw = localStorage.getItem(MEETINGS_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr;
      }
    } catch (_) {}
    return [];
  }

  function saveMeetings(list) {
    try { localStorage.setItem(MEETINGS_KEY, JSON.stringify(list)); } catch (_) {}
  }

  let meetings = loadMeetings();

  const MINIGAME_LABELS = {
    nails: '🔨 Сломай гвоздь',
    barbell: '🏋️ Жим штанги',
    printer: '🖨️ 3D-печать',
    solder: '🔧 Пайка платы',
    microscope: '🔬 Радиомикроскоп'
  };

  function openSpotMeetingDialog(spot) {
    window.__openFloor1SpotDialog = openSpotMeetingDialog;
    const key = String(spot.id);
    const title = spot.num ? `${spot.num} • ${spot.title}` : spot.title;
    const rawTarget = (spot.targetRoomId && spot.targetRoomId !== 'floor1_corridor' && ROOMS[spot.targetRoomId]) ? spot.targetRoomId : null;
    const isCabinet = Boolean(rawTarget);
    const minigames = Array.isArray(spot.minigames) ? spot.minigames.filter((k) => SKILL_GAME_META[k]) : [];
    const opts = npcState.map((n) => `<option value="${escapeHtml(n.name)}">${escapeHtml(n.name)}${n.role ? ' — ' + escapeHtml(n.role) : ''}</option>`).join('');

    const drawModal = () => {
      const list = meetings.filter((m) => m.key === key);
      const listHtml = list.length
        ? list.map((m, i) => `
            <div class="cab-meeting">
              <div>
                <b>${escapeHtml(m.topic)}</b>
                <span>${escapeHtml(m.when)} • ${escapeHtml(m.person)}</span>
              </div>
              <button type="button" class="sg-btn" data-rm-mtg="${i}" style="padding:4px 9px;">✕</button>
            </div>
          `).join('')
        : '<div style="font-size:12px;color:var(--muted);">На это место пока нет назначенных встреч.</div>';

      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">${escapeHtml(title)}</div>
            <div class="modal-tag">${isCabinet ? 'Кабинет' : 'Служебное помещение'}${spot.area ? ' • ' + escapeHtml(spot.area) : ''}</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:11px;">
          <div class="cab-hero">
            <div class="cab-hero-desc">${escapeHtml(spot.desc || '')}</div>
            ${(spot.occupants && spot.occupants.length) ? `<div class="cab-chips">${spot.occupants.map((o) => `<span class="cab-chip">${escapeHtml(o)}</span>`).join('')}</div>` : ''}
            ${!isCabinet ? '<div class="cab-chips"><span class="cab-chip cab-chip--muted">В прототипе вход недоступен • можно записаться на встречу</span></div>' : ''}
          </div>
          ${(isCabinet || minigames.length) ? `
          <div class="cab-actions">
            ${isCabinet ? '<button type="button" class="sg-btn sg-btn--primary" id="mGoSpot">🚪 Войти в кабинет</button>' : ''}
            ${minigames.map((k) => `<button type="button" class="sg-btn" data-mg="${k}">${MINIGAME_LABELS[k] || k}</button>`).join('')}
          </div>` : ''}
          <div class="cab-form">
            <div class="cab-section-title">📅 Записаться на встречу в этом месте</div>
            <input id="mtT" type="text" placeholder="Тема встречи (например, обсудить результаты испытаний)" style="background:#fff;color:#0f172a;border:1px solid rgba(91,140,255,0.45);border-radius:8px;padding:8px 10px;font-size:13px;" />
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <input id="mtW" type="datetime-local" style="background:#fff;color:#0f172a;border:1px solid rgba(91,140,255,0.45);border-radius:8px;padding:7px 9px;font-size:13px;" />
              <select id="mtP" style="background:#fff;color:#0f172a;border:1px solid rgba(91,140,255,0.45);border-radius:8px;padding:8px 9px;font-size:13px;">${opts}</select>
            </div>
            <button type="button" class="sg-btn sg-btn--primary" id="mtSave" style="align-self:flex-start;">Назначить встречу</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;max-height:150px;overflow-y:auto;">
            <div class="cab-section-title">Назначенные встречи (${list.length})</div>
            ${listHtml}
          </div>
        </div>
        <div class="modal-actions"><button id="mCancel">Закрыть</button></div>
      `);

      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#mCancel').onclick = closeModal;
      const goBtn = modalContent.querySelector('#mGoSpot');
      if (goBtn) goBtn.onclick = () => { closeModal(); setRoom(rawTarget); };
      modalContent.querySelectorAll('[data-mg]').forEach((b) => {
        b.onclick = () => { const kind = b.dataset.mg; closeModal(); openSkillGame(kind); };
      });
      modalContent.querySelector('#mtSave').onclick = () => {
        const topic = (modalContent.querySelector('#mtT').value || '').trim() || `Встреча: ${title}`;
        const rawW = (modalContent.querySelector('#mtW').value || '').trim();
        const when = rawW ? rawW.replace('T', ' ') : 'Сегодня';
        const person = modalContent.querySelector('#mtP').value || 'Сотрудник';
        meetings.unshift({ id: 'm_' + Date.now().toString(36), key, topic, when, person });
        saveMeetings(meetings);
        showToast(`Встреча назначена: ${topic}`, 'success');
        drawModal();
      };
      modalContent.querySelectorAll('[data-rm-mtg]').forEach((b) => {
        b.onclick = () => {
          const i = Number(b.dataset.rmMtg);
          const filtered = meetings.filter((m) => m.key === key);
          const item = filtered[i];
          if (item) {
            meetings = meetings.filter((m) => m !== item);
            saveMeetings(meetings);
            drawModal();
          }
        };
      });
    };

    drawModal();
  }

  // Единая точка входа для кликов по помещениям/объектам 1-го этажа.
  window.__handleFloor1SpotClick = function handleFloor1SpotClick(spot) {
    if (!spot) return;
    if (spot.minigame) { openOfficeMiniGame(spot.minigame); return; }
    if (spot.direct && spot.targetRoomId && ROOMS[spot.targetRoomId]) { setRoom(spot.targetRoomId); return; }
    openSpotMeetingDialog(spot);
  };

  // Единый точный хит-тест для 3D/2D 1-го этажа и его кабинетов
  function hitFloor1SpotFromEvent(clientX, clientY) {
    const room = ROOMS[currentRoomId];
    if (!room || typeof renderer.hitTestFloor1Full3D !== 'function') return null;
    const rect = canvas.getBoundingClientRect();
    const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    return renderer.hitTestFloor1Full3D(sx, sy, room);
  }

  canvas.addEventListener('mousemove', (e) => {
    if (!currentRoomId.startsWith('floor1_')) return;
    const hit = hitFloor1SpotFromEvent(e.clientX, e.clientY);
    hoveredItem = hit ? hit.data : null;
    if (!editMode) canvas.style.cursor = hit ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (e) => {
    if (editMode || !currentRoomId.startsWith('floor1_')) return;
    const hit = hitFloor1SpotFromEvent(e.clientX, e.clientY);
    if (!hit || !hit.data) return;
    e.stopImmediatePropagation();

    const s = hit.data;
    if (s.minigame) {
      openOfficeMiniGame(s.minigame);
      return;
    }
    if (s.direct && s.targetRoomId && ROOMS[s.targetRoomId]) {
      setRoom(s.targetRoomId);
      return;
    }
    openSpotMeetingDialog(s);
  }, true);

  let tapInfo = null;
  canvas.addEventListener('touchstart', (e) => {
    if (editMode || !e.touches || e.touches.length !== 1) return;
    const t = e.touches[0];
    tapInfo = { x: t.clientX, y: t.clientY, time: Date.now() };
  }, { passive: true });

  canvas.addEventListener('touchend', (e) => {
    const st = tapInfo;
    tapInfo = null;
    const t = e.changedTouches && e.changedTouches[0];
    if (editMode || !st || !t || !currentRoomId.startsWith('floor1_')) return;
    if (Math.hypot(t.clientX - st.x, t.clientY - st.y) > 14 || Date.now() - st.time > 550) return;

    const hit = hitFloor1SpotFromEvent(t.clientX, t.clientY);
    if (!hit || !hit.data) return;
    e.preventDefault();
    e.stopImmediatePropagation();

    const s = hit.data;
    if (s.minigame) openOfficeMiniGame(s.minigame);
    else if (s.direct && s.targetRoomId && ROOMS[s.targetRoomId]) setRoom(s.targetRoomId);
    else openSpotMeetingDialog(s);
  }, { passive: false });

  // Сбрасываем плоские перекрытия, чтобы 1-й этаж и кабинеты рендерились в полноценном 3D
  window.renderFloor1VolumetricDepth = function () {};
  window.renderFloor1SuitePlanView = function () {};
})();
// === FULL 3D FLOOR 1 OFFICES, SITTING AVATARS, MINIGAMES & LAB WORKFLOW END ===

// === NEW EMPLOYEE ONBOARDING, FURNITURE/TECH CATALOG & SPINNING BADGES START ===
(function initEmployeeOnboardingCatalogAndBadges() {
  if (window.__employeeOnboardingCatalogBadgesInit) return;
  window.__employeeOnboardingCatalogBadgesInit = true;

  const ACH_KEY = 'labtwin_employee_achievements_v1';
  const ASSIGN_KEY = 'labtwin_employee_room_assignments_v1';

  const CATALOG_ITEMS = [
    { id: 'cat_desk_straight', catalogKind: 'cat_desk_straight', name: 'Прямой офисный стол', category: 'Мебель', desc: 'Классический прямой стол для рабочего места', icon: '🪑', w: 96, h: 42, color: '#1d4ed8', interactive: false },
    { id: 'cat_desk_corner', catalogKind: 'cat_desk_corner', name: 'Угловой стол', category: 'Мебель', desc: 'Угловой стол с расширенной рабочей поверхностью', icon: '📐', w: 88, h: 88, color: '#0284c7', interactive: false },
    { id: 'cat_chair_roll', catalogKind: 'cat_chair_roll', name: 'Стул на колёсиках', category: 'Мебель', desc: 'Подвижное рабочее кресло на колёсиках', icon: '💺', w: 28, h: 28, color: '#1d4ed8', interactive: false },
    { id: 'cat_chair_office', catalogKind: 'cat_chair_office', name: 'Обычный офисный стул', category: 'Мебель', desc: 'Устойчивый стул для кабинета или переговорной', icon: '🪑', w: 26, h: 26, color: '#0369a1', interactive: false },
    { id: 'cat_cabinet', catalogKind: 'cat_cabinet', name: 'Шкаф для документов', category: 'Мебель', desc: 'Высокий шкаф с полками под протоколы и папки', icon: '🗄️', w: 44, h: 26, color: '#b45309', interactive: false },
    { id: 'cat_sofa', catalogKind: 'cat_sofa', name: 'Диван двухместный', category: 'Мебель', desc: 'Мягкий диван для зоны отдыха или переговорной', icon: '🛋️', w: 90, h: 38, color: '#0ea5e9', interactive: false },
    { id: 'cat_whiteboard', catalogKind: 'cat_whiteboard', name: 'Флипчарт / доска', category: 'Мебель', desc: 'Доска для схем, планов и графиков работ', icon: '🗒️', w: 70, h: 14, color: '#e2e8f0', interactive: false },
    { id: 'cat_tower', catalogKind: 'cat_tower', name: 'Системный блок (ПК)', category: 'Техника', desc: 'Настольная башня ПК с индикацией работы', icon: '🖥️', w: 18, h: 32, color: '#0284c7', interactive: false },
    { id: 'cat_monitor_1', catalogKind: 'cat_monitor_1', name: 'Монитор', category: 'Техника', desc: 'Основной монитор на подставке', icon: '🖥️', w: 38, h: 12, color: '#1d4ed8', interactive: false },
    { id: 'cat_monitor_2', catalogKind: 'cat_monitor_2', name: 'Второй монитор', category: 'Техника', desc: 'Дополнительный монитор для удобной работы с данными', icon: '📺', w: 38, h: 12, color: '#0284c7', interactive: false },
    { id: 'cat_mfu', catalogKind: 'cat_mfu', name: 'МФУ (принтер-сканер)', category: 'Техника', desc: 'Печать, сканирование и копирование документов', icon: '🖨️', w: 40, h: 34, color: '#334155', interactive: false },
    { id: 'cat_cooler', catalogKind: 'cat_cooler', name: 'Кулер для воды', category: 'Техника', desc: 'Кулер с бутылью для питьевой воды', icon: '💧', w: 26, h: 26, color: '#38bdf8', interactive: false },
    { id: 'cat_keyboard', catalogKind: 'cat_keyboard', name: 'Клавиатура', category: 'Мелочёвка', desc: 'Клавиатура для набора текста и команд', icon: '⌨️', w: 34, h: 14, color: '#1e293b', interactive: false },
    { id: 'cat_mouse', catalogKind: 'cat_mouse', name: 'Мышка', category: 'Мелочёвка', desc: 'Компьютерная мышь', icon: '🖱️', w: 12, h: 16, color: '#0284c7', interactive: false },
    { id: 'cat_lamp', catalogKind: 'cat_lamp', name: 'Настольная лампа', category: 'Мелочёвка', desc: 'Тёплый свет для вечерней работы с образцами', icon: '💡', w: 16, h: 16, color: '#fbbf24', interactive: false }
  ];

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return fallback;
  }

  function saveJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  let achState = loadJson(ACH_KEY, { welcome: false, designer: false, count: 0 });
  let roomAssign = loadJson(ASSIGN_KEY, {});

  // Объёмный вращающийся бело-синий бейдж достижения
  let activeBadge = null;
  let badgeAnimFrame = null;

  function showSpinningBlueWhiteBadge(title, subtitle) {
    activeBadge = { title, subtitle, angle: 0, startTime: Date.now() };
    let overlay = document.getElementById('spinningBadgeOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'spinningBadgeOverlay';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:2000;background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:"Inter","Segoe UI",system-ui,sans-serif;';
      document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
      <div style="background:linear-gradient(160deg,#ffffff 0%,#eff6ff 60%,#dbeafe 100%);border:2px solid #2563eb;border-radius:16px;padding:18px 22px;max-width:340px;width:100%;text-align:center;box-shadow:0 18px 42px rgba(29,78,216,0.35);color:#0f172a;">
        <canvas id="badge3DCanvas" width="150" height="150" style="width:150px;height:150px;margin:0 auto 8px;display:block;"></canvas>
        <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#1d4ed8;">Достижение получено</div>
        <div id="badgeTitleText" style="font-size:17px;font-weight:800;color:#0f172a;margin-top:3px;">${escapeHtml(title)}</div>
        <div id="badgeSubText" style="font-size:12px;color:#334155;margin-top:5px;line-height:1.4;">${escapeHtml(subtitle)}</div>
        <button type="button" id="badgeOkBtn" style="margin-top:14px;background:#1d4ed8;color:#ffffff;border:none;border-radius:8px;padding:8px 18px;font-size:12.5px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(29,78,216,0.3);">Отлично!</button>
      </div>
    `;
    overlay.style.display = 'flex';

    const bCanvas = overlay.querySelector('#badge3DCanvas');
    const bCtx = bCanvas.getContext('2d');
    const okBtn = overlay.querySelector('#badgeOkBtn');

    const stopAnim = () => {
      if (badgeAnimFrame) {
        cancelAnimationFrame(badgeAnimFrame);
        badgeAnimFrame = null;
      }
      overlay.style.display = 'none';
    };

    okBtn.onclick = stopAnim;
    overlay.onclick = (ev) => {
      if (ev.target === overlay) stopAnim();
    };

    const drawSpin = () => {
      if (!activeBadge || overlay.style.display === 'none') return;
      const elapsed = (Date.now() - activeBadge.startTime) * 0.0032;
      const spinX = Math.cos(elapsed);
      const absSpin = Math.max(0.18, Math.abs(spinX));
      const depthShift = -spinX * 10;

      bCtx.clearRect(0, 0, bCanvas.width, bCanvas.height);
      const cx = bCanvas.width * 0.5;
      const cy = bCanvas.height * 0.5;

      bCtx.save();
      // Объёмный синий край (толщина медали/бейджа)
      bCtx.fillStyle = '#1e40af';
      bCtx.beginPath();
      bCtx.ellipse(cx + depthShift, cy + 2, 46 * absSpin, 46, 0, 0, Math.PI * 2);
      bCtx.fill();

      // Бело-синий лицевой диск бейджа
      const grad = bCtx.createLinearGradient(cx - 40, cy - 40, cx + 40, cy + 40);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.55, '#dbeafe');
      grad.addColorStop(1, '#3b82f6');
      bCtx.fillStyle = grad;
      bCtx.beginPath();
      bCtx.ellipse(cx, cy, 46 * absSpin, 46, 0, 0, Math.PI * 2);
      bCtx.fill();

      bCtx.strokeStyle = '#1d4ed8';
      bCtx.lineWidth = 3;
      bCtx.stroke();

      // Внутреннее синее кольцо и звезда/иконка
      bCtx.strokeStyle = '#60a5fa';
      bCtx.lineWidth = 1.5;
      bCtx.beginPath();
      bCtx.ellipse(cx, cy, 37 * absSpin, 37, 0, 0, Math.PI * 2);
      bCtx.stroke();

      if (absSpin > 0.35) {
        bCtx.fillStyle = '#1d4ed8';
        bCtx.font = '800 22px "Inter","Segoe UI",system-ui,sans-serif';
        bCtx.textAlign = 'center';
        bCtx.textBaseline = 'middle';
        bCtx.fillText('★', cx, cy + 1);
      }
      bCtx.restore();

      badgeAnimFrame = requestAnimationFrame(drawSpin);
    };

    drawSpin();
  }

  // Общий доступ к бейджу достижений для мини-игр и других модулей.
  window.__showLabBadge = showSpinningBlueWhiteBadge;

  function grantWelcomeBadge() {
    if (!achState.welcome) {
      achState.welcome = true;
      achState.count += 1;
      saveJson(ACH_KEY, achState);
    }
    showSpinningBlueWhiteBadge(
      'Добро пожаловать в компанию',
      'Ты создал аватара и заселился в свой кабинет. Теперь можно обустроить рабочее место под себя!'
    );
  }

  function grantDesignerBadge() {
    if (!achState.designer) {
      achState.designer = true;
      achState.count += 1;
      saveJson(ACH_KEY, achState);
    }
    showSpinningBlueWhiteBadge(
      'Великий дизайнер',
      'Ты обновил пространство кабинета и подобрал мебель/технику по своему вкусу.'
    );
  }

  // Режим постановки выбранного из каталога объекта «под курсор / палец»
  let pendingCatalogItem = null;
  let ghostPt = { x: 320, y: 320 };

  function placeCatalogItemAt(pt) {
    if (!pendingCatalogItem) return;
    const item = pendingCatalogItem;
    const placed = {
      id: `${item.id}_${Date.now().toString().slice(-4)}`,
      catalogKind: item.catalogKind,
      name: item.name,
      roomId: currentRoomId,
      x: Math.round(pt.x - item.w * 0.5),
      y: Math.round(pt.y - item.h * 0.5),
      w: item.w,
      h: item.h,
      rot: 0,
      color: item.color,
      interactive: false
    };
    EQUIPMENT.push(placed);
    selectedEq = placed;
    syncRendererEditorState();
    updateEdInfo();
    saveEditorState();

    // Если сотрудник кастомизирует свой закреплённый кабинет — выдаём достижение «Великий дизайнер»
    if (roomAssign.roomId === currentRoomId) {
      grantDesignerBadge();
    }
  }

  function openCatalogPickerModal() {
    const CATS = ['Все', 'Мебель', 'Техника', 'Мелочёвка', 'Растения'];
    let activeCat = 'Все';

    const pickItem = (picked) => {
      if (!picked) return;
      pendingCatalogItem = picked;
      if (!editMode) toggleEditMode(true);
      closeModal();
      showToast(`«${picked.name}» — кликни по кабинету, чтобы поставить объект`, 'info');
    };

    const drawCat = (filterText = '') => {
      const q = filterText.trim().toLowerCase();
      const filtered = CATALOG_ITEMS.filter((c) =>
        (activeCat === 'Все' || activeCat === c.category) &&
        (!q || c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q) || (c.desc || '').toLowerCase().includes(q))
      );
      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">Каталог мебели, техники и растений</div>
            <div class="modal-tag">Выберите объект — он появится в кабинете под курсором для настройки и установки</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${CATS.map((c) => `<button type="button" data-cat-chip="${c}" style="border-radius:999px;padding:5px 12px;font-size:11.5px;font-weight:700;cursor:pointer;border:1px solid ${c === activeCat ? '#22d3ee' : '#475569'};background:${c === activeCat ? 'rgba(34,211,238,0.2)' : 'rgba(15,23,42,0.6)'};color:${c === activeCat ? '#a5f3fc' : '#cbd5e1'};">${c}</button>`).join('')}
          </div>
          <input id="catSearch" type="text" value="${escapeHtml(filterText)}" placeholder="Поиск: стол, монитор, лампа, пальма..." style="background:#ffffff;color:#0f172a;border:1px solid #3b82f6;border-radius:7px;padding:7px 10px;" />
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:8px;max-height:300px;overflow-y:auto;padding-right:2px;">
            ${filtered.map((item) => `
              <button type="button" data-cat-id="${item.id}" style="text-align:left;background:#f8fafc;border:1px solid #93c5fd;border-radius:10px;padding:9px 10px;cursor:pointer;color:#0f172a;display:flex;gap:9px;align-items:flex-start;">
                <span style="font-size:20px;line-height:1;">${item.icon || '📦'}</span>
                <span style="display:flex;flex-direction:column;gap:2px;min-width:0;">
                  <span style="font-size:9.5px;font-weight:800;color:#1d4ed8;text-transform:uppercase;letter-spacing:0.04em;">${item.category}</span>
                  <span style="font-size:12.5px;font-weight:700;">${item.name}</span>
                  <span style="font-size:10.5px;color:#475569;line-height:1.3;">${item.desc || ''}</span>
                </span>
              </button>
            `).join('')}
            ${filtered.length ? '' : '<div style="grid-column:1/-1;font-size:12px;color:#64748b;padding:8px;">Ничего не найдено — попробуйте другой запрос или категорию.</div>'}
          </div>
        </div>
      `);

      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelectorAll('[data-cat-chip]').forEach((b) => {
        b.onclick = () => { activeCat = b.dataset.catChip; drawCat(modalContent.querySelector('#catSearch')?.value || ''); };
      });
      const inp = modalContent.querySelector('#catSearch');
      const grid = inp.parentElement.querySelector('div[style*="grid"]');
      inp.addEventListener('input', () => {
        const query = inp.value.trim().toLowerCase();
        if (!grid) return;
        grid.querySelectorAll('button, [data-cat-id]').forEach((card) => {
          const hay = (card.dataset.search || card.textContent || '').toLowerCase();
          card.style.display = !query || hay.includes(query) ? '' : 'none';
        });
      });
      modalContent.querySelectorAll('[data-cat-id]').forEach((btn) => {
        btn.dataset.search = `${btn.textContent} `;
        btn.onclick = () => pickItem(CATALOG_ITEMS.find((x) => x.id === btn.dataset.catId));
      });
      // Растения, которые добавляет мост каталога, тоже участвуют в поиске и выборе.
      const plantClick = (btn) => {
        btn.dataset.search = `${btn.textContent} `;
      };
      grid.querySelectorAll('button:not([data-cat-id])').forEach(plantClick);
    };

    drawCat('');
  }

  // Кнопка «Я новый сотрудник» вверху экрана
  if (!document.getElementById('btnNewEmployee')) {
    const newEmpBtn = document.createElement('button');
    newEmpBtn.id = 'btnNewEmployee';
    newEmpBtn.type = 'button';
    newEmpBtn.textContent = 'Я новый сотрудник';
    newEmpBtn.style.cssText = 'position:fixed;top:10px;right:192px;z-index:1250;background:#ffffff;color:#1d4ed8;border:1.5px solid #1d4ed8;border-radius:6px;padding:3px 10px;font-family:"Inter","Segoe UI",system-ui,sans-serif;font-size:11px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(29,78,216,0.18);';
    newEmpBtn.onclick = openNewEmployeeModal;
    document.body.appendChild(newEmpBtn);
  }

  // Кнопка «Каталог» в панели редактора
  if (editorBar && !editorBar.querySelector('#edOpenCatalogBtn')) {
    const catBtn = document.createElement('button');
    catBtn.id = 'edOpenCatalogBtn';
    catBtn.type = 'button';
    catBtn.textContent = '📦 Каталог';
    catBtn.style.cssText = 'background:#1d4ed8;color:#ffffff;border:1px solid #93c5fd;border-radius:5px;padding:3px 8px;font-size:10.5px;font-weight:700;cursor:pointer;';
    catBtn.onclick = openCatalogPickerModal;
    editorBar.appendChild(catBtn);
  }

  function openNewEmployeeModal() {
    const selectableRooms = [
      ['floor1_suite', 'Чайхона (2 кабинета, кофемашина, спуск)'],
      ['floor1_nails', 'Кабинет «Гвозди» (справа от зоны отдыха)'],
      ['floor1_openspace', 'Большой офис (4 рабочих места, 2 монитора)'],
      ['floor1_gym_office', 'Кабинет со штангой'],
      ['xray_lab', 'Радиомикроскопия']
    ];

    let chosenRoom = roomAssign.roomId || 'floor1_openspace';
    let chosenName = roomAssign.name || 'Новый сотрудник';
    let chosenRole = roomAssign.role || 'Специалист команды';
    let chosenShirt = roomAssign.shirt || '#1d4ed8';
    let chosenPants = roomAssign.pants || '#0f172a';
    let chosenHair = roomAssign.hair || '#1e293b';
    let chosenPose = roomAssign.pose || 'sit_type';

    const renderOnboarding = () => {
      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">Я новый сотрудник — создание аватара и выбор кабинета</div>
            <div class="modal-tag">Выберите кабинет, настройте аватара и заселитесь в пространство</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:9px;font-size:12px;">
          <label style="display:flex;flex-direction:column;gap:3px;">
            <span>Имя</span>
            <input id="neName" type="text" value="${escapeHtml(chosenName)}" style="background:#ffffff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 8px;" />
          </label>
          <label style="display:flex;flex-direction:column;gap:3px;">
            <span>Роль в команде</span>
            <input id="neRole" type="text" value="${escapeHtml(chosenRole)}" style="background:#ffffff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 8px;" />
          </label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <label style="display:flex;flex-direction:column;gap:3px;">
              <span>Кабинет для заселения</span>
              <select id="neRoom" style="background:#ffffff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 7px;">
                ${selectableRooms.map(([id, lbl]) => `<option value="${id}" ${chosenRoom === id ? 'selected' : ''}>${lbl}</option>`).join('')}
              </select>
            </label>
            <label style="display:flex;flex-direction:column;gap:3px;">
              <span>Поза аватара</span>
              <select id="nePose" style="background:#ffffff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 7px;">
                <option value="sit_type" ${chosenPose === 'sit_type' ? 'selected' : ''}>Сидит за ПК / печатает</option>
                <option value="stand" ${chosenPose === 'stand' ? 'selected' : ''}>Стоит / работает у стола</option>
                <option value="lift_barbell" ${chosenPose === 'lift_barbell' ? 'selected' : ''}>Подход со штангой</option>
              </select>
            </label>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:11px;">
            <label>Форма<input id="neShirt" type="color" value="${chosenShirt}" style="width:100%;height:28px;border:none;background:none;cursor:pointer;" /></label>
            <label>Брюки<input id="nePants" type="color" value="${chosenPants}" style="width:100%;height:28px;border:none;background:none;cursor:pointer;" /></label>
            <label>Волосы<input id="neHair" type="color" value="${chosenHair}" style="width:100%;height:28px;border:none;background:none;cursor:pointer;" /></label>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" id="neOpenCatalog">📦 Открыть каталог мебели</button>
          <button class="primary" type="button" id="neSettle">Заселиться в кабинет</button>
        </div>
      `);

      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#neOpenCatalog').onclick = () => {
        closeModal();
        openCatalogPickerModal();
      };
      modalContent.querySelector('#neSettle').onclick = () => {
        chosenName = (modalContent.querySelector('#neName').value || 'Новый сотрудник').trim();
        chosenRole = (modalContent.querySelector('#neRole').value || 'Специалист команды').trim();
        chosenRoom = modalContent.querySelector('#neRoom').value;
        chosenPose = modalContent.querySelector('#nePose').value;
        chosenShirt = modalContent.querySelector('#neShirt').value;
        chosenPants = modalContent.querySelector('#nePants').value;
        chosenHair = modalContent.querySelector('#neHair').value;

        roomAssign = {
          roomId: chosenRoom,
          name: chosenName,
          role: chosenRole,
          shirt: chosenShirt,
          pants: chosenPants,
          hair: chosenHair,
          pose: chosenPose
        };
        saveJson(ASSIGN_KEY, roomAssign);

        if (Array.isArray(npcState)) {
          const myId = 'emp_onboarded_user';
          let me = npcState.find((n) => n.id === myId);
          const posMap = {
            floor1_suite: [275, 395],
            floor1_nails: [260, 235],
            floor1_openspace: [365, 305],
            floor1_gym_office: [240, 240],
            xray_lab: [540, 340]
          };
          const [sx, sy] = posMap[chosenRoom] || [320, 320];
          const spec = {
            id: myId,
            name: chosenName,
            role: chosenRole,
            status: 'Заселился в кабинет и обустраивает рабочее место',
            color: chosenShirt,
            pose: chosenPose,
            activity: chosenPose === 'sit_type' ? 'typing' : (chosenPose === 'lift_barbell' ? 'barbell' : 'idle'),
            avatar: { hair: chosenHair, shirt: chosenShirt, skin: '#f1c29b', pants: chosenPants },
            roomId: chosenRoom,
            x: sx,
            y: sy,
            waypoints: [{ roomId: chosenRoom, x: sx, y: sy }],
            wpIndex: 0,
            waitTimer: 999999
          };
          if (!me) npcState.push(spec);
          else Object.assign(me, spec);
          saveEditorState();
        }

        closeModal();
        if (ROOMS[chosenRoom]) setRoom(chosenRoom);
        grantWelcomeBadge();
      };
    };

    renderOnboarding();
  }

  // Призрачный объект под курсором / пальцем при установке из каталога
  canvas.addEventListener('mousemove', (e) => {
    if (!pendingCatalogItem) return;
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    ghostPt = renderer.screenToWorld(sx, sy, ROOMS[currentRoomId]);
  });

  canvas.addEventListener('click', (e) => {
    if (!pendingCatalogItem) return;
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    const wp = renderer.screenToWorld(sx, sy, ROOMS[currentRoomId]);
    e.stopImmediatePropagation();
    placeCatalogItemAt(wp);
    pendingCatalogItem = null;
  }, true);

  // Отрисовка объекта «под курсором» поверх холста
  const prevOverlay = window.renderStableExtensionsOverlay;
  window.renderStableExtensionsOverlay = function renderGhostCatalogOverlay() {
    if (typeof prevOverlay === 'function') prevOverlay();
    if (!pendingCatalogItem) return;
    const ctx = (renderer && renderer.ctx) ? renderer.ctx : canvas.getContext('2d');
    if (!ctx) return;
    const sp = renderer.worldToScreen(ghostPt.x, ghostPt.y, ROOMS[currentRoomId], 10);
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = '#dbeafe';
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 2;
    ctx.fillRect(sp.x - pendingCatalogItem.w * 0.4, sp.y - pendingCatalogItem.h * 0.4, pendingCatalogItem.w * 0.8, pendingCatalogItem.h * 0.8);
    ctx.strokeRect(sp.x - pendingCatalogItem.w * 0.4, sp.y - pendingCatalogItem.h * 0.4, pendingCatalogItem.w * 0.8, pendingCatalogItem.h * 0.8);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 10.5px "Inter","Segoe UI",system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Поставить: ${pendingCatalogItem.name}`, sp.x, sp.y - pendingCatalogItem.h * 0.4 - 8);
    ctx.restore();
  };
})();
// === NEW EMPLOYEE ONBOARDING, FURNITURE/TECH CATALOG & SPINNING BADGES END ===

// === PLANTS, CUSTOM SIZE/COLOR & MESSENGER BRIDGE START ===
(function initPlantsSizeColorAndMessengerBridge() {
  if (window.__plantsSizeColorMessengerInit) return;
  window.__plantsSizeColorMessengerInit = true;

  const MSG_KEY = 'labtwin_corp_messenger_bridge_v1';

  const EXTRA_ITEMS = [
    // Растения для уюта кабинета
    { id: 'plant_palm', catalogKind: 'plant_palm', name: 'Пальма в горшке', category: 'Растения', desc: 'Раскидистая пальма для живого и уютного кабинета', w: 34, h: 34, color: '#16a34a', potColor: '#f3eadc', interactive: false },
    { id: 'plant_violet', catalogKind: 'plant_violet', name: 'Фиалка', category: 'Растения', desc: 'Компактная цветущая фиалка на стол или подоконник', w: 26, h: 26, color: '#3b82f6', potColor: '#eff6ff', interactive: false },
    { id: 'plant_dendrobium', catalogKind: 'plant_dendrobium', name: 'Дендробиум', category: 'Растения', desc: 'Изящный дендробиум с цветущими побегами', w: 28, h: 28, color: '#a855f7', potColor: '#f3eadc', interactive: false },
    { id: 'plant_monstera', catalogKind: 'plant_monstera', name: 'Монстера', category: 'Растения', desc: 'Крупные декоративные листья для зоны отдыха или кабинета', w: 34, h: 34, color: '#15803d', potColor: '#e7d5b7', interactive: false },
    { id: 'plant_sansevieria', catalogKind: 'plant_sansevieria', name: 'Сансевиерия', category: 'Растения', desc: 'Лаконичное растение с вертикальными листьями', w: 28, h: 28, color: '#22c55e', potColor: '#dbeafe', interactive: false }
  ];

  // Панель настройки цвета отделки и размера прямо при выборе/установке объекта
  let placementBar = document.getElementById('catalogPlacementTuneBar');
  if (!placementBar) {
    placementBar = document.createElement('div');
    placementBar.id = 'catalogPlacementTuneBar';
    placementBar.style.cssText = 'position:fixed;bottom:46px;left:50%;transform:translateX(-50%);z-index:1300;display:none;gap:10px;align-items:center;flex-wrap:wrap;background:rgba(15,23,42,0.95);border:1px solid #38bdf8;border-radius:10px;padding:7px 12px;font-family:"Inter","Segoe UI",system-ui,sans-serif;font-size:11px;color:#f8fafc;box-shadow:0 8px 24px rgba(0,0,0,0.4);';
    placementBar.innerHTML = `
      <span id="tuneItemTitle" style="font-weight:700;color:#38bdf8;">Объект</span>
      <label style="display:flex;align-items:center;gap:4px;">
        <span>Цвет:</span>
        <input id="tuneColorInp" type="color" value="#1d4ed8" style="width:32px;height:22px;border:none;background:none;cursor:pointer;" />
      </label>
      <label style="display:flex;align-items:center;gap:5px;">
        <span>Размер:</span>
        <input id="tuneScaleInp" type="range" min="0.7" max="1.6" step="0.1" value="1" style="width:82px;cursor:pointer;" />
        <span id="tuneScaleVal">1.0x</span>
      </label>
      <button type="button" id="tuneRotateBtn" style="background:#0f766e;color:#fff;border:none;border-radius:6px;padding:4px 8px;font-size:10.5px;cursor:pointer;">↻ Повернуть</button>
      <button type="button" id="tuneCancelBtn" style="background:#334155;color:#fff;border:none;border-radius:6px;padding:4px 8px;font-size:10.5px;cursor:pointer;">Отмена</button>
    `;
    document.body.appendChild(placementBar);
  }

  let draftTune = { color: '#1d4ed8', scale: 1.0, active: false, label: '' };

  function syncTuneBar() {
    if (!placementBar) return;
    placementBar.style.display = draftTune.active ? 'flex' : 'none';
    const tEl = placementBar.querySelector('#tuneItemTitle');
    const cEl = placementBar.querySelector('#tuneColorInp');
    const sEl = placementBar.querySelector('#tuneScaleInp');
    const vEl = placementBar.querySelector('#tuneScaleVal');
    if (tEl) tEl.textContent = draftTune.label || 'Объект';
    if (cEl) cEl.value = draftTune.color || '#1d4ed8';
    if (sEl) sEl.value = String(draftTune.scale || 1.0);
    if (vEl) vEl.textContent = `${Number(draftTune.scale || 1.0).toFixed(1)}x`;
  }

  const tuneColorInp = placementBar.querySelector('#tuneColorInp');
  const tuneScaleInp = placementBar.querySelector('#tuneScaleInp');
  const tuneCancelBtn = placementBar.querySelector('#tuneCancelBtn');
  const tuneRotateBtn = placementBar.querySelector('#tuneRotateBtn');
  if (tuneRotateBtn) {
    tuneRotateBtn.addEventListener('click', () => {
      if (!selectedEq) return;
      selectedEq.rot = ((Number(selectedEq.rot) || 0) + 90) % 360;
      saveEditorState();
      if (typeof updateEdInfo === 'function') updateEdInfo();
    });
  }

  tuneColorInp.addEventListener('input', () => {
    draftTune.color = tuneColorInp.value;
    if (selectedEq) {
      selectedEq.color = draftTune.color;
      selectedEq.potColor = draftTune.color;
      saveEditorState();
    }
  });

  tuneScaleInp.addEventListener('input', () => {
    const prevS = draftTune.scale || 1.0;
    const nextS = Number(tuneScaleInp.value) || 1.0;
    draftTune.scale = nextS;
    placementBar.querySelector('#tuneScaleVal').textContent = `${nextS.toFixed(1)}x`;
    if (selectedEq && prevS > 0) {
      const ratio = nextS / prevS;
      selectedEq.w = Math.max(14, Math.round(selectedEq.w * ratio));
      selectedEq.h = Math.max(14, Math.round(selectedEq.h * ratio));
      saveEditorState();
    }
  });

  tuneCancelBtn.onclick = () => {
    draftTune.active = false;
    syncTuneBar();
  };

  // Расширяем модальное окно каталога, добавляя растения + выбор цвета и размера при взятии объекта
  const origOpenModal = openModal;
  openModal = function patchedCatalogAndMessengerModal(html) {
    origOpenModal(html);

    const searchInp = modalContent.querySelector('#catSearch');
    const gridEl = searchInp ? searchInp.parentElement.querySelector('div[style*="grid"]') : null;
    if (searchInp && gridEl && !gridEl.dataset.plantsInjected) {
      gridEl.dataset.plantsInjected = '1';

      const tuneBox = document.createElement('div');
      tuneBox.style.cssText = 'display:flex;gap:12px;align-items:center;flex-wrap:wrap;background:#eff6ff;border:1px solid #93c5fd;border-radius:8px;padding:7px 10px;color:#0f172a;';
      tuneBox.innerHTML = `
        <label style="display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;">
          <span>Цвет отделки:</span>
          <input id="catPickColor" type="color" value="${draftTune.color || '#1d4ed8'}" style="width:36px;height:24px;border:none;background:none;cursor:pointer;" />
        </label>
        <label style="display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;">
          <span>Размер:</span>
          <input id="catPickScale" type="range" min="0.7" max="1.6" step="0.1" value="${draftTune.scale || 1.0}" style="width:90px;cursor:pointer;" />
          <span id="catPickScaleLabel">${Number(draftTune.scale || 1.0).toFixed(1)}x</span>
        </label>
      `;
      searchInp.parentElement.insertBefore(tuneBox, gridEl);

      const pColor = tuneBox.querySelector('#catPickColor');
      const pScale = tuneBox.querySelector('#catPickScale');
      const pScaleLbl = tuneBox.querySelector('#catPickScaleLabel');
      pColor.addEventListener('input', () => { draftTune.color = pColor.value; });
      pScale.addEventListener('input', () => {
        draftTune.scale = Number(pScale.value) || 1.0;
        pScaleLbl.textContent = `${draftTune.scale.toFixed(1)}x`;
      });

      for (const pl of EXTRA_ITEMS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.style.cssText = 'text-align:left;background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:8px 10px;cursor:pointer;color:#0f172a;';
        b.innerHTML = `
          <div style="font-size:10px;font-weight:700;color:#15803d;text-transform:uppercase;">${pl.category}</div>
          <div style="font-size:12.5px;font-weight:700;margin-top:2px;">${pl.name}</div>
          <div style="font-size:10.5px;color:#475569;margin-top:3px;">${pl.desc}</div>
        `;
        b.onclick = () => {
          const sc = draftTune.scale || 1.0;
          const col = draftTune.color || pl.color;
          const placed = {
            id: `${pl.id}_${Date.now().toString().slice(-4)}`,
            catalogKind: pl.catalogKind,
            name: pl.name,
            roomId: currentRoomId,
            x: 260 + ((EQUIPMENT.length * 22) % 240),
            y: 260 + ((EQUIPMENT.length * 18) % 150),
            w: Math.max(16, Math.round(pl.w * sc)),
            h: Math.max(16, Math.round(pl.h * sc)),
            rot: 0,
            color: col,
            potColor: col,
            interactive: false
          };
          EQUIPMENT.push(placed);
          selectedEq = placed;
          draftTune.active = true;
          draftTune.label = pl.name;
          syncTuneBar();
          if (typeof syncRendererEditorState === 'function') syncRendererEditorState();
          if (typeof updateEdInfo === 'function') updateEdInfo();
          saveEditorState();
          closeModal();
        };
        gridEl.appendChild(b);
      }
    }

    // Интеграция с внутренним корпоративным мессенджером и уведомлениями о встречах
    const bodyEl = modalContent.querySelector('.modal-body');
    const isStaffProfileModal = Boolean(bodyEl && /Модуль коммуникации портала/.test(bodyEl.textContent || ''));
    if (bodyEl && isStaffProfileModal && !bodyEl.querySelector('#corpMessengerBox')) {
      const mBox = document.createElement('div');
      mBox.id = 'corpMessengerBox';
      mBox.style.cssText = 'margin-top:8px;background:#f8fafc;border:1px solid #93c5fd;border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;font-size:11.5px;color:#0f172a;';

      let msgState = { endpoint: '', history: [] };
      try {
        const saved = JSON.parse(localStorage.getItem(MSG_KEY) || 'null');
        if (saved && Array.isArray(saved.history)) msgState = saved;
      } catch (_) {}

      const modalTitle = (modalContent.querySelector('.modal-title')?.textContent || 'Сотрудник').trim();

      const drawMsgLog = () => {
        const logEl = mBox.querySelector('#corpMsgLog');
        if (!logEl) return;
        logEl.innerHTML = msgState.history.slice(0, 4).map((it) =>
          `<div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:6px;padding:4px 7px;font-size:10.5px;"><strong>${escapeHtml(it.type)}:</strong> ${escapeHtml(it.text)} <span style="color:#64748b;">(${escapeHtml(it.time)})</span></div>`
        ).join('') || '<div style="color:#64748b;font-size:10.5px;">Уведомления и сообщения пока не отправлялись.</div>';
      };

      mBox.innerHTML = `
        <div style="font-weight:700;color:#1d4ed8;">💬 Внутренний мессенджер и приглашения на встречу</div>
        <div style="display:flex;gap:6px;">
          <input id="corpMsgInput" type="text" placeholder="Написать сообщение или пригласить на встречу..." style="flex:1;background:#ffffff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:5px 8px;font-size:11.5px;" />
          <button type="button" id="corpSendMsg" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:5px 9px;font-weight:600;cursor:pointer;">Написать</button>
          <button type="button" id="corpInviteMtg" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:5px 9px;font-weight:600;cursor:pointer;">Пригласить</button>
        </div>
        <div style="font-size:10px;color:#64748b;">Демо-режим: сообщения сохраняются только на этом устройстве и никуда не отправляются.</div>
        <div id="corpMsgLog" style="display:flex;flex-direction:column;gap:4px;max-height:110px;overflow-y:auto;"></div>
      `;
      bodyEl.appendChild(mBox);
      drawMsgLog();

      const pushEvent = (type, text) => {
        const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        msgState.history.unshift({ type, text, time: nowStr });
        if (msgState.history.length > 50) msgState.history.length = 50;
        try { localStorage.setItem(MSG_KEY, JSON.stringify(msgState)); } catch (_) {}
        drawMsgLog();
        showToast(`${type} для «${modalTitle}» сохранено локально (демо-режим).`, 'info');
      };

      mBox.querySelector('#corpSendMsg').onclick = () => {
        const val = (mBox.querySelector('#corpMsgInput')?.value || '').trim() || `Сообщение для ${modalTitle}`;
        pushEvent('Сообщение', `${modalTitle}: ${val}`);
        mBox.querySelector('#corpMsgInput').value = '';
      };

      mBox.querySelector('#corpInviteMtg').onclick = () => {
        const val = (mBox.querySelector('#corpMsgInput')?.value || '').trim() || `Встреча с ${modalTitle}`;
        pushEvent('Приглашение на встречу', `${modalTitle} — ${val}`);
        mBox.querySelector('#corpMsgInput').value = '';
      };
    }
  };
})();
// === PLANTS, CUSTOM SIZE/COLOR & MESSENGER BRIDGE END ===

// === ROSTER UPDATE EVGENICH, EDUARDYCH & KONSTANTIN B START ===
(function applyCustomRosterUpdates() {
  if (window.__rosterEvgenichEduardychApplied) return;
  window.__rosterEvgenichEduardychApplied = true;

  function syncRoster() {
    if (!Array.isArray(npcState)) return;

    // Убираем старых Артёма, Дениса и дубликат Константина Б.
    for (let i = npcState.length - 1; i >= 0; i--) {
      const n = npcState[i];
      const nm = String(n.name || '').toLowerCase();
      if (
        n.id === 'emp_nails_master' ||
        n.id === 'emp_gym_guy' ||
        n.id === 'emp_konstantin_b' ||
        nm.includes('константин')
      ) {
        npcState.splice(i, 1);
      }
    }

    // Евгенич в кабинете с гвоздями
    let evgenich = npcState.find((n) => n.id === 'emp_evgenich');
    const evSpec = {
      id: 'emp_evgenich',
      name: 'Александр (Евгенич)',
      role: 'Инженер (любитель ломать гвозди)',
      status: 'Ждёт гостей пообщаться и погнуть стальные гвозди',
      color: '#ea580c',
      pose: 'stand',
      activity: 'nails',
      avatar: { hair: '#475569', shirt: '#ea580c', skin: '#f1c29b', pants: '#1e293b' },
      roomId: 'floor1_nails',
      x: 318,
      y: 362,
      waypoints: [{ roomId: 'floor1_nails', x: 215, y: 205 }],
      wpIndex: 0,
      waitTimer: 999999
    };
    if (!evgenich) npcState.push(evSpec);
    else Object.assign(evgenich, evSpec);

    // Эдуардыч в кабинете со штангой (единственный в этом слоте, без дубликата Константина Б.)
    let eduardych = npcState.find((n) => n.id === 'emp_eduardych');
    const edSpec = {
      id: 'emp_eduardych',
      name: 'Эдуардыч',
      role: 'Сотрудник кабинета со штангой',
      status: 'Делает подход с небольшой штангой в кабинете',
      color: '#16a34a',
      pose: 'lift_barbell',
      activity: 'barbell',
      avatar: { hair: '#334155', shirt: '#16a34a', skin: '#f1c29b', pants: '#0f172a' },
      roomId: 'floor1_gym_office',
      x: 580,
      y: 275,
      waypoints: [{ roomId: 'floor1_gym_office', x: 580, y: 275 }],
      wpIndex: 0,
      waitTimer: 999999
    };
    if (!eduardych) npcState.push(edSpec);
    else Object.assign(eduardych, edSpec);

    // Юлия закреплена за радиомикроскопом (микроскопия прошлых версий состояния тоже чинится)
    const yulia = npcState.find((n) => n.id === 'emp_julia');
    if (yulia) {
      yulia.roomId = 'xray_lab';
      yulia.pose = 'stand';
      yulia.activity = 'microscope';
      yulia.waypoints = [{ roomId: 'xray_lab', x: yulia.x || 610, y: yulia.y || 310 }];
      yulia.wpIndex = 0;
      yulia.waitTimer = 999999;
    }
  }

  syncRoster();
  const prevLoopOverlay = window.renderStableExtensionsOverlay;
  window.renderStableExtensionsOverlay = function keepRosterAligned() {
    if (Array.isArray(npcState)) {
      for (let i = npcState.length - 1; i >= 0; i--) {
        const n = npcState[i];
        const nm = String(n.name || '').toLowerCase();
        if (n.id === 'emp_konstantin_b' || nm.includes('константин')) {
          npcState.splice(i, 1);
        }
      }
      const ev = npcState.find((n) => n.id === 'emp_evgenich');
      if (ev) { ev.roomId = 'floor1_nails'; ev.pose = 'stand'; ev.activity = 'nails'; }
      const ed = npcState.find((n) => n.id === 'emp_eduardych');
      if (ed) { ed.roomId = 'floor1_gym_office'; ed.pose = 'lift_barbell'; ed.activity = 'barbell'; }
    }
    if (typeof prevLoopOverlay === 'function') prevLoopOverlay();
  };
})();
// === ROSTER UPDATE EVGENICH, EDUARDYCH & KONSTANTIN B END ===

// === FULL RESTORE FLOOR1 INTERACTION, MINIGAMES & HEADER LAYOUT START ===
(function restoreFloor1CompleteInteraction() {
  if (window.__floor1CompleteInteractionRestored) return;
  window.__floor1CompleteInteractionRestored = true;

  // Разводим кнопки в шапке так, чтобы они не перекрывались
  const layoutTopButtons = () => {
    const newEmpBtn = document.getElementById('btnNewEmployee');
    const cycleBtn = document.getElementById('btnCycleTracker');
    const profBtn = document.getElementById('btnMyProfileClean');

    if (newEmpBtn) {
      newEmpBtn.style.top = '8px'; newEmpBtn.style.right = '12px';
      newEmpBtn.style.zIndex = '1250';
    }
    if (cycleBtn) {
      cycleBtn.style.top = '8px'; cycleBtn.style.right = '216px';
      cycleBtn.style.zIndex = '1250';
      cycleBtn.style.display = currentRoomId === 'press_hall' ? 'inline-block' : 'none';
    }
    if (profBtn) {
      profBtn.style.top = '8px'; profBtn.style.right = '152px';
      profBtn.style.zIndex = '1250';
    }
  };

  const origSetRoom = setRoom;
  setRoom = function patchedSetRoom(roomId) {
    origSetRoom(roomId);
    layoutTopButtons();
  };
  layoutTopButtons();

  // Мини-игры: гвозди (Александр / Евгенич), штанга (Эдуардыч), 3D-принтер и пайка (Саня)
  function runMinigame(type) {
    window.__runFloor1Minigame = runMinigame;
    openSkillGame(type);
    return;
    if (type === 'nails') {
      let bend = 0;
      const drawNails = () => {
        const done = bend >= 100;
        openModal(`
          <div class="modal-header">
            <div>
              <div class="modal-title">Александр (Евгенич) • Мини-игра «Сломай гвоздь»</div>
              <div class="modal-tag">Пообщаться с Александром (Евгеничем) и сломать стальной гвоздь</div>
            </div>
            <button id="mClose">✕</button>
          </div>
          <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
            <div>Напряжение металла: <strong>${Math.min(100, bend)}%</strong></div>
            <div style="width:100%;height:14px;background:#e2e8f0;border-radius:7px;overflow:hidden;">
              <div style="width:${Math.min(100, bend)}%;height:100%;background:${done ? '#16a34a' : '#ea580c'};transition:width 0.15s;"></div>
            </div>
            <div style="font-weight:600;color:${done ? '#15803d' : '#1e3a8a'};">
              ${done ? '💥 Гвоздь сломан! Евгенич одобрительно кивает.' : 'Жми «Согнуть гвоздь», пока он не поддастся.'}
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" id="nBend" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:7px 12px;font-weight:700;cursor:pointer;">💪 Согнуть гвоздь</button>
              <button type="button" id="nReset" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:7px 12px;font-weight:600;cursor:pointer;">Взять новый</button>
            </div>
          </div>
        `);
        modalContent.querySelector('#mClose').onclick = closeModal;
        modalContent.querySelector('#nBend').onclick = () => { bend += 25; drawNails(); };
        modalContent.querySelector('#nReset').onclick = () => { bend = 0; drawNails(); };
      };
      drawNails();
      return;
    }

    if (type === 'barbell') {
      let reps = 0;
      const drawBarbell = () => {
        openModal(`
          <div class="modal-header">
            <div>
              <div class="modal-title">Эдуардыч • Подход с небольшой штангой</div>
              <div class="modal-tag">Кабинет со штангой и внутренним отсеком</div>
            </div>
            <button id="mClose">✕</button>
          </div>
          <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
            <div>Выполнено повторений: <strong>${reps}</strong></div>
            <div style="display:flex;gap:8px;">
              <button type="button" id="bLift" style="background:#16a34a;color:#fff;border:none;border-radius:6px;padding:7px 12px;font-weight:700;cursor:pointer;">🏋️ Жим / подход</button>
              <button type="button" id="bClr" style="background:#334155;color:#fff;border:none;border-radius:6px;padding:7px 12px;font-weight:600;cursor:pointer;">Сброс</button>
            </div>
          </div>
        `);
        modalContent.querySelector('#mClose').onclick = closeModal;
        modalContent.querySelector('#bLift').onclick = () => { reps += 1; drawBarbell(); };
        modalContent.querySelector('#bClr').onclick = () => { reps = 0; drawBarbell(); };
      };
      drawBarbell();
      return;
    }

    if (type === 'printer') {
      openModal(`
        <div class="modal-header">
          <div><div class="modal-title">Саня • 3D-принтер</div><div class="modal-tag">Мини-игра калибровки и печати</div></div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="p1" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Выровнять стол</button>
            <button type="button" id="p2" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Греть сопло 215°C</button>
          </div>
          <div id="pOut" style="font-weight:600;color:#1e3a8a;">Готово</div>
        </div>
      `);
      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#p1').onclick = () => { modalContent.querySelector('#pOut').textContent = 'Стол выровнен.'; };
      modalContent.querySelector('#p2').onclick = () => { modalContent.querySelector('#pOut').textContent = 'Сопло 215°C — печать идёт.'; };
      return;
    }

    openModal(`
      <div class="modal-header">
        <div><div class="modal-title">Саня • Паяльная станция</div><div class="modal-tag">Мини-игра пайки и прозвонки</div></div>
        <button id="mClose">✕</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="s1" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Запаять (340°C)</button>
          <button type="button" id="s2" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Прозвонить цепь</button>
        </div>
        <div id="sOut" style="font-weight:600;color:#9a3412;">Станция готова</div>
      </div>
    `);
    modalContent.querySelector('#mClose').onclick = closeModal;
    modalContent.querySelector('#s1').onclick = () => { modalContent.querySelector('#sOut').textContent = 'Контакт запаян чисто.'; };
    modalContent.querySelector('#s2').onclick = () => { modalContent.querySelector('#sOut').textContent = 'Цепь замкнута, всё в норме.'; };
  }

  // Единый точный перехват кликов и наведения по 1-му этажу и кабинетам
  function getSpotHit(clientX, clientY) {
    const room = ROOMS[currentRoomId];
    if (!room || typeof renderer.hitTestFloor1Full3D !== 'function') return null;
    const rect = canvas.getBoundingClientRect();
    const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    return renderer.hitTestFloor1Full3D(sx, sy, room);
  }

  canvas.addEventListener('mousemove', (e) => {
    if (!currentRoomId.startsWith('floor1_') && currentRoomId !== 'office_demo_kit') return;
    const hit = getSpotHit(e.clientX, e.clientY);
    hoveredItem = hit ? hit.data : null;
    if (!editMode) canvas.style.cursor = hit ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (e) => {
    if (editMode) return;
    if (!currentRoomId.startsWith('floor1_') && currentRoomId !== 'office_demo_kit') return;
    const hit = getSpotHit(e.clientX, e.clientY);
    if (!hit || !hit.data) return;

    e.stopImmediatePropagation();
    const sp = hit.data;
    if (sp.minigame) {
      runMinigame(sp.minigame);
      return;
    }
    if (sp.direct && sp.targetRoomId && ROOMS[sp.targetRoomId]) {
      setRoom(sp.targetRoomId);
      return;
    }
    if (typeof window.__openFloor1SpotDialog === 'function') {
      window.__openFloor1SpotDialog(sp);
    } else if (sp.targetRoomId && ROOMS[sp.targetRoomId]) {
      setRoom(sp.targetRoomId);
    }
  }, true);
})();
// === FULL RESTORE FLOOR1 INTERACTION, MINIGAMES & HEADER LAYOUT END ===

// === CLEAN HEADER BUTTONS & FLOOR1 ROUTING START ===
(function cleanHeaderButtonsLayout() {
  const applyLayout = () => {
    const prof = document.getElementById('btnMyProfileClean');
    const newEmp = document.getElementById('btnNewEmployee');
    const cycle = document.getElementById('btnCycleTracker');
    if (prof) {
      prof.style.top = '8px';
      prof.style.right = 'auto';
      prof.style.left = '290px';
      prof.style.zIndex = '1250';
    }
    if (newEmp) {
      newEmp.style.top = '8px';
      newEmp.style.right = 'auto';
      newEmp.style.left = '352px';
      newEmp.style.zIndex = '1250';
    }
    if (cycle) {
      cycle.style.top = '8px';
      cycle.style.right = 'auto';
      cycle.style.left = '478px';
      cycle.style.zIndex = '1250';
      cycle.style.display = (typeof currentRoomId !== 'undefined' && currentRoomId === 'press_hall') ? 'inline-block' : 'none';
    }
  };
  applyLayout();
  setInterval(applyLayout, 600);
})();
// === CLEAN HEADER BUTTONS & FLOOR1 ROUTING END ===

// === DOCK HEADER BUTTONS CLEANLY START ===
(function dockHeaderButtonsCleanly() {
  const nav = document.querySelector('header .nav-controls');
  if (!nav) return;

  const dockOne = (id, order) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.position = 'static';
    el.style.top = 'auto';
    el.style.right = 'auto';
    el.style.left = 'auto';
    el.style.bottom = 'auto';
    el.style.transform = 'none';
    el.style.zIndex = 'auto';
    el.style.order = String(order);
    if (el.parentElement !== nav) {
      nav.appendChild(el);
    }
  };

  const syncDock = () => {
    dockOne('btnMyProfileClean', 10);
    dockOne('btnNewEmployee', 11);
    dockOne('btnCycleTracker', 12);
    const cycleBtn = document.getElementById('btnCycleTracker');
    if (cycleBtn) {
      cycleBtn.style.display = (typeof currentRoomId !== 'undefined' && currentRoomId === 'press_hall') ? 'inline-block' : 'none';
    }
  };

  syncDock();
  if (typeof setRoom === 'function' && !window.__dockSetRoomWrapped) {
    window.__dockSetRoomWrapped = true;
    const prevSetRoom = setRoom;
    setRoom = function wrappedSetRoomForDock(roomId) {
      prevSetRoom(roomId);
      syncDock();
    };
  }
})();
// === DOCK HEADER BUTTONS CLEANLY END ===

// === DIRECT MINIGAMES NAILS & BARBELL FIX START ===
(function attachDirectNailsAndBarbellMinigames() {
  if (window.__directNailsAndBarbellMinigames) return;
  window.__directNailsAndBarbellMinigames = true;

  function openNailsGameModal() {
    openSkillGame('nails');
    return;
    let bend = 0;
    const renderView = () => {
      const broken = bend >= 100;
      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">Александр (Евгенич) • Мини-игра «Сломай гвоздь»</div>
            <div class="modal-tag">Пообщаться с Александром (Евгеничем) и согнуть/сломать гвоздь</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
          <div>Степень изгиба / усталости гвоздя: <strong>${Math.min(100, bend)}%</strong></div>
          <div style="width:100%;height:14px;background:#e2e8f0;border-radius:7px;overflow:hidden;">
            <div style="width:${Math.min(100, bend)}%;height:100%;background:${broken ? '#16a34a' : '#ea580c'};transition:width 0.15s;"></div>
          </div>
          <div style="font-weight:600;color:${broken ? '#15803d' : '#1e3a8a'};">
            ${broken ? '💥 Гвоздь сломан пополам! Александр (Евгенич) жмёт руку.' : 'Нажимай «Согнуть гвоздь», чтобы довести металл до излома.'}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="mgNailsBend" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:7px 13px;font-weight:700;cursor:pointer;">💪 Согнуть гвоздь</button>
            <button type="button" id="mgNailsNew" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:7px 13px;font-weight:600;cursor:pointer;">Новый гвоздь</button>
          </div>
        </div>
      `);
      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#mgNailsBend').onclick = () => { bend += 25; renderView(); };
      modalContent.querySelector('#mgNailsNew').onclick = () => { bend = 0; renderView(); };
    };
    renderView();
  }

  function openBarbellGameModal() {
    openSkillGame('barbell');
    return;
    let reps = 0;
    const renderView = () => {
      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">Эдуардыч • Подход со штангой</div>
            <div class="modal-tag">Кабинет со штангой и внутренним отсеком</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
          <div>Выполнено повторений со штангой: <strong>${reps}</strong></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="mgBarbellLift" style="background:#16a34a;color:#fff;border:none;border-radius:6px;padding:7px 13px;font-weight:700;cursor:pointer;">🏋️ Сделать подход / повтор</button>
            <button type="button" id="mgBarbellReset" style="background:#334155;color:#fff;border:none;border-radius:6px;padding:7px 13px;font-weight:600;cursor:pointer;">Сброс</button>
          </div>
        </div>
      `);
      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#mgBarbellLift').onclick = () => { reps += 1; renderView(); };
      modalContent.querySelector('#mgBarbellReset').onclick = () => { reps = 0; renderView(); };
    };
    renderView();
  }

  canvas.addEventListener('click', (e) => {
    if (editMode) return;
    if (currentRoomId !== 'floor1_nails' && currentRoomId !== 'floor1_gym_office') return;

    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    const room = ROOMS[currentRoomId];
    const hit = (renderer && typeof renderer.hitTestFloor1Full3D === 'function')
      ? renderer.hitTestFloor1Full3D(sx, sy, room)
      : null;

    if (currentRoomId === 'floor1_nails' && hit && hit.data && hit.data.minigame === 'nails') {
      e.stopImmediatePropagation();
      openNailsGameModal();
      return;
    }
    if (currentRoomId === 'floor1_gym_office' && hit && hit.data && hit.data.minigame === 'barbell') {
      e.stopImmediatePropagation();
      openBarbellGameModal();
    }
  }, true);
})();
// === DIRECT MINIGAMES NAILS & BARBELL FIX END ===



// === EDITOR SUPPORT FOR FLOOR1 SPOTS START ===
(function attachFloor1EditorSupport() {
  if (window.__floor1EditorSupportAttached) return;
  window.__floor1EditorSupportAttached = true;

  let draggingSpot = null;
  let spotDragOffset = { x: 0, y: 0 };

  function ensureFloor1EditableWalls() {
    const r = ROOMS && ROOMS.floor1_corridor;
    if (!r) return;
    if (!Array.isArray(r.walls) || !r.walls.length) {
      r.walls = [
        { x1: 36, y1: 208, x2: 166, y2: 208, thickness: 6 },
        { x1: 228, y1: 208, x2: 920, y2: 208, thickness: 6 },
        { x1: 36, y1: 366, x2: 920, y2: 366, thickness: 6 }
      ];
    }
  }

  // При включении редактора на 1 этаже ставим удобный план/макет, чтобы можно было двигать любые стены и кабинеты
  const origToggleEd = typeof toggleEditMode === 'function' ? toggleEditMode : null;
  if (origToggleEd && !window.__floor1ToggleEdWrapped) {
    window.__floor1ToggleEdWrapped = true;
    toggleEditMode = function wrappedToggleEditMode(force) {
      origToggleEd(force);
      if (editMode && currentRoomId === 'floor1_corridor') {
        ensureFloor1EditableWalls();
        if (renderer) {
          renderer.viewMode = 'top';
          renderer.resetCamera();
        }
      }
    };
  }

  canvas.addEventListener('mousedown', (e) => {
    if (!editMode || currentRoomId !== 'floor1_corridor' || e.button !== 0) return;
    ensureFloor1EditableWalls();
    const pt = getCanvasPos(e);

    // Сначала проверяем ручки и сегменты стен (в любом инструменте редактора на 1 этаже)
    const wh = hitTestWall(pt.x, pt.y);
    if (wh) {
      e.stopImmediatePropagation();
      selectedWallIdx = wh.index;
      renderer.selectedWallIndex = wh.index;
      if (wh.part === 'p1') dragAction = 'wall_p1';
      else if (wh.part === 'p2') dragAction = 'wall_p2';
      else {
        dragAction = 'wall_move';
        dragOffset = { x: pt.x - wh.wall.x1, y: pt.y - wh.wall.y1, dx: wh.wall.x2 - wh.wall.x1, dy: wh.wall.y2 - wh.wall.y1 };
      }
      if (edInfo) edInfo.textContent = `Стена #${wh.index}: тяни концы или линию · (${wh.wall.x1},${wh.wall.y1}) → (${wh.wall.x2},${wh.wall.y2})`;
      return;
    }

    if (!renderer || typeof renderer._getFloor1InteractiveSpots3D !== 'function') return;
    const spots = renderer._getFloor1InteractiveSpots3D(ROOMS.floor1_corridor, 28, 36, 980, 548);
    for (let i = spots.length - 1; i >= 0; i--) {
      const s = spots[i];
      if (pt.x >= s.x && pt.x <= s.x + s.w && pt.y >= s.y && pt.y <= s.y + s.h) {
        e.stopImmediatePropagation();
        draggingSpot = s;
        renderer.selectedId = s.id;
        spotDragOffset = { x: pt.x - s.x, y: pt.y - s.y };
        if (edInfo) edInfo.textContent = `${s.num} (${s.title}): x=${Math.round(s.x)}, y=${Math.round(s.y)}, w=${Math.round(s.w)}, h=${Math.round(s.h)}`;
        return;
      }
    }
  }, true);

  canvas.addEventListener('mousemove', (e) => {
    if (!editMode || !draggingSpot || currentRoomId !== 'floor1_corridor') return;
    const pt = getCanvasPos(e);
    draggingSpot.x = Math.round((pt.x - spotDragOffset.x) / 4) * 4;
    draggingSpot.y = Math.round((pt.y - spotDragOffset.y) / 4) * 4;
    if (edInfo) edInfo.textContent = `${draggingSpot.num} (${draggingSpot.title}): x=${draggingSpot.x}, y=${draggingSpot.y}, w=${draggingSpot.w}, h=${draggingSpot.h}`;
  }, true);

  window.addEventListener('mouseup', () => {
    draggingSpot = null;
  });
})();
// === EDITOR SUPPORT FOR FLOOR1 SPOTS END ===

// === FLOOR1 ROOM CLICK DIALOG FIX START ===
(function attachCleanFloor1RoomClick() {
  if (window.__cleanFloor1RoomClickAttached) return;
  window.__cleanFloor1RoomClickAttached = true;

  canvas.addEventListener('click', (e) => {
    if (editMode || !currentRoomId.startsWith('floor1_')) return;
    if (!renderer || typeof renderer.hitTestFloor1Full3D !== 'function') return;

    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    const hit = renderer.hitTestFloor1Full3D(sx, sy, ROOMS[currentRoomId]);
    if (!hit || !hit.data) return;

    e.stopImmediatePropagation();
    const spot = hit.data;

    if (spot.minigame && typeof window.__runFloor1Minigame === 'function') {
      window.__runFloor1Minigame(spot.minigame);
      return;
    }
    if (spot.direct && spot.targetRoomId && ROOMS[spot.targetRoomId]) {
      setRoom(spot.targetRoomId);
      return;
    }
    if (typeof window.__openFloor1SpotDialog === 'function') {
      window.__openFloor1SpotDialog(spot);
    } else if (spot.targetRoomId && ROOMS[spot.targetRoomId]) {
      setRoom(spot.targetRoomId);
    }
  }, true);
})();
// === FLOOR1 ROOM CLICK DIALOG FIX END ===

// === DIRECT FLOOR1 CABINET CLICK FIX START ===
(function fixDirectFloor1CabinetClick() {
  if (window.__directFloor1CabinetClickFixed) return;
  window.__directFloor1CabinetClickFixed = true;

  function resolveFloor1Hit(clientX, clientY) {
    const room = ROOMS[currentRoomId];
    if (!room) return null;
    const rect = canvas.getBoundingClientRect();
    const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;

    if (renderer && typeof renderer.hitTestFloor1Full3D === 'function') {
      const h3 = renderer.hitTestFloor1Full3D(sx, sy, room);
      if (h3 && h3.data) return h3;
    }

    if (renderer && typeof renderer.screenToWorld === 'function' && typeof renderer._getFloor1InteractiveSpots3D === 'function') {
      const wp = renderer.screenToWorld(sx, sy, room);
      const spots = renderer._getFloor1InteractiveSpots3D(room, 28, 36, room.width || 980, room.height || 548) || [];
      for (let i = spots.length - 1; i >= 0; i--) {
        const s = spots[i];
        if (wp.x >= s.x && wp.x <= s.x + s.w && wp.y >= s.y && wp.y <= s.y + s.h) {
          return { kind: 'spot3d', data: s };
        }
      }
    }
    return null;
  }

  canvas.addEventListener('click', (e) => {
    if (editMode || !currentRoomId || !currentRoomId.startsWith('floor1_')) return;
    const hit = resolveFloor1Hit(e.clientX, e.clientY);
    if (!hit || !hit.data) return;

    const spot = hit.data;
    if (spot.minigame && typeof window.__runFloor1Minigame === 'function') {
      e.stopImmediatePropagation();
      window.__runFloor1Minigame(spot.minigame);
      return;
    }

    if (spot.targetRoomId && ROOMS[spot.targetRoomId]) {
      e.stopImmediatePropagation();
      setRoom(spot.targetRoomId);
    }
  }, true);
})();
// === DIRECT FLOOR1 CABINET CLICK FIX END ===

// === FLOOR1 CLICK DIAGNOSTIC & FALLBACK START ===
(function attachFloor1ClickDebugAndFallback() {
  if (window.__floor1ClickDebugAttached) return;
  window.__floor1ClickDebugAttached = true;

  canvas.addEventListener('click', (e) => {
    if (editMode) return;
    const room = ROOMS && ROOMS[currentRoomId];
    if (!room) return;

    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    const h3 = (renderer && typeof renderer.hitTestFloor1Full3D === 'function')
      ? renderer.hitTestFloor1Full3D(sx, sy, room)
      : null;

    if (h3 && h3.data && h3.data.targetRoomId && ROOMS[h3.data.targetRoomId]) {
      e.stopImmediatePropagation();
      setRoom(h3.data.targetRoomId);
    }
  }, true);
})();
// === FLOOR1 CLICK DIAGNOSTIC & FALLBACK END ===

// === РЕЖИМ ИГРЫ ЗА СВОЕГО ПЕРСОНАЖА START ===
(function initPlayAsCharacter() {
  if (window.__playModeInit) return;
  window.__playModeInit = true;

  let playMode = false;
  let playerNpc = null;
  let saved = null;
  const keys = Object.create(null);
  const joy = { active: false, id: null, dx: 0, dy: 0 };

  function playBounds(room) {
    if (!room) return { x1: 40, y1: 40, x2: 900, y2: 600 };
    if (room.id === 'floor1_corridor') return { x1: 48, y1: 220, x2: 912, y2: 358 };
    if (room.id === 'floor1_suite') return { x1: 76, y1: 84, x2: 880, y2: 572 };
    if (room.id === 'floor1_nails') return { x1: 128, y1: 118, x2: 572, y2: 462 };
    if (room.id === 'floor1_openspace') return { x1: 98, y1: 102, x2: 842, y2: 538 };
    if (room.id === 'floor1_gym_office') return { x1: 108, y1: 108, x2: 712, y2: 512 };
    if (room.id === 'xray_lab') return { x1: 40, y1: 46, x2: 920, y2: 630 };
    if (room.id === 'press_hall') return { x1: 198, y1: 44, x2: 722, y2: 648 };
    if (room.id === 'sports_hall') return { x1: 70, y1: 56, x2: (room.width || 1120) - 70, y2: (room.height || 680) - 56 };
    if (room.id === 'core_opening') return { x1: 46, y1: 44, x2: 1054, y2: 636 };
    if (room.id === 'sample_prep') return { x1: 46, y1: 48, x2: 1114, y2: 620 };
    return { x1: 40, y1: 40, x2: (room.width || 980) - 46, y2: Math.min((room.height || 680) - 44, 630) };
  }

  function findFreePoint(room) {
    const b = playBounds(room);
    const cx = (b.x1 + b.x2) / 2, cy = (b.y1 + b.y2) / 2;
    let best = { x: cx, y: cy }, bestD = Infinity;
    for (let x = b.x1 + 12; x <= b.x2 - 12; x += 22) {
      for (let y = b.y1 + 12; y <= b.y2 - 12; y += 22) {
        if (typeof isPositionBlocked === 'function' && room && isPositionBlocked(x, y, room)) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (d < bestD) { bestD = d; best = { x, y }; }
      }
    }
    // Если всё занято (маловероятно) — хотя бы не у самой стены
    return best;
  }

  function getOrCreatePlayer() {
    let npc = npcState.find((n) => n.id === 'emp_onboarded_user');
    if (npc && npc.roomId && ROOMS[npc.roomId]) return npc;
    let assign = {};
    try { assign = JSON.parse(localStorage.getItem('labtwin_employee_room_assignments_v1') || '{}') || {}; } catch (_) {}
    const roomId = ROOMS[assign.roomId] ? assign.roomId : currentRoomId;
    const room = ROOMS[roomId];
    const pt = findFreePoint(room);
    if (!npc) {
      npc = {
        id: 'emp_onboarded_user',
        name: assign.name || 'Мой сотрудник',
        role: assign.role || 'Сотрудник',
        status: 'Мой персонаж',
        color: assign.shirt || '#2563eb',
        pose: 'stand',
        activity: 'idle',
        avatar: { hair: assign.hair || '#1e293b', shirt: assign.shirt || '#2563eb', skin: '#f1c29b', pants: assign.pants || '#0f172a', skinId: 'classic' },
        roomId, x: pt.x, y: pt.y,
        waypoints: [{ roomId, x: pt.x, y: pt.y }], wpIndex: 0, waitTimer: 999999
      };
      npcState.push(npc);
    } else {
      npc.roomId = roomId;
      npc.x = pt.x; npc.y = pt.y;
    }
    return npc;
  }

  function buildHud() {
    if (document.getElementById('playHud')) return;
    const hud = document.createElement('div');
    hud.id = 'playHud';
    hud.innerHTML = `
      <div class="play-tip">🎮 <b>Режим игры</b> · <b>WASD / стрелки</b> — идти · <b>E</b> — взаимодействовать · <b>Esc</b> — выйти</div>
      <div id="playStick" class="play-stick"><div id="playKnob" class="play-knob"></div></div>
      <button type="button" id="playActionBtn" class="play-action">⚡ Действие</button>
      <button type="button" id="playExitBtn" class="play-exit">Выйти из игры</button>
    `;
    document.body.appendChild(hud);
    const stick = hud.querySelector('#playStick');
    const knob = hud.querySelector('#playKnob');
    const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`; };
    const movePoint = (e) => {
      const r = stick.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = (e.clientX - cx) / (r.width / 2);
      let dy = (e.clientY - cy) / (r.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      joy.dx = dx; joy.dy = dy;
      setKnob(dx, dy);
    };
    stick.addEventListener('pointerdown', (e) => { e.preventDefault(); joy.active = true; joy.id = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch (_) {} movePoint(e); });
    stick.addEventListener('pointermove', (e) => { if (joy.active && e.pointerId === joy.id) movePoint(e); });
    const endJoy = (e) => { if (joy.active && (!e || e.pointerId === joy.id)) { joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0; setKnob(0, 0); } };
    stick.addEventListener('pointerup', endJoy);
    stick.addEventListener('pointercancel', endJoy);
    hud.querySelector('#playActionBtn').addEventListener('click', () => tryInteract());
    hud.querySelector('#playExitBtn').addEventListener('click', () => setPlayMode(false));
  }

  function updatePlayer() {
    if (!playMode || !playerNpc) return;
    const room = ROOMS[currentRoomId];
    if (!room) return;
    if (playerNpc.roomId !== currentRoomId) {
      const pt = findFreePoint(room);
      playerNpc.roomId = currentRoomId;
      playerNpc.x = pt.x; playerNpc.y = pt.y;
    }
    let mx = 0, my = 0;
    if (keys.KeyW || keys.ArrowUp) my -= 1;
    if (keys.KeyS || keys.ArrowDown) my += 1;
    if (keys.KeyA || keys.ArrowLeft) mx -= 1;
    if (keys.KeyD || keys.ArrowRight) mx += 1;
    if (joy.active) { mx += joy.dx; my += joy.dy; }
    const len = Math.hypot(mx, my);
    const b = playBounds(room);
    const clamp = (x, y) => ({
      x: Math.max(b.x1, Math.min(b.x2, x)),
      y: Math.max(b.y1, Math.min(b.y2, y))
    });
    const stuck = typeof isPositionBlocked === 'function' && isPositionBlocked(playerNpc.x, playerNpc.y, room);
    const blocked = (x, y) => !stuck && typeof pathBlockedByWall === 'function' && Boolean(pathBlockedByWall(playerNpc.x, playerNpc.y, x, y, room));
    if (len > 0.08) {
      const speed = 2.3;
      const vx = (mx / Math.max(1, len)) * speed;
      const vy = (my / Math.max(1, len)) * speed;
      const nx = clamp(playerNpc.x + vx, playerNpc.y).x;
      if (!blocked(nx, playerNpc.y)) playerNpc.x = nx;
      const ny = clamp(playerNpc.x, playerNpc.y + vy).y;
      if (!blocked(playerNpc.x, ny)) playerNpc.y = ny;
      playerNpc.activity = 'walk';
    } else if (playerNpc.activity === 'walk') {
      playerNpc.activity = 'idle';
    }
    playerNpc.pose = 'stand';
    playerNpc._working = false;
    playerNpc.waypoints = [{ roomId: currentRoomId, x: playerNpc.x, y: playerNpc.y }];
    playerNpc.waitTimer = 999999;
  }

  function openEquipmentGameModal(eq) {
    openModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">${escapeHtml(eq.name || 'Прибор')}</div>
          <div class="modal-tag">${escapeHtml(eq.gost || 'Лабораторный стенд')}</div>
        </div>
        <button id="mClose">✕</button>
      </div>
      <div class="modal-body">${escapeHtml(eq.method || '')}</div>
      <div class="modal-actions">
        <button id="mClose2">Закрыть</button>
        <button class="primary" id="mStartGame">▶ Запустить мини-игру</button>
      </div>
    `);
    modalContent.querySelector('#mClose').onclick = closeModal;
    modalContent.querySelector('#mClose2').onclick = closeModal;
    modalContent.querySelector('#mStartGame').onclick = () => { renderMiniGame(modalContent, eq, closeModal); };
  }

  function tryInteract() {
    if (!playMode || !playerNpc) return;
    const room = ROOMS[currentRoomId];
    // 1) Зоны/кабинеты/лестницы 1 этажа
    if (currentRoomId.startsWith('floor1_') && renderer && typeof renderer._getFloor1InteractiveSpots3D === 'function') {
      const spots = renderer._getFloor1InteractiveSpots3D(room, 28, 36, room.width || 980, room.id === 'floor1_corridor' ? 548 : 660) || [];
      let best = null, bestD = 1e9;
      for (const s of spots) {
        const dx = Math.max(s.x - playerNpc.x, 0, playerNpc.x - (s.x + s.w));
        const dy = Math.max(s.y - playerNpc.y, 0, playerNpc.y - (s.y + s.h));
        const d = Math.hypot(dx, dy);
        if (d < bestD) { bestD = d; best = s; }
      }
      if (best && bestD <= 44 && typeof window.__handleFloor1SpotClick === 'function') {
        window.__handleFloor1SpotClick(best);
        return;
      }
    }
    // 2) Интерактивное оборудование зала (прессовый зал, пробоподготовка и т.д.)
    if (Array.isArray(EQUIPMENT)) {
      let best = null, bestD = 1e9;
      for (const e of EQUIPMENT) {
        if (e.roomId !== currentRoomId || !e.interactive) continue;
        const dx = Math.max(e.x - playerNpc.x, 0, playerNpc.x - (e.x + e.w));
        const dy = Math.max(e.y - playerNpc.y, 0, playerNpc.y - (e.y + e.h));
        const d = Math.hypot(dx, dy);
        if (d < bestD) { bestD = d; best = e; }
      }
      if (best && bestD <= 74) {
        openEquipmentGameModal(best);
        return;
      }
    }
    // 3) Сотрудник рядом
    let near = null, nd = 1e9;
    for (const n of npcState) {
      if (n.roomId !== currentRoomId || n === playerNpc) continue;
      const d = Math.hypot(n.x - playerNpc.x, n.y - playerNpc.y);
      if (d < nd) { nd = d; near = n; }
    }
    if (near && nd <= 54 && typeof openStaffProfileModal === 'function') {
      openStaffProfileModal(near);
      return;
    }
    showToast('Рядом ничего нет — подойди ближе к прибору, кабинету или сотруднику.', 'info');
  }

  function setPlayMode(on) {
    if (on === playMode) return;
    if (on && editMode && typeof toggleEditMode === 'function') toggleEditMode(false);
    playMode = on;
    const btn = document.getElementById('btnPlayMode');
    if (on) {
      playerNpc = getOrCreatePlayer();
      // Играем в том помещении, где пользователь сейчас находится — переносим персонажа сюда.
      if (playerNpc.roomId !== currentRoomId && ROOMS[currentRoomId]) {
        const pt = findFreePoint(ROOMS[currentRoomId]);
        playerNpc.roomId = currentRoomId;
        playerNpc.x = pt.x; playerNpc.y = pt.y;
      }
      saved = {
        pose: playerNpc.pose, activity: playerNpc.activity, waypoints: playerNpc.waypoints,
        wpIndex: playerNpc.wpIndex, waitTimer: playerNpc.waitTimer
      };
      playerNpc._isPlayer = true;
      playerNpc.pose = 'stand';
      playerNpc.activity = 'idle';
      playerNpc.waitTimer = 999999;
      playerNpc._working = false;
      buildHud();
      const hud = document.getElementById('playHud');
      if (hud) hud.classList.add('open');
      if (btn) btn.textContent = '⏹ Выйти из игры';
      showToast(`Играешь за «${playerNpc.name}». WASD/стрелки — идти, E — взаимодействовать, Esc — выйти.`, 'success');
    } else {
      if (playerNpc) {
        playerNpc._isPlayer = false;
        playerNpc.activity = (saved && saved.activity) || 'idle';
        playerNpc.pose = (saved && saved.pose) || 'stand';
        if (saved && Array.isArray(saved.waypoints)) playerNpc.waypoints = saved.waypoints;
        playerNpc.waitTimer = (saved && saved.waitTimer) || 999999;
      }
      const hud = document.getElementById('playHud');
      if (hud) hud.classList.remove('open');
      if (btn) btn.textContent = '🎮 Играть за себя';
      for (const k of Object.keys(keys)) delete keys[k];
      // Выход из игры за персонажа никогда не оставляет включённым редактор.
      if (editMode && typeof toggleEditMode === 'function') toggleEditMode(false);
    }
  }

  const addBtn = () => {
    const nav = document.querySelector('header .nav-controls');
    if (!nav || document.getElementById('btnPlayMode')) return;
    const btn = document.createElement('button');
    btn.id = 'btnPlayMode';
    btn.type = 'button';
    btn.textContent = '🎮 Играть за себя';
    btn.onclick = () => setPlayMode(!playMode);
    nav.appendChild(btn);
  };
  addBtn();
  setTimeout(addBtn, 0);

  window.addEventListener('keydown', (e) => {
    if (!playMode) return;
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.code === 'Escape') { setPlayMode(false); return; }
    if (e.code === 'KeyE') { e.preventDefault(); tryInteract(); return; }
    keys[e.code] = true;
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k of Object.keys(keys)) delete keys[k]; });

  window.__updatePlayMode = () => { if (playMode) updatePlayer(); };
  window.__isPlayModeActive = () => playMode;
  window.__exitPlayMode = () => setPlayMode(false);
})();
// === РЕЖИМ ИГРЫ ЗА СВОЕГО ПЕРСОНАЖА END ===

// === СПОРТЗАЛ: РАСПИСАНИЕ БРОНЕЙ, ВИДЫ СПОРТА, СВЕТ START ===
(function initSportsHallBookingV2() {
  if (window.__sportsBookingV2) return;
  window.__sportsBookingV2 = true;

  const BOOK_KEY = 'labtwin_sports_hall_bookings_v1';
  const SPORTS = [
    { id: 'basketball', label: 'Баскетбол 5×5', icon: '🏀' },
    { id: 'volleyball', label: 'Волейбол 6×6', icon: '🏐' },
    { id: 'futsal', label: 'Мини-футбол 5×5', icon: '⚽' },
    { id: 'fitness', label: 'Йога / ОФП', icon: '🧘' }
  ];
  const sportLabel = (id) => (SPORTS.find((s) => s.id === id) || SPORTS[0]).label;

  let bookingsCache = null;
  function loadBookings() {
    if (Array.isArray(bookingsCache)) return bookingsCache;
    try {
      const raw = JSON.parse(localStorage.getItem(BOOK_KEY) || '[]');
      bookingsCache = Array.isArray(raw) ? raw : [];
    } catch (_) { bookingsCache = []; }
    return bookingsCache;
  }
  function saveBookings(list) {
    bookingsCache = list;
    try { localStorage.setItem(BOOK_KEY, JSON.stringify(list)); } catch (_) {}
  }
  const pad2 = (n) => String(n).padStart(2, '0');
  const todayStr = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const toMin = (hm) => { const [h, m] = String(hm || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const minToHm = (m) => `${pad2(Math.floor(m / 60) % 24)}:${pad2(m % 60)}`;
  function isActiveNow(b) {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    return b.date === todayStr(now) && toMin(b.from) <= mins && mins < toMin(b.to);
  }
  function getActiveBooking() {
    return loadBookings().find(isActiveNow) || null;
  }
  function overlaps(list, date, from, to) {
    const f = toMin(from), t = toMin(to);
    return list.some((b) => b.date === date && f < toMin(b.to) && toMin(b.from) < t);
  }

  function ensureBar() {
    let bar = document.getElementById('sportsHallHubBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'sportsHallHubBar';
      document.body.appendChild(bar);
    }
    bar.className = 'sports-hub';
    return bar;
  }

  function renderBar(bar, active, dim, mode) {
    bar.innerHTML = `
      <div class="sh-head">
        <span class="sh-title">🏟 Спортивный зал</span>
        <span class="sh-status ${dim ? 'sh-status--off' : 'sh-status--on'}">${dim ? '🌙 Потушен' : '● ' + sportLabel(mode)}</span>
      </div>
      <div class="sh-now">${active
        ? `<b>${escapeHtml(sportLabel(active.sport))}</b> · ${escapeHtml(active.from)}–${escapeHtml(active.to)} · ${escapeHtml(active.person || 'Сотрудник')}`
        : 'Активной брони нет. Забронируйте зал — включится свет и нужный вид спорта.'}</div>
      <div class="sh-modes">
        ${SPORTS.map((s) => `<button type="button" data-sh-mode="${s.id}" class="sh-mode ${!dim && mode === s.id ? 'active' : ''}">${s.icon} ${s.label}</button>`).join('')}
      </div>
      <div class="sh-actions">
        <button type="button" class="sh-btn sh-btn--book" id="shBookBtn">🏟 Забронировать зал</button>
        <button type="button" class="sh-btn" id="shListBtn">📅 Расписание</button>
      </div>
    `;
    bar.querySelectorAll('[data-sh-mode]').forEach((b) => {
      b.onclick = () => {
        const act = getActiveBooking();
        if (act) {
          if (act.sport !== b.dataset.shMode) showToast(`Зал занят бронью: ${sportLabel(act.sport)} до ${act.to}.`, 'warning');
          return;
        }
        openHallBookingModal(b.dataset.shMode);
      };
    });
    bar.querySelector('#shBookBtn').onclick = () => openHallBookingModal(mode);
    bar.querySelector('#shListBtn').onclick = () => openSportsScheduleModal();
  }

  // Переопределяем отрисовку панели спортзала: состояние определяется бронью на текущее время.
  syncSportsHallRuntime = function syncSportsHallRuntimeV2() {
    const room = ROOMS.sports_hall;
    const bar = ensureBar();
    const active = getActiveBooking();
    const dim = !active;
    const mode = active ? active.sport : 'basketball';
    if (room) {
      room._hallDim = dim;
      room.sportMode = mode;
    }
    if (currentRoomId !== 'sports_hall' || !room) {
      bar.style.display = 'none';
      return;
    }
    bar.style.display = 'flex';
    // Состав на площадке: команды только при активной брони командного спорта
    const teamActive = !dim && mode !== 'fitness';
    const count = mode === 'volleyball' ? 6 : 5;
    for (let i = 1; i <= 6; i++) {
      const b = npcState.find((n) => n.id === 'bball_blue_' + i);
      const o = npcState.find((n) => n.id === 'bball_orange_' + i);
      const target = teamActive && i <= count ? 'sports_hall' : '_bench_sports_hall';
      if (b) { b.roomId = target; b.team = 'blue'; }
      if (o) { o.roomId = target; o.team = 'orange'; }
    }
    const sig = `${dim}|${mode}|${active ? `${active.id}:${active.from}:${active.to}:${active.person}` : ''}|${loadBookings().length}`;
    if (bar.dataset.sig !== sig) {
      bar.dataset.sig = sig;
      renderBar(bar, active, dim, mode);
    }
  };

  function openHallBookingModal(presetSport) {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const defFrom = Math.min(23 * 60 + 30, Math.floor(nowMin / 30) * 30);
    const defTo = Math.min(23 * 60 + 59, defFrom + 90);
    let assign = {};
    try { assign = JSON.parse(localStorage.getItem('labtwin_employee_room_assignments_v1') || '{}') || {}; } catch (_) {}
    const defPerson = assign.name || 'Сотрудник';

    const draw = () => {
      const list = loadBookings().slice().sort((a, b) => (a.date + a.from).localeCompare(b.date + b.from));
      const rows = list.length
        ? list.map((b) => `
            <div class="cab-meeting ${isActiveNow(b) ? 'cab-meeting--live' : ''}">
              <div>
                <b>${escapeHtml(sportLabel(b.sport))} · ${escapeHtml(b.date)} ${escapeHtml(b.from)}–${escapeHtml(b.to)}${isActiveNow(b) ? ' · идёт сейчас' : ''}</b>
                <span>${escapeHtml(b.person || 'Сотрудник')}</span>
              </div>
              <button type="button" class="sg-btn" data-del-booking="${escapeHtml(b.id)}" style="padding:4px 9px;">✕</button>
            </div>`).join('')
        : '<div style="font-size:12px;color:var(--muted);">Броней пока нет — зал потушен.</div>';

      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">Бронирование спортзала</div>
            <div class="modal-tag">В часы брони зал загорается и перестраивается под выбранный спорт; вне брони — потушен</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:11px;">
          <div class="cab-form">
            <div class="cab-section-title">🏟 Новая бронь</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <label style="display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--muted);">Вид спорта
                <select id="bkSport">${SPORTS.map((s) => `<option value="${s.id}" ${s.id === presetSport ? 'selected' : ''}>${s.icon} ${s.label}</option>`).join('')}</select>
              </label>
              <label style="display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--muted);">Дата
                <input id="bkDate" type="date" value="${todayStr(now)}" />
              </label>
              <label style="display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--muted);">С
                <input id="bkFrom" type="time" value="${minToHm(defFrom)}" />
              </label>
              <label style="display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--muted);">До
                <input id="bkTo" type="time" value="${minToHm(defTo)}" />
              </label>
            </div>
            <label style="display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--muted);">Кто бронирует
              <input id="bkPerson" type="text" value="${escapeHtml(defPerson)}" />
            </label>
            <div class="sg-msg sg-msg--info" id="bkMsg">Если бронь покрывает текущее время, зал сразу включит свет и сменит вид спорта.</div>
            <button type="button" class="sg-btn sg-btn--primary" id="bkSave" style="align-self:flex-start;">Забронировать</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;max-height:170px;overflow-y:auto;">
            <div class="cab-section-title">📅 Расписание броней (${list.length})</div>
            ${rows}
          </div>
        </div>
        <div class="modal-actions"><button id="mCancel">Закрыть</button></div>
      `);

      const closeIt = () => closeModal();
      modalContent.querySelector('#mClose').onclick = closeIt;
      modalContent.querySelector('#mCancel').onclick = closeIt;
      const msgEl = modalContent.querySelector('#bkMsg');
      const setMsg = (text, tone) => {
        msgEl.textContent = text;
        msgEl.className = `sg-msg sg-msg--${tone}`;
      };
      modalContent.querySelector('#bkSave').onclick = () => {
        const sport = modalContent.querySelector('#bkSport').value || 'basketball';
        const date = modalContent.querySelector('#bkDate').value;
        const from = modalContent.querySelector('#bkFrom').value;
        const to = modalContent.querySelector('#bkTo').value;
        const person = (modalContent.querySelector('#bkPerson').value || '').trim() || 'Сотрудник';
        if (!date || !from || !to) { setMsg('Заполните дату и время брони.', 'warn'); return; }
        if (toMin(from) >= toMin(to)) { setMsg('Время окончания должно быть позже времени начала.', 'warn'); return; }
        if (overlaps(loadBookings(), date, from, to)) { setMsg('Это время уже занято другой бронью — выберите другое.', 'warn'); return; }
        const bk = { id: 'bk_' + Date.now().toString(36), sport, date, from, to, person };
        saveBookings([...loadBookings(), bk]);
        syncSportsHallRuntime();
        if (isActiveNow(bk)) {
          showToast(`Зал забронирован на «${sportLabel(sport)}» (${from}–${to}) — свет включён, вид спорта изменён!`, 'success');
        } else {
          showToast(`Зал забронирован: ${sportLabel(sport)}, ${date} ${from}–${to}.`, 'success');
        }
        draw();
      };
      modalContent.querySelectorAll('[data-del-booking]').forEach((b) => {
        b.onclick = () => {
          saveBookings(loadBookings().filter((x) => x.id !== b.dataset.delBooking));
          syncSportsHallRuntime();
          showToast('Бронь отменена.', 'info');
          draw();
        };
      });
    };
    draw();
  }

  function openSportsScheduleModal() {
    openHallBookingModal(getActiveBooking()?.sport || 'basketball');
  }

  window.__openHallBookingModal = openHallBookingModal;
  window.__openSportsScheduleModal = openSportsScheduleModal;
  window.__getActiveSportsBooking = getActiveBooking;
})();
// === СПОРТЗАЛ: РАСПИСАНИЕ БРОНЕЙ, ВИДЫ СПОРТА, СВЕТ END ===
