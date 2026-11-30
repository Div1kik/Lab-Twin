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
      top: calc(6px + env(safe-area-inset-top)) !important;
      bottom: auto !important;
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
editorBar.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:900;background:rgba(15,23,42,0.92);border:1px solid rgba(56,189,248,0.65);border-radius:8px;padding:4px 8px;display:flex;gap:4px;flex-wrap:wrap;align-items:center;max-width:96vw;font-family:sans-serif;font-size:10.5px;color:#f8fafc;box-shadow:0 6px 18px rgba(0,0,0,0.35);';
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
        <div class="modal-title">Сотрудник: ${npc.name}</div>
        <div class="modal-tag">Профиль и спецодежда · Маршрут задаётся прямо на карте</div>
      </div>
      <button id="mClose">✕</button>
    </div>
    <div class="modal-body" style="display:flex;flex-direction:column;gap:9px;">
      <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">
        <span>Имя сотрудника</span>
        <input id="stName" type="text" value="${npc.name}" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:6px 8px;" />
      </label>
      <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">
        <span>Должность / специализация</span>
        <input id="stRole" type="text" value="${npc.role || ''}" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:6px 8px;" />
      </label>
      <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">
        <span>Текущая задача</span>
        <input id="stStatus" type="text" value="${npc.status || ''}" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:6px 8px;" />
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
  editMode = typeof force === 'boolean' ? force : !editMode;
  renderer.editMode = editMode;
  if (!editMode) {
    selectedEq = null;
    selectedWallIdx = -1;
    selectedDoor = null;
    routeDrawingMode = false;
    edRouteBtn.textContent = '📍 Маршрут';
    edRouteBtn.style.background = '#166534';
    dragAction = null;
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
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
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
    <textarea readonly style="width:100%;height:260px;background:#0f172a;color:#38bdf8;border:1px solid #334155;border-radius:8px;padding:10px;font-family:monospace;font-size:12px;">${dump}</textarea>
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

function openModal(html) {
  modalContent.innerHTML = html;
  backdrop.classList.add('open');
}

function closeModal() {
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
updateBasketballMatch(ROOMS[currentRoomId], npcState);
  for (const npc of npcState) {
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

  requestAnimationFrame(loop);
}

setRoom('press_hall');
ensureLabAndCourtPeople();
loop();
// === LABTWIN MOBILE & STAFF TAP PATCH START ===
function openStaffProfileModal(npc) {
  if (!npc) return;
  openModal(`
    <div class="modal-header">
      <div>
        <div class="modal-title">${npc.name}</div>
        <div class="modal-tag">${npc.role || 'Сотрудник лаборатории'}</div>
      </div>
      <button id="mClose">✕</button>
    </div>
    <div class="modal-body">
      <p><strong>Текущая задача:</strong> ${npc.status || 'Работает в зале'}</p>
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
  if (tourBtn) tourBtn.onclick = () => alert(`Заявка на экскурсию к сотруднику (${npc.name}) сформирована (демо-режим).`);
  const chatBtn = modalContent.querySelector('#mChat');
  if (chatBtn) chatBtn.onclick = () => alert(`Открытие корпоративного чата с ${npc.name} будет подключено при интеграции с порталом.`);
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
// === FINAL SPORTS HALL RUNTIME START ===
(function initFinalSportsHallRuntime() {
  if (typeof SPORTS_MODES === 'undefined') {
    window.SPORTS_MODES = {
      basketball: {
        id: 'basketball',
        label: 'Баскетбол 5×5',
        subtitle: 'Матч 5×5 • Команды «Геотехника» и «Аналитика»',
        coach: 'Артём Волков (тренер по баскетболу)',
        vibe: 'Динамичный игровой темп, открытые слоты для знакомства с командой и разбор комбинаций.'
      },
      volleyball: {
        id: 'volleyball',
        label: 'Волейбол 6×6',
        subtitle: 'Игра 6×6 • Сетка по центру и командный приём',
        coach: 'Елена Морозова (тренер игровых видов)',
        vibe: 'Командная сыгранность, страховка и дружеские микс-игры после основной тренировки.'
      },
      futsal: {
        id: 'futsal',
        label: 'Мини-футбол 5×5',
        subtitle: 'Мини-футбол 5×5 • Быстрые атаки и ворота на площадке',
        coach: 'Денис Соколов (тренер по мини-футболу)',
        vibe: 'Интенсивная кардио-нагрузка, розыгрыши в пас и регулярные вечерние составы.'
      },
      fitness: {
        id: 'fitness',
        label: 'Функционал / ОФП',
        subtitle: 'Групповая ОФП • Выносливость, взрывная сила и мобильность',
        coach: 'Максим Орлов (инструктор ОФП и восстановления)',
        vibe: 'Круговые станции, работа в парах и комфортный вход для новичков любого уровня.'
      }
    };
  }

  if (typeof currentSportMode === 'undefined') {
    window.currentSportMode = 'basketball';
  }

  function getMode() {
    return (typeof currentSportMode !== 'undefined' && SPORTS_MODES[currentSportMode])
      ? currentSportMode
      : 'basketball';
  }

  function applySportMode(modeId) {
    if (!SPORTS_MODES[modeId]) return;
    currentSportMode = modeId;
    const room = ROOMS && ROOMS.sports_hall;
    if (room) {
      room.sportMode = modeId;
      room.isBasketballCourt = true;
      room.floorId = 'floor_2';
      room.subtitle = '2 этаж • ' + SPORTS_MODES[modeId].subtitle;
      const subEl = document.getElementById('roomSubtitle');
      if (subEl && currentRoomId === 'sports_hall') subEl.textContent = room.subtitle;
    }
    ensurePlayersAndHub(true);
  }

  function showTrainingWindow() {
    const mode = getMode();
    const sp = SPORTS_MODES[mode];
    const chips = Object.values(SPORTS_MODES).map((m) => {
      const act = m.id === mode;
      return `<button type="button" data-tr-mode="${m.id}" style="padding:6px 10px;border-radius:7px;border:1px solid ${act ? '#38bdf8' : '#475569'};background:${act ? '#0284c7' : '#1e293b'};color:#fff;font-size:12px;font-weight:${act ? '700' : '500'};cursor:pointer;">${m.label}</button>`;
    }).join('');

    openModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">Записаться на тренировку</div>
          <div class="modal-tag">Живая группа, тренер и знакомство с составом</div>
        </div>
        <button id="mClose">✕</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;">${chips}</div>
        <div style="background:rgba(15,23,42,0.65);border:1px solid #334155;border-radius:8px;padding:10px;font-size:12px;line-height:1.45;">
          <div><strong>Направление:</strong> ${sp.label}</div>
          <div><strong>Тренер:</strong> ${sp.coach}</div>
          <div style="color:#cbd5e1;margin-top:4px;">${sp.vibe}</div>
        </div>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">
          <span>Время тренировки</span>
          <select id="trSlot" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:7px 8px;">
            <option>Сегодня • 19:00</option>
            <option>Сегодня • 20:30</option>
            <option>Завтра • 18:30</option>
            <option>Суббота • 11:00</option>
          </select>
        </label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">
          <span>Ваше имя и уровень</span>
          <input id="trUser" type="text" placeholder="Например: Владислав, средний уровень" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:7px 8px;" />
        </label>
      </div>
      <div class="modal-actions">
        <button id="mCancel">Отмена</button>
        <button class="primary" id="mSendTrain">Записаться</button>
      </div>
    `);

    modalContent.querySelector('#mClose').onclick = closeModal;
    modalContent.querySelector('#mCancel').onclick = closeModal;
    modalContent.querySelectorAll('[data-tr-mode]').forEach((b) => {
      b.onclick = () => {
        applySportMode(b.dataset.trMode);
        showTrainingWindow();
      };
    });
    modalContent.querySelector('#mSendTrain').onclick = () => {
      const slot = modalContent.querySelector('#trSlot').value;
      const who = (modalContent.querySelector('#trUser').value || 'Участник').trim();
      alert(`Вы записаны на тренировку!\nНаправление: ${sp.label}\nВремя: ${slot}\nУчастник: ${who}`);
      closeModal();
    };
  }

  function showBookingWindow() {
    const mode = getMode();
    const sp = SPORTS_MODES[mode];
    let hrs = 1;

    const redraw = () => {
      const chips = Object.values(SPORTS_MODES).map((m) => {
        const act = m.id === mode;
        return `<button type="button" data-bk-mode="${m.id}" style="padding:6px 10px;border-radius:7px;border:1px solid ${act ? '#f59e0b' : '#475569'};background:${act ? '#d97706' : '#1e293b'};color:#fff;font-size:12px;font-weight:${act ? '700' : '500'};cursor:pointer;">${m.label}</button>`;
      }).join('');

      const durBtns = [1, 1.5, 2].map((h) => {
        const act = hrs === h;
        return `<button type="button" data-bk-h="${h}" style="padding:6px 10px;border-radius:7px;border:1px solid ${act ? '#38bdf8' : '#475569'};background:${act ? '#0369a1' : '#1e293b'};color:#fff;font-size:12px;cursor:pointer;">${h} ч</button>`;
      }).join('');

      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">Забронировать зал</div>
            <div class="modal-tag">Свободное окно под игру, спарринг или свою команду</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">${chips}</div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span style="font-size:12px;color:#cbd5e1;">Длительность:</span>
            ${durBtns}
          </div>
          <div style="background:rgba(15,23,42,0.65);border:1px solid #334155;border-radius:8px;padding:10px;font-size:12px;line-height:1.45;">
            <div><strong>Режим площадки:</strong> ${sp.label}</div>
            <div><strong>Длительность:</strong> ${hrs} ч</div>
          </div>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;">
            <span>Время начала и комментарий</span>
            <input id="bkComment" type="text" placeholder="Например: 21:00, берём мячи и манишки" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:7px 8px;" />
          </label>
        </div>
        <div class="modal-actions">
          <button id="mCancel">Отмена</button>
          <button class="primary" id="mSendBook">Забронировать</button>
        </div>
      `);

      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#mCancel').onclick = closeModal;
      modalContent.querySelectorAll('[data-bk-mode]').forEach((b) => {
        b.onclick = () => {
          applySportMode(b.dataset.bkMode);
          showBookingWindow();
        };
      });
      modalContent.querySelectorAll('[data-bk-h]').forEach((b) => {
        b.onclick = () => {
          hrs = Number(b.dataset.bkH);
          redraw();
        };
      });
      modalContent.querySelector('#mSendBook').onclick = () => {
        const note = (modalContent.querySelector('#bkComment').value || 'Стандартная подготовка зала').trim();
        alert(`Зал забронирован!\nРежим: ${sp.label}\nДлительность: ${hrs} ч\nКомментарий: ${note}`);
        closeModal();
      };
    };

    redraw();
  }

  let tick = 0;

  function ensurePlayersAndHub(forcePos = false) {
    const room = ROOMS && ROOMS.sports_hall;
    if (room) {
      room.floorId = 'floor_2';
      room.isBasketballCourt = true;
      room.sportMode = getMode();
      if (!room.isoCorner) room.isoCorner = 'bottom_right';
      if (!room._score) room._score = { blue: 12, orange: 10 };
      if (!room._ball) room._ball = { x: 380, y: 340, z: 0 };
    }

    const inSports = (typeof currentRoomId !== 'undefined' && currentRoomId === 'sports_hall');
    let hub = document.getElementById('finalSportsHub');

    if (!inSports) {
      if (hub) hub.style.display = 'none';
      return;
    }

    const mode = getMode();
    const count = mode === 'volleyball' ? 6 : 5;
    const blueSpots = [
      [180, 340], [260, 210], [270, 470], [330, 250], [340, 420], [300, 340]
    ];
    const orangeSpots = [
      [560, 340], [480, 210], [470, 470], [420, 250], [415, 420], [450, 340]
    ];

    for (let i = 1; i <= 6; i++) {
      const bId = 'bball_blue_' + i;
      let bp = npcState.find((n) => n.id === bId);
      if (!bp) {
        bp = {
          id: bId,
          name: 'Игрок ' + i + ' (Синие)',
          role: SPORTS_MODES[mode].label + ' • Синие',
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
      bp.homeX = blueSpots[i - 1][0];
      bp.homeY = blueSpots[i - 1][1];
      if (forcePos || typeof bp.x !== 'number' || Number.isNaN(bp.x)) bp.x = bp.homeX;
      if (forcePos || typeof bp.y !== 'number' || Number.isNaN(bp.y)) bp.y = bp.homeY;

      const oId = 'bball_orange_' + i;
      let op = npcState.find((n) => n.id === oId);
      if (!op) {
        op = {
          id: oId,
          name: 'Игрок ' + i + ' (Оранж.)',
          role: SPORTS_MODES[mode].label + ' • Оранжевые',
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
      op.homeX = orangeSpots[i - 1][0];
      op.homeY = orangeSpots[i - 1][1];
      if (forcePos || typeof op.x !== 'number' || Number.isNaN(op.x)) op.x = op.homeX;
      if (forcePos || typeof op.y !== 'number' || Number.isNaN(op.y)) op.y = op.homeY;
    }

    // Движение игроков и мяча
    tick++;
    const active = npcState.filter((n) => n.roomId === 'sports_hall' && (n.team === 'blue' || n.team === 'orange'));
    const cycle = 240;
    const poss = Math.floor(tick / cycle);
    const phase = (tick % cycle) / cycle;
    const blueAtt = poss % 2 === 0;
    const dir = blueAtt ? 1 : -1;
    const attTeam = active.filter((p) => (blueAtt ? p.team === 'blue' : p.team === 'orange'));
    const carrier = attTeam[poss % Math.max(1, attTeam.length)] || active[0];

    for (const p of active) {
      let tx = p.homeX;
      let ty = p.homeY;
      if (mode === 'volleyball') {
        const minX = p.team === 'blue' ? 90 : 410;
        const maxX = p.team === 'blue' ? 360 : 660;
        tx = Math.max(minX, Math.min(maxX, p.homeX + Math.sin(tick * 0.04 + p.homeY * 0.02) * 26));
        ty = Math.max(120, Math.min(560, p.homeY + Math.cos(tick * 0.05 + p.homeX * 0.02) * 28));
      } else if (mode === 'fitness') {
        const a = tick * 0.025 + (p.homeX + p.homeY) * 0.01;
        tx = 380 + Math.cos(a) * 140;
        ty = 340 + Math.sin(a) * 110;
      } else {
        const isAtt = (blueAtt && p.team === 'blue') || (!blueAtt && p.team === 'orange');
        tx = Math.max(90, Math.min(660, p.homeX + (isAtt ? dir * 70 : dir * 45) + Math.sin(tick * 0.045 + p.homeY * 0.03) * 24));
        ty = Math.max(120, Math.min(560, p.homeY + Math.cos(tick * 0.055 + p.homeX * 0.02) * 24));
        if (p === carrier) {
          tx = blueAtt ? 540 + Math.sin(tick * 0.06) * 18 : 190 + Math.sin(tick * 0.06) * 18;
          ty = 340 + Math.cos(tick * 0.05) * 45;
        }
      }
      const dx = tx - p.x;
      const dy = ty - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1.5) {
        p.x += (dx / dist) * 2.0;
        p.y += (dy / dist) * 2.0;
        p._walking = true;
        p._phase = (p._phase || 0) + 0.24;
      }
      p._working = p === carrier;
    }

    if (room && room._ball && carrier) {
      if (mode === 'volleyball') {
        const targetX = blueAtt ? 540 : 210;
        const targetY = 340 + Math.sin(tick * 0.04) * 65;
        room._ball.x = carrier.x + (targetX - carrier.x) * phase;
        room._ball.y = carrier.y + (targetY - carrier.y) * phase;
        room._ball.z = Math.sin(phase * Math.PI) * 54;
        if (tick % cycle === cycle - 1) {
          if (blueAtt) room._score.blue += 1;
          else room._score.orange += 1;
        }
      } else if (mode === 'fitness') {
        room._ball.x = 380 + Math.cos(tick * 0.03) * 80;
        room._ball.y = 340 + Math.sin(tick * 0.03) * 55;
        room._ball.z = Math.abs(Math.sin(tick * 0.12)) * 16;
      } else {
        const goalX = blueAtt ? 650 : 95;
        const goalY = 340;
        if (phase < 0.78) {
          room._ball.x = carrier.x + dir * 10;
          room._ball.y = carrier.y - 4;
          room._ball.z = mode === 'futsal' ? 2 : Math.abs(Math.sin(tick * 0.28)) * 12;
        } else {
          const st = (phase - 0.78) / 0.22;
          room._ball.x = carrier.x + (goalX - carrier.x) * st;
          room._ball.y = carrier.y + (goalY - carrier.y) * st;
          room._ball.z = mode === 'futsal' ? Math.sin(st * Math.PI) * 14 : Math.sin(st * Math.PI) * 52;
          if (tick % cycle === cycle - 1) {
            if (blueAtt) room._score.blue += mode === 'futsal' ? 1 : 2;
            else room._score.orange += mode === 'futsal' ? 1 : 2;
          }
        }
      }
    }

    if (!hub) {
      hub = document.createElement('div');
      hub.id = 'finalSportsHub';
      hub.style.cssText = 'position:fixed;top:46px;right:14px;z-index:1500;background:rgba(15,23,42,0.96);border:1px solid #38bdf8;border-radius:10px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;max-width:320px;font-family:sans-serif;color:#f8fafc;box-shadow:0 10px 24px rgba(0,0,0,0.5);pointer-events:auto;';
      document.body.appendChild(hub);

      const list = [
        ['basketball', 'Баскетбол 5×5'],
        ['volleyball', 'Волейбол 6×6'],
        ['futsal', 'Мини-футбол 5×5'],
        ['fitness', 'Функционал / ОФП']
      ];
      hub.innerHTML = `
        <div id="fshTitle" style="font-size:11.5px;font-weight:700;color:#38bdf8;">Баскетбол 5×5</div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;">
          ${list.map(([id, lbl]) => `<button type="button" data-fsh-mode="${id}" style="padding:4px 7px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:10.5px;cursor:pointer;">${lbl}</button>`).join('')}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" id="fshTrain" style="flex:1 1 120px;background:#16a34a;color:#fff;border:none;border-radius:6px;padding:6px 8px;font-size:11px;font-weight:700;cursor:pointer;">🏋️ Записаться на тренировку</button>
          <button type="button" id="fshBook" style="flex:1 1 120px;background:#d97706;color:#fff;border:none;border-radius:6px;padding:6px 8px;font-size:11px;font-weight:700;cursor:pointer;">🏟 Забронировать зал</button>
        </div>
      `;

      hub.addEventListener('click', (e) => {
        const mBtn = e.target.closest('[data-fsh-mode]');
        if (mBtn) {
          e.preventDefault();
          e.stopPropagation();
          applySportMode(mBtn.dataset.fshMode);
          return;
        }
        if (e.target.closest('#fshTrain')) {
          e.preventDefault();
          e.stopPropagation();
          showTrainingWindow();
          return;
        }
        if (e.target.closest('#fshBook')) {
          e.preventDefault();
          e.stopPropagation();
          showBookingWindow();
        }
      });
    }

    hub.style.display = 'flex';
    const titleEl = hub.querySelector('#fshTitle');
    if (titleEl) titleEl.textContent = SPORTS_MODES[mode].label;
    hub.querySelectorAll('[data-fsh-mode]').forEach((b) => {
      const act = b.dataset.fshMode === mode;
      b.style.background = act ? '#0284c7' : '#1e293b';
      b.style.borderColor = act ? '#38bdf8' : '#334155';
      b.style.fontWeight = act ? '700' : '500';
    });
  }

  function frameStep() {
    ensurePlayersAndHub(false);
    requestAnimationFrame(frameStep);
  }
  requestAnimationFrame(frameStep);
})();
// === FINAL SPORTS HALL RUNTIME END ===

// === SPORT SPECIFIC BALL & PLAYER BEHAVIOR START ===
(function attachSportSpecificBehavior() {
  let bTick = 0;

  function stepSportsBehavior() {
    if (typeof currentRoomId === 'undefined' || currentRoomId !== 'sports_hall') return;
    const room = ROOMS && ROOMS.sports_hall;
    if (!room) return;

    const mode = (typeof currentSportMode !== 'undefined' && currentSportMode) ? currentSportMode : 'basketball';
    room.sportMode = mode;
    if (!room._score) room._score = { blue: 12, orange: 10 };
    if (!room._ball) room._ball = { x: 380, y: 340, z: 0, color: '#f97316', visible: true };

    bTick++;
    const players = npcState.filter((n) => n.roomId === 'sports_hall' && (n.team === 'blue' || n.team === 'orange'));
    if (!players.length) return;

    const cycle = 220;
    const poss = Math.floor(bTick / cycle);
    const t = (bTick % cycle) / cycle;
    const blueTurn = poss % 2 === 0;
    const dir = blueTurn ? 1 : -1;
    const activeSide = players.filter((p) => (blueTurn ? p.team === 'blue' : p.team === 'orange'));
    const carrier = activeSide[poss % Math.max(1, activeSide.length)] || players[0];

    if (mode === 'basketball') {
      room._ball.visible = true;
      room._ball.color = '#f97316';
      for (const p of players) {
        const isAtt = (blueTurn && p.team === 'blue') || (!blueTurn && p.team === 'orange');
        let tx = p.homeX + (isAtt ? dir * 65 : dir * 40) + Math.sin(bTick * 0.05 + p.homeY * 0.03) * 24;
        let ty = p.homeY + Math.cos(bTick * 0.055 + p.homeX * 0.02) * 26;
        if (p === carrier) {
          tx = blueTurn ? 520 + Math.sin(bTick * 0.07) * 20 : 210 + Math.sin(bTick * 0.07) * 20;
          ty = 340 + Math.cos(bTick * 0.06) * 48;
        }
        tx = Math.max(110, Math.min(620, tx));
        ty = Math.max(135, Math.min(545, ty));
        const dx = tx - p.x;
        const dy = ty - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.2) {
          p.x += (dx / dist) * 2.2;
          p.y += (dy / dist) * 2.2;
          p._walking = true;
          p._phase = (p._phase || 0) + 0.25;
        }
        p._working = p === carrier;
      }

      const hoopX = blueTurn ? 625 : 105;
      const hoopY = 340;
      if (t < 0.75) {
        // Дриблинг с частым отскоком от паркета
        room._ball.x = carrier.x + dir * 11;
        room._ball.y = carrier.y - 3;
        room._ball.z = Math.abs(Math.sin(bTick * 0.34)) * 15;
      } else {
        // Высокий бросок по дуге в баскетбольное кольцо
        const st = (t - 0.75) / 0.25;
        room._ball.x = carrier.x + (hoopX - carrier.x) * st;
        room._ball.y = carrier.y + (hoopY - carrier.y) * st;
        room._ball.z = 12 + Math.sin(st * Math.PI) * 68;
        if (bTick % cycle === cycle - 1) {
          if (blueTurn) room._score.blue += 2;
          else room._score.orange += 2;
        }
      }
    } else if (mode === 'volleyball') {
      room._ball.visible = true;
      room._ball.color = '#fef08a';
      const netX = 365;
      for (const p of players) {
        const minX = p.team === 'blue' ? 115 : netX + 26;
        const maxX = p.team === 'blue' ? netX - 26 : 625;
        const tx = Math.max(minX, Math.min(maxX, p.homeX + Math.sin(bTick * 0.045 + p.homeY * 0.025) * 28));
        const ty = Math.max(135, Math.min(545, p.homeY + Math.cos(bTick * 0.05 + p.homeX * 0.02) * 30));
        const dx = tx - p.x;
        const dy = ty - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.2) {
          p.x += (dx / dist) * 1.9;
          p.y += (dy / dist) * 1.9;
          p._walking = true;
          p._phase = (p._phase || 0) + 0.22;
        }
        p._working = p === carrier;
      }

      // Переброс волейбольного мяча через сетку на сторону соперника
      const targetX = blueTurn ? 525 : 205;
      const targetY = 340 + Math.sin(bTick * 0.045) * 65;
      room._ball.x = carrier.x + (targetX - carrier.x) * t;
      room._ball.y = carrier.y + (targetY - carrier.y) * t;
      room._ball.z = 16 + Math.sin(t * Math.PI) * 72;
      if (bTick % cycle === cycle - 1) {
        if (blueTurn) room._score.blue += 1;
        else room._score.orange += 1;
      }
    } else if (mode === 'futsal') {
      room._ball.visible = true;
      room._ball.color = '#f8fafc';
      for (const p of players) {
        const isAtt = (blueTurn && p.team === 'blue') || (!blueTurn && p.team === 'orange');
        let tx = p.homeX + (isAtt ? dir * 75 : dir * 45) + Math.sin(bTick * 0.055 + p.homeY * 0.03) * 26;
        let ty = p.homeY + Math.cos(bTick * 0.06 + p.homeX * 0.02) * 24;
        if (p === carrier) {
          tx = blueTurn ? 560 + Math.cos(bTick * 0.07) * 22 : 165 + Math.cos(bTick * 0.07) * 22;
          ty = 340 + Math.sin(bTick * 0.06) * 42;
        }
        tx = Math.max(115, Math.min(615, tx));
        ty = Math.max(140, Math.min(540, ty));
        const dx = tx - p.x;
        const dy = ty - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.2) {
          p.x += (dx / dist) * 2.35;
          p.y += (dy / dist) * 2.35;
          p._walking = true;
          p._phase = (p._phase || 0) + 0.28;
        }
        p._working = p === carrier;
      }

      // Низовой пас/ведение по полу и удар по воротам мини-футбола
      const gateX = blueTurn ? 635 : 95;
      const gateY = 340;
      if (t < 0.72) {
        room._ball.x = carrier.x + dir * 12;
        room._ball.y = carrier.y + 4;
        room._ball.z = Math.abs(Math.sin(bTick * 0.22)) * 4;
      } else {
        const st = (t - 0.72) / 0.28;
        room._ball.x = carrier.x + (gateX - carrier.x) * st;
        room._ball.y = carrier.y + (gateY - carrier.y) * st;
        room._ball.z = Math.abs(Math.sin(st * Math.PI)) * 10;
        if (bTick % cycle === cycle - 1) {
          if (blueTurn) room._score.blue += 1;
          else room._score.orange += 1;
        }
      }
    } else {
      // Функционал / ОФП: работа по круговым станциям, мяч убран
      room._ball.visible = false;
      const stations = [
        [210, 210], [365, 185], [520, 210],
        [545, 340], [520, 470], [365, 495],
        [210, 470], [185, 340]
      ];
      players.forEach((p, idx) => {
        const stIdx = (idx + Math.floor(bTick / 160)) % stations.length;
        const tx = stations[stIdx][0] + Math.sin(bTick * 0.04 + idx) * 14;
        const ty = stations[stIdx][1] + Math.cos(bTick * 0.04 + idx) * 14;
        const dx = tx - p.x;
        const dy = ty - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.2) {
          p.x += (dx / dist) * 1.65;
          p.y += (dy / dist) * 1.65;
          p._walking = true;
          p._phase = (p._phase || 0) + 0.2;
        } else {
          p._walking = false;
        }
        p._working = dist <= 1.2;
      });
    }
  }

  function tickLoop() {
    stepSportsBehavior();
    requestAnimationFrame(tickLoop);
  }
  requestAnimationFrame(tickLoop);
})();
// === SPORT SPECIFIC BALL & PLAYER BEHAVIOR END ===

// === FLOOR 1 CORRIDOR & ROOM RESIZE/MOVE EDITOR START ===
(function attachFloor1MapAndRoomResizer() {
  let selectedRoomKey = null;
  let roomDragMode = null; // 'move' | 'resize'
  let roomDragStart = { x: 0, y: 0, ox: 0, oy: 0, ow: 0, oh: 0 };

  function getEditableRoomsOnFloor1() {
    const out = [];
    for (const [k, r] of Object.entries(ROOMS || {})) {
      if (r.floorId === 'floor_1') {
        if (typeof r._edX !== 'number') r._edX = 140 + out.length * 140;
        if (typeof r._edY !== 'number') r._edY = 160;
        if (typeof r._edW !== 'number') r._edW = 220;
        if (typeof r._edH !== 'number') r._edH = 150;
        out.push({ key: k, room: r });
      }
    }
    return out;
  }

  function ensureRoomEditorUI() {
    if (!editMode || currentRoomId !== 'floor1_corridor') {
      const panel = document.getElementById('floor1RoomResizePanel');
      if (panel) panel.style.display = 'none';
      return;
    }

    const items = getEditableRoomsOnFloor1();
    if (!selectedRoomKey && items.length) selectedRoomKey = items[0].key;
    const curItem = items.find((it) => it.key === selectedRoomKey) || items[0];

    let panel = document.getElementById('floor1RoomResizePanel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'floor1RoomResizePanel';
      panel.style.cssText = 'position:fixed;bottom:48px;left:50%;transform:translateX(-50%);z-index:1300;background:rgba(15,23,42,0.96);border:1px solid #38bdf8;border-radius:10px;padding:8px 12px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;max-width:96vw;font-family:sans-serif;font-size:11.5px;color:#f8fafc;box-shadow:0 8px 24px rgba(0,0,0,0.45);';
      document.body.appendChild(panel);
    }

    panel.style.display = 'flex';
    const r = curItem ? curItem.room : null;

    panel.innerHTML = `
      <span style="font-weight:700;color:#38bdf8;">Кабинеты 1 этажа:</span>
      ${items.map((it) => {
        const act = it.key === selectedRoomKey;
        return `<button type="button" data-rkey="${it.key}" style="padding:4px 8px;border-radius:6px;border:1px solid ${act ? '#facc15' : '#475569'};background:${act ? '#0284c7' : '#1e293b'};color:#fff;font-size:11px;cursor:pointer;">${it.room.name}</button>`;
      }).join('')}
      ${r ? `
        <span style="color:#cbd5e1;font-size:11px;">x:${Math.round(r._edX)} y:${Math.round(r._edY)} w:${Math.round(r._edW)} h:${Math.round(r._edH)}</span>
        <button type="button" data-rmove="dx:-20" style="padding:3px 7px;border-radius:5px;border:1px solid #475569;background:#334155;color:#fff;cursor:pointer;">←</button>
        <button type="button" data-rmove="dx:20" style="padding:3px 7px;border-radius:5px;border:1px solid #475569;background:#334155;color:#fff;cursor:pointer;">→</button>
        <button type="button" data-rmove="dy:-20" style="padding:3px 7px;border-radius:5px;border:1px solid #475569;background:#334155;color:#fff;cursor:pointer;">↑</button>
        <button type="button" data-rmove="dy:20" style="padding:3px 7px;border-radius:5px;border:1px solid #475569;background:#334155;color:#fff;cursor:pointer;">↓</button>
        <button type="button" data-rsize="dw:-24" style="padding:3px 7px;border-radius:5px;border:1px solid #475569;background:#0f766e;color:#fff;cursor:pointer;">Шир -</button>
        <button type="button" data-rsize="dw:24" style="padding:3px 7px;border-radius:5px;border:1px solid #475569;background:#0f766e;color:#fff;cursor:pointer;">Шир +</button>
        <button type="button" data-rsize="dh:-20" style="padding:3px 7px;border-radius:5px;border:1px solid #475569;background:#0369a1;color:#fff;cursor:pointer;">Выс -</button>
        <button type="button" data-rsize="dh:20" style="padding:3px 7px;border-radius:5px;border:1px solid #475569;background:#0369a1;color:#fff;cursor:pointer;">Выс +</button>
      ` : ''}
    `;

    panel.querySelectorAll('[data-rkey]').forEach((b) => {
      b.onclick = () => {
        selectedRoomKey = b.dataset.rkey;
        ensureRoomEditorUI();
      };
    });
    panel.querySelectorAll('[data-rmove]').forEach((b) => {
      b.onclick = () => {
        if (!r) return;
        const [axis, val] = b.dataset.rmove.split(':');
        if (axis === 'dx') r._edX += Number(val);
        if (axis === 'dy') r._edY += Number(val);
        ensureRoomEditorUI();
      };
    });
    panel.querySelectorAll('[data-rsize]').forEach((b) => {
      b.onclick = () => {
        if (!r) return;
        const [axis, val] = b.dataset.rsize.split(':');
        if (axis === 'dw') r._edW = Math.max(90, r._edW + Number(val));
        if (axis === 'dh') r._edH = Math.max(80, r._edH + Number(val));
        ensureRoomEditorUI();
      };
    });
  }

  // Начальная расстановка интерактивных блоков кабинетов на карте коридора 1 этажа
  if (ROOMS.floor1_suite) {
    ROOMS.floor1_suite._edX = 150;
    ROOMS.floor1_suite._edY = 390;
    ROOMS.floor1_suite._edW = 290;
    ROOMS.floor1_suite._edH = 190;
  }
  if (ROOMS.xray_lab) {
    ROOMS.xray_lab._edX = 520;
    ROOMS.xray_lab._edY = 390;
    ROOMS.xray_lab._edW = 250;
    ROOMS.xray_lab._edH = 190;
  }

  canvas.addEventListener('click', (e) => {
    if (editMode || currentRoomId !== 'floor1_corridor') return;
    const { x, y } = getCanvasPos(e);
    const items = getEditableRoomsOnFloor1().filter((it) => it.key !== 'floor1_corridor');
    for (const it of items) {
      const r = it.room;
      if (x >= r._edX && x <= r._edX + r._edW && y >= r._edY && y <= r._edY + r._edH) {
        setRoom(it.key);
        return;
      }
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    if (!editMode || currentRoomId !== 'floor1_corridor' || e.button !== 0) return;
    const { x, y } = getCanvasPos(e);
    const items = getEditableRoomsOnFloor1();
    for (const it of items) {
      const r = it.room;
      const inCorner = x >= r._edX + r._edW - 18 && x <= r._edX + r._edW + 6 && y >= r._edY + r._edH - 18 && y <= r._edY + r._edH + 6;
      if (inCorner) {
        selectedRoomKey = it.key;
        roomDragMode = 'resize';
        roomDragStart = { x, y, ox: r._edX, oy: r._edY, ow: r._edW, oh: r._edH };
        ensureRoomEditorUI();
        return;
      }
      if (x >= r._edX && x <= r._edX + r._edW && y >= r._edY && y <= r._edY + r._edH) {
        selectedRoomKey = it.key;
        roomDragMode = 'move';
        roomDragStart = { x, y, ox: r._edX, oy: r._edY, ow: r._edW, oh: r._edH };
        ensureRoomEditorUI();
        return;
      }
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    if (!roomDragMode || !selectedRoomKey) return;
    const { x, y } = getCanvasPos(e);
    const r = ROOMS[selectedRoomKey];
    if (!r) return;
    if (roomDragMode === 'move') {
      r._edX = Math.round((roomDragStart.ox + (x - roomDragStart.x)) / SNAP) * SNAP;
      r._edY = Math.round((roomDragStart.oy + (y - roomDragStart.y)) / SNAP) * SNAP;
    } else if (roomDragMode === 'resize') {
      r._edW = Math.max(90, Math.round((roomDragStart.ow + (x - roomDragStart.x)) / SNAP) * SNAP);
      r._edH = Math.max(80, Math.round((roomDragStart.oh + (y - roomDragStart.y)) / SNAP) * SNAP);
    }
    ensureRoomEditorUI();
  });

  window.addEventListener('mouseup', () => {
    roomDragMode = null;
  });

  function stepFloor1UI() {
    ensureRoomEditorUI();
    requestAnimationFrame(stepFloor1UI);
  }
  requestAnimationFrame(stepFloor1UI);
})();
// === FLOOR 1 CORRIDOR & ROOM RESIZE/MOVE EDITOR END ===

// === FULL BUILDING & EQUIPMENT HUB EDITOR START ===
(function attachFullBuildingAndEquipmentHub() {
  const PRESET_KEY = 'labtwin_custom_eq_presets_v1';

  const BUILTIN_PRESETS = [
    {
      key: 'press_russia',
      keywords: 'пресс рф гидравлика сжатие испытание',
      title: 'Гидравлический пресс (РФ)',
      item: { id: 'press_russia', name: 'Пресс (РФ)', w: 96, h: 68, rot: 0, color: '#2563eb', interactive: true, gost: 'ГОСТ 21153.2-84', method: 'Определение предела прочности при одноосном сжатии.', gameType: 'uniaxial_compression', gameTitle: 'Одноосное сжатие' }
    },
    {
      key: 'radio_microscope',
      keywords: 'микроскоп радиомикроскоп шлиф текстура 1 этаж',
      title: 'Радиомикроскоп (2.0 м)',
      item: { id: 'radio_microscope', name: 'Радиомикроскоп (2.0 м)', w: 160, h: 160, rot: 0, color: '#38bdf8', interactive: true, gost: 'Микротекстурный анализ', method: 'Сканирование микротекстур породы.', gameType: 'texture_match', gameTitle: 'Соответствие микротекстур' }
    },
    {
      key: 'saw_station',
      keywords: 'пила распил керн образец пробоподготовка',
      title: 'Камнерезный станок',
      item: { id: 'saw_1', name: 'Камнерезный станок', w: 68, h: 52, rot: 0, color: '#16a34a', interactive: true, gost: 'Пробоподготовка керна', method: 'Резка керна и выпиливание образцов.', gameType: 'core_cutting', gameTitle: 'Распил керна' }
    },
    {
      key: 'coffee_corner',
      keywords: 'кофе кофемашина лобби кухня отдых',
      title: 'Кофемашина (хаб)',
      item: { id: 'suite_coffee_machine', name: 'Кофемашина', w: 48, h: 36, rot: 0, color: '#0284c7', interactive: false }
    },
    {
      key: 'kitchen_unit',
      keywords: 'кухня кухонька стол мойка кабинет',
      title: 'Кухонный модуль',
      item: { id: 'suite_kitchen_counter', name: 'Кухонька', w: 110, h: 52, rot: 0, color: '#f59e0b', interactive: false }
    }
  ];

  function loadCustomPresets() {
    try {
      const raw = localStorage.getItem(PRESET_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveCustomPresets(list) {
    try {
      localStorage.setItem(PRESET_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function getAllPresets() {
    return [...BUILTIN_PRESETS, ...loadCustomPresets()];
  }

  function insertPresetByKeyword(queryStr, targetRoomId = currentRoomId) {
    const q = (queryStr || '').trim().toLowerCase();
    const all = getAllPresets();
    const matched = q
      ? all.find((p) =>
          (p.title && p.title.toLowerCase().includes(q)) ||
          (p.keywords && p.keywords.toLowerCase().includes(q)) ||
          (p.key && p.key.toLowerCase().includes(q))
        )
      : all[0];

    if (!matched || !matched.item) return null;
    const room = ROOMS[targetRoomId];
    if (!room) return null;

    const base = matched.item;
    const newEq = {
      ...base,
      id: `${base.id}_${Date.now().toString().slice(-4)}`,
      roomId: targetRoomId,
      x: typeof base.x === 'number' ? base.x : 260,
      y: typeof base.y === 'number' ? base.y : 260,
      w: base.w || 64,
      h: base.h || 48,
      rot: base.rot || 0
    };
    EQUIPMENT.push(newEq);
    selectedEq = newEq;
    if (typeof syncRendererEditorState === 'function') syncRendererEditorState();
    if (typeof updateEdInfo === 'function') updateEdInfo();
    if (typeof saveEditorState === 'function') saveEditorState();
    return newEq;
  }

  function addNewFloorInteractive() {
    const name = prompt('Название нового этажа (например: 3 этаж или Склад):', `Этаж ${FLOORS.length + 1}`);
    if (!name || !name.trim()) return;
    const dept = prompt('Назначение этажа:', 'Дополнительный уровень комплекса') || 'Уровень здания';
    const floorId = `floor_${Date.now().toString().slice(-5)}`;
    const roomId = `room_${Date.now().toString().slice(-5)}`;

    ROOMS[roomId] = {
      id: roomId,
      floorId,
      name: `Зал (${name.trim()})`,
      subtitle: `${name.trim()} • ${dept}`,
      width: 980,
      height: 680,
      isoCorner: 'bottom_right',
      zones: [],
      walls: [
        { x1: 28, y1: 36, x2: 960, y2: 36, thickness: 7 },
        { x1: 28, y1: 36, x2: 28, y2: 656, thickness: 7 }
      ],
      exits: [
        { targetRoomId: 'floor1_corridor', label: '1 этаж • Коридор', hint: 'Перейти в коридор 1 этажа' },
        { targetRoomId: 'press_hall', label: 'Подвал • Прессовый зал', hint: 'Вернуться в прессовый зал' }
      ]
    };

    FLOORS.push({
      id: floorId,
      name: name.trim(),
      department: dept.trim(),
      unlocked: true,
      defaultRoom: roomId
    });

    if (typeof saveEditorState === 'function') saveEditorState();
    setRoom(roomId);
  }

  function addNewRoomInteractive() {
    const name = prompt('Название нового помещения:', 'Новый кабинет');
    if (!name || !name.trim()) return;
    const roomId = `room_${Date.now().toString().slice(-5)}`;
    const floorId = currentFloorId || 'floor_1';

    ROOMS[roomId] = {
      id: roomId,
      floorId,
      name: name.trim(),
      subtitle: `${name.trim()} • Пользовательское помещение`,
      width: 980,
      height: 680,
      isoCorner: 'bottom_right',
      zones: [],
      walls: [
        { x1: 28, y1: 36, x2: 960, y2: 36, thickness: 7 },
        { x1: 28, y1: 36, x2: 28, y2: 656, thickness: 7 }
      ],
      exits: [
        { targetRoomId: currentRoomId, label: `Назад в ${ROOMS[currentRoomId]?.name || 'предыдущий зал'}`, hint: 'Вернуться в предыдущее помещение' },
        { targetRoomId: 'floor1_corridor', label: '1 этаж • Коридор', hint: 'Перейти в коридор 1 этажа' }
      ]
    };

    if (ROOMS[currentRoomId] && Array.isArray(ROOMS[currentRoomId].exits)) {
      ROOMS[currentRoomId].exits.push({
        targetRoomId: roomId,
        label: name.trim(),
        hint: 'Перейти в новое помещение'
      });
    }

    if (typeof saveEditorState === 'function') saveEditorState();
    setRoom(roomId);
  }

  function openEquipmentHubModal() {
    const all = getAllPresets();
    const cardsHtml = all
      .map(
        (p, idx) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;background:#0f172a;border:1px solid #334155;border-radius:8px;padding:8px 10px;">
          <div>
            <div style="font-weight:700;font-size:12.5px;color:#f8fafc;">${p.title}</div>
            <div style="font-size:11px;color:#94a3b8;">Ключи: ${p.keywords || p.key}</div>
          </div>
          <button type="button" data-insert-preset="${idx}" style="background:#0284c7;color:#fff;border:none;border-radius:6px;padding:6px 10px;font-size:11.5px;font-weight:700;cursor:pointer;">Вставить</button>
        </div>`
      )
      .join('');

    openModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">Хаб оборудования и быстрых сборок</div>
          <div class="modal-tag">Вставка по ключевым словам и сохранение своих пресетов в текущий зал</div>
        </div>
        <button id="mClose">✕</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;gap:6px;">
          <input id="hubKwInput" type="text" placeholder="Ключевое слово: пресс, микроскоп, пила, кофе, кухня..." style="flex:1;background:#0f172a;color:#f8fafc;border:1px solid #38bdf8;border-radius:6px;padding:7px 9px;font-size:12px;" />
          <button type="button" class="primary" id="hubKwRun">По ключу</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <input id="hubSaveTitle" type="text" placeholder="Имя своего пресета (напр. Узел шлифовки)" style="flex:1 1 180px;background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:6px 8px;font-size:12px;" />
          <input id="hubSaveTags" type="text" placeholder="Ключи через пробел" style="flex:1 1 140px;background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:6px 8px;font-size:12px;" />
          <button type="button" id="hubSaveSelected" style="background:#16a34a;color:#fff;border:none;border-radius:6px;padding:6px 10px;font-size:12px;font-weight:700;cursor:pointer;">+ Сохранить выбранный</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;max-height:240px;overflow-y:auto;">${cardsHtml}</div>
      </div>
    `);

    modalContent.querySelector('#mClose').onclick = closeModal;
    modalContent.querySelector('#hubKwRun').onclick = () => {
      const val = modalContent.querySelector('#hubKwInput').value;
      const inserted = insertPresetByKeyword(val, currentRoomId);
      if (inserted) {
        closeModal();
      } else {
        alert('По этому ключевому слову пресет не найден — попробуй: пресс, микроскоп, пила, кофе, кухня.');
      }
    };
    modalContent.querySelector('#hubSaveSelected').onclick = () => {
      if (!selectedEq) {
        alert('Сначала выбери прибор/объект на сцене в режиме редактора.');
        return;
      }
      const title = (modalContent.querySelector('#hubSaveTitle').value || selectedEq.name || 'Свой пресет').trim();
      const keys = (modalContent.querySelector('#hubSaveTags').value || title.toLowerCase()).trim();
      const customList = loadCustomPresets();
      customList.push({
        key: `custom_${Date.now()}`,
        title,
        keywords: keys,
        item: {
          id: selectedEq.id,
          name: selectedEq.name,
          w: selectedEq.w,
          h: selectedEq.h,
          rot: selectedEq.rot || 0,
          color: selectedEq.color || '#38bdf8',
          interactive: Boolean(selectedEq.interactive),
          gost: selectedEq.gost,
          method: selectedEq.method,
          gameType: selectedEq.gameType,
          gameTitle: selectedEq.gameTitle
        }
      });
      saveCustomPresets(customList);
      openEquipmentHubModal();
    };
    modalContent.querySelectorAll('[data-insert-preset]').forEach((btn) => {
      btn.onclick = () => {
        const p = all[Number(btn.dataset.insertPreset)];
        if (p) {
          insertPresetByKeyword(p.key, currentRoomId);
          closeModal();
        }
      };
    });
  }

  function syncBuilderToolbar() {
    if (!editMode) {
      const bar = document.getElementById('fullBuilderBar');
      if (bar) bar.style.display = 'none';
      return;
    }

    let bar = document.getElementById('fullBuilderBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'fullBuilderBar';
      bar.style.cssText = 'position:fixed;top:46px;left:50%;transform:translateX(-50%);z-index:1250;background:rgba(15,23,42,0.95);border:1px solid rgba(56,189,248,0.65);border-radius:9px;padding:5px 8px;display:flex;gap:5px;flex-wrap:wrap;align-items:center;max-width:96vw;font-family:sans-serif;font-size:11px;color:#f8fafc;box-shadow:0 8px 20px rgba(0,0,0,0.4);';
      document.body.appendChild(bar);

      bar.innerHTML = `
        <button type="button" id="fbAddFloor" style="background:#0369a1;color:#fff;border:none;border-radius:6px;padding:4px 8px;font-weight:700;cursor:pointer;">+ Этаж</button>
        <button type="button" id="fbAddRoom" style="background:#0f766e;color:#fff;border:none;border-radius:6px;padding:4px 8px;font-weight:700;cursor:pointer;">+ Помещение</button>
        <button type="button" id="fbOpenHub" style="background:#7e22ce;color:#fff;border:none;border-radius:6px;padding:4px 8px;font-weight:700;cursor:pointer;">🧰 Хаб оборудования</button>
        <input id="fbQuickKw" type="text" placeholder="Ключ (пресс, кофе...)" style="width:130px;background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:3px 7px;font-size:11px;" />
        <button type="button" id="fbQuickInsert" style="background:#16a34a;color:#fff;border:none;border-radius:6px;padding:4px 8px;font-weight:700;cursor:pointer;">⚡ Вставить</button>
      `;

      bar.querySelector('#fbAddFloor').onclick = addNewFloorInteractive;
      bar.querySelector('#fbAddRoom').onclick = addNewRoomInteractive;
      bar.querySelector('#fbOpenHub').onclick = openEquipmentHubModal;
      bar.querySelector('#fbQuickInsert').onclick = () => {
        const kw = bar.querySelector('#fbQuickKw').value;
        const res = insertPresetByKeyword(kw, currentRoomId);
        if (!res) openEquipmentHubModal();
      };
      bar.querySelector('#fbQuickKw').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const res = insertPresetByKeyword(e.target.value, currentRoomId);
          if (!res) openEquipmentHubModal();
        }
      });
    }

    bar.style.display = 'flex';
  }

  function builderTick() {
    syncBuilderToolbar();
    requestAnimationFrame(builderTick);
  }
  requestAnimationFrame(builderTick);
})();
// === FULL BUILDING & EQUIPMENT HUB EDITOR END ===

// === CUSTOM STAFF CHARACTER CREATOR START ===
(function attachCustomStaffCharacterCreator() {
  const PROFILE_KEY = 'labtwin_custom_player_profile_v1';
  const CUSTOM_NPC_ID = 'emp_player_custom';

  const ARCHETYPES = [
    {
      id: 'geotech_pro',
      label: 'Геотехник (синий)',
      role: 'Инженер-испытатель лаборатории геотехники',
      status: 'Проводит механические испытания образцов',
      shirt: '#0284c7',
      pants: '#1e293b',
      hair: '#1e293b',
      skin: '#f1c29b',
      isLabCoat: false
    },
    {
      id: 'lab_coat',
      label: 'Лаборант (халат)',
      role: 'Специалист анализа и микроскопии',
      status: 'Работает с образцами и приборами',
      shirt: '#f8fafc',
      pants: '#e2e8f0',
      hair: '#78350f',
      skin: '#f5cba7',
      isLabCoat: true
    },
    {
      id: 'field_prep',
      label: 'Пробоподготовка',
      role: 'Специалист пробоподготовки и керна',
      status: 'Подготавливает керн и образцы',
      shirt: '#16a34a',
      pants: '#0f172a',
      hair: '#292524',
      skin: '#e6b891',
      isLabCoat: false
    },
    {
      id: 'sport_mode',
      label: 'Спортивный стиль',
      role: 'Участник тренировок и матчей',
      status: 'Готов к тренировке в зале',
      shirt: '#ea580c',
      pants: '#1e3a8a',
      hair: '#0f172a',
      skin: '#f1c29b',
      isLabCoat: false
    }
  ];

  function loadCustomProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (_) {}
    return {
      name: 'Мой сотрудник',
      role: ARCHETYPES[0].role,
      status: ARCHETYPES[0].status,
      shirt: ARCHETYPES[0].shirt,
      pants: ARCHETYPES[0].pants,
      hair: ARCHETYPES[0].hair,
      skin: ARCHETYPES[0].skin,
      isLabCoat: ARCHETYPES[0].isLabCoat,
      roomId: currentRoomId || 'press_hall'
    };
  }

  function saveCustomProfile(prof) {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(prof));
    } catch (_) {}
  }

  function applyProfileToNpcState(prof) {
    if (typeof npcState === 'undefined' || !Array.isArray(npcState)) return;
    const targetRoom = (prof.roomId && ROOMS[prof.roomId]) ? prof.roomId : (currentRoomId || 'press_hall');
    let npc = npcState.find((n) => n.id === CUSTOM_NPC_ID);
    if (!npc) {
      npc = {
        id: CUSTOM_NPC_ID,
        name: prof.name || 'Мой сотрудник',
        role: prof.role || 'Сотрудник',
        status: prof.status || 'На смене',
        color: prof.shirt || '#0284c7',
        isLabCoat: Boolean(prof.isLabCoat),
        avatar: {
          hair: prof.hair || '#1e293b',
          shirt: prof.shirt || '#0284c7',
          skin: prof.skin || '#f1c29b',
          pants: prof.pants || '#0f172a',
          skinId: 'custom_player'
        },
        roomId: targetRoom,
        x: 340,
        y: 360,
        waypoints: [{ roomId: targetRoom, x: 340, y: 360 }],
        wpIndex: 0,
        waitTimer: 40
      };
      npcState.push(npc);
    } else {
      npc.name = prof.name || npc.name;
      npc.role = prof.role || npc.role;
      npc.status = prof.status || npc.status;
      npc.color = prof.shirt || npc.color;
      npc.isLabCoat = Boolean(prof.isLabCoat);
      npc.roomId = targetRoom;
      npc.avatar = {
        ...(npc.avatar || {}),
        hair: prof.hair || '#1e293b',
        shirt: prof.shirt || '#0284c7',
        skin: prof.skin || '#f1c29b',
        pants: prof.pants || '#0f172a',
        skinId: 'custom_player'
      };
      if (!Array.isArray(npc.waypoints) || !npc.waypoints.length) {
        npc.waypoints = [{ roomId: targetRoom, x: npc.x || 340, y: npc.y || 360 }];
      } else {
        npc.waypoints[0] = { roomId: targetRoom, x: npc.x || 340, y: npc.y || 360 };
      }
    }
    if (typeof selectedStaff !== 'undefined') selectedStaff = npc;
    if (typeof saveEditorState === 'function') saveEditorState();
  }

  function buildAvatarPreviewSvg(prof) {
    const shirt = prof.shirt || '#0284c7';
    const pants = prof.pants || '#0f172a';
    const hair = prof.hair || '#1e293b';
    const skin = prof.skin || '#f1c29b';
    return `
      <svg width="78" height="92" viewBox="0 0 78 92" xmlns="http://www.w3.org/2000/svg" style="background:#0f172a;border:1px solid #334155;border-radius:10px;padding:4px;">
        <ellipse cx="39" cy="84" rx="18" ry="5" fill="rgba(0,0,0,0.45)" />
        <line x1="33" y1="60" x2="31" y2="82" stroke="${pants}" stroke-width="6" stroke-linecap="round" />
        <line x1="45" y1="60" x2="47" y2="82" stroke="${pants}" stroke-width="6" stroke-linecap="round" />
        <rect x="25" y="36" width="28" height="26" rx="8" fill="${shirt}" stroke="#ffffff" stroke-width="1.6" />
        <line x1="25" y1="43" x2="15" y2="56" stroke="${shirt}" stroke-width="5.5" stroke-linecap="round" />
        <line x1="53" y1="43" x2="63" y2="56" stroke="${shirt}" stroke-width="5.5" stroke-linecap="round" />
        <circle cx="15" cy="57" r="3.6" fill="${skin}" />
        <circle cx="63" cy="57" r="3.6" fill="${skin}" />
        <circle cx="39" cy="24" r="10.5" fill="${skin}" />
        <path d="M28 23 A11 11 0 0 1 50 23 Z" fill="${hair}" />
        <circle cx="35.5" cy="24" r="1.4" fill="#0f172a" />
        <circle cx="42.5" cy="24" r="1.4" fill="#0f172a" />
      </svg>
    `;
  }

  function openMyCharacterCreatorModal() {
    const draft = { ...loadCustomProfile() };
    const roomOptions = Object.values(ROOMS || {})
      .map((r) => `<option value="${r.id}" ${draft.roomId === r.id ? 'selected' : ''}>${r.name}</option>`)
      .join('');

    const renderCreator = () => {
      const archBtns = ARCHETYPES.map(
        (a) => `<button type="button" data-arch="${a.id}" style="padding:5px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#f8fafc;font-size:11px;cursor:pointer;">${a.label}</button>`
      ).join('');

      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">Конструктор профиля сотрудника</div>
            <div class="modal-tag">Собери своего персонажа и задай его роль в здании</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;gap:12px;align-items:center;">
            <div id="charPreviewBox">${buildAvatarPreviewSvg(draft)}</div>
            <div style="flex:1;display:flex;flex-direction:column;gap:7px;">
              <label style="display:flex;flex-direction:column;gap:3px;font-size:12px;">
                <span>Имя сотрудника</span>
                <input id="cpName" type="text" value="${draft.name || ''}" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:6px 8px;" />
              </label>
              <label style="display:flex;flex-direction:column;gap:3px;font-size:12px;">
                <span>Должность / специализация</span>
                <input id="cpRole" type="text" value="${draft.role || ''}" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:6px 8px;" />
              </label>
            </div>
          </div>

          <div style="display:flex;gap:5px;flex-wrap:wrap;">${archBtns}</div>

          <label style="display:flex;flex-direction:column;gap:3px;font-size:12px;">
            <span>Текущая задача / статус</span>
            <input id="cpStatus" type="text" value="${draft.status || ''}" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:6px 8px;" />
          </label>

          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;font-size:11.5px;">
            <label style="display:flex;flex-direction:column;gap:3px;">
              <span>Форма / халат</span>
              <input id="cpShirt" type="color" value="${draft.shirt || '#0284c7'}" style="width:100%;height:28px;background:none;border:none;cursor:pointer;" />
            </label>
            <label style="display:flex;flex-direction:column;gap:3px;">
              <span>Брюки</span>
              <input id="cpPants" type="color" value="${draft.pants || '#0f172a'}" style="width:100%;height:28px;background:none;border:none;cursor:pointer;" />
            </label>
            <label style="display:flex;flex-direction:column;gap:3px;">
              <span>Волосы</span>
              <input id="cpHair" type="color" value="${draft.hair || '#1e293b'}" style="width:100%;height:28px;background:none;border:none;cursor:pointer;" />
            </label>
            <label style="display:flex;flex-direction:column;gap:3px;">
              <span>Кожа</span>
              <input id="cpSkin" type="color" value="${draft.skin || '#f1c29b'}" style="width:100%;height:28px;background:none;border:none;cursor:pointer;" />
            </label>
          </div>

          <label style="display:flex;flex-direction:column;gap:3px;font-size:12px;">
            <span>Где разместить сотрудника</span>
            <select id="cpRoom" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:6px 8px;">${roomOptions}</select>
          </label>
        </div>
        <div class="modal-actions">
          <button id="mCancel">Отмена</button>
          <button class="primary" id="mSaveChar">Сохранить профиль</button>
        </div>
      `);

      const syncDraftFromInputs = () => {
        draft.name = (modalContent.querySelector('#cpName').value || 'Мой сотрудник').trim();
        draft.role = (modalContent.querySelector('#cpRole').value || 'Сотрудник').trim();
        draft.status = (modalContent.querySelector('#cpStatus').value || 'На смене').trim();
        draft.shirt = modalContent.querySelector('#cpShirt').value;
        draft.pants = modalContent.querySelector('#cpPants').value;
        draft.hair = modalContent.querySelector('#cpHair').value;
        draft.skin = modalContent.querySelector('#cpSkin').value;
        draft.roomId = modalContent.querySelector('#cpRoom').value;
        const prev = modalContent.querySelector('#charPreviewBox');
        if (prev) prev.innerHTML = buildAvatarPreviewSvg(draft);
      };

      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#mCancel').onclick = closeModal;

      ['#cpName', '#cpRole', '#cpStatus', '#cpShirt', '#cpPants', '#cpHair', '#cpSkin', '#cpRoom'].forEach((sel) => {
        const el = modalContent.querySelector(sel);
        if (el) el.addEventListener('input', syncDraftFromInputs);
        if (el && sel === '#cpRoom') el.addEventListener('change', syncDraftFromInputs);
      });

      modalContent.querySelectorAll('[data-arch]').forEach((btn) => {
        btn.onclick = () => {
          const found = ARCHETYPES.find((a) => a.id === btn.dataset.arch);
          if (!found) return;
          draft.role = found.role;
          draft.status = found.status;
          draft.shirt = found.shirt;
          draft.pants = found.pants;
          draft.hair = found.hair;
          draft.skin = found.skin;
          draft.isLabCoat = found.isLabCoat;
          renderCreator();
        };
      });

      modalContent.querySelector('#mSaveChar').onclick = () => {
        syncDraftFromInputs();
        saveCustomProfile(draft);
        applyProfileToNpcState(draft);
        if (draft.roomId && ROOMS[draft.roomId] && currentRoomId !== draft.roomId) {
          setRoom(draft.roomId);
        } else {
          closeModal();
        }
      };
    };

    renderCreator();
  }

  function ensureTopPlayerProfileButton() {
    let btn = document.getElementById('btnCustomStaffProfile');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'btnCustomStaffProfile';
      btn.type = 'button';
      btn.textContent = '👤 Мой профиль';
      btn.style.cssText = 'position:fixed;top:10px;left:calc(50% + 78px);z-index:1200;background:#0f766e;color:#fff;border:1px solid #2dd4bf;border-radius:6px;padding:3px 8px;font-family:sans-serif;font-size:10.5px;font-weight:700;cursor:pointer;line-height:1.25;box-shadow:0 4px 14px rgba(0,0,0,0.3);';
      btn.onclick = openMyCharacterCreatorModal;
      document.body.appendChild(btn);
    }
  }

  const initialProfile = loadCustomProfile();
  applyProfileToNpcState(initialProfile);

  function charLoop() {
    ensureTopPlayerProfileButton();
    requestAnimationFrame(charLoop);
  }
  requestAnimationFrame(charLoop);
})();
// === CUSTOM STAFF CHARACTER CREATOR END ===
