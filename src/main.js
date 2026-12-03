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

  if (typeof window.renderStableExtensionsOverlay === 'function') window.renderStableExtensionsOverlay();
  if (typeof window.renderFloor1VolumetricDepth === 'function') window.renderFloor1VolumetricDepth();
  if (typeof window.renderFloor1SuitePlanView === 'function') window.renderFloor1SuitePlanView();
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

  // Клик по лестнице в узкой левой части переводит в прессовый зал
  canvas.addEventListener('click', (e) => {
    if (editMode || currentRoomId !== 'floor1_suite') return;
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
    if (currentRoomId !== 'floor1_corridor' && currentRoomId !== 'floor1_suite') return;
    const hit = findHitOnFloor1(e);
    if (!hit) return;

    e.stopImmediatePropagation();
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

    const x0 = 28, y0 = 36;
    const stX = x0 + 44, stY = y0 + 52, stW = 76, stH = 245;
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

// === CLEAN FLOOR1 & CHAYKHONA MODULE START ===
(function initCleanFloor1AndChaykhona() {
  if (window.__cleanFloor1AndChaykhonaInit) return;
  window.__cleanFloor1AndChaykhonaInit = true;

  const FONT = '"Inter","Segoe UI",system-ui,-apple-system,sans-serif';
  const MEETINGS_KEY = 'labtwin_map_meetings_v1';

  if (ROOMS && ROOMS.floor1_suite) {
    ROOMS.floor1_suite.name = 'Чайхона';
    ROOMS.floor1_suite.subtitle = '1 этаж • Кухонька (К), кофемашина, лестница в прессовый зал, Саня (3D-принтер, пайка) и Максим (офис, 2 монитора)';
  }

  function ensureChaykhonaStaff() {
    if (!Array.isArray(npcState)) return;
    const ensureNpc = (id, name, role, status, shirt, pants, x, y) => {
      let n = npcState.find((item) => item.id === id);
      if (!n) {
        n = {
          id,
          name,
          role,
          status,
          color: shirt,
          avatar: { hair: '#1e293b', shirt, skin: '#f1c29b', pants, skinId: 'classic' },
          roomId: 'floor1_suite',
          x,
          y,
          waypoints: [
            { roomId: 'floor1_suite', x, y },
            { roomId: 'floor1_suite', x: x - 16, y: y - 14 },
            { roomId: 'floor1_suite', x: x + 16, y: y - 14 }
          ],
          wpIndex: 0,
          waitTimer: 90
        };
        npcState.push(n);
      } else {
        n.roomId = 'floor1_suite';
        n.name = name;
        n.role = role;
        n.status = status;
      }
    };

    ensureNpc(
      'emp_sanya',
      'Саня',
      'Электрик (3D-принтер и паяльная станция)',
      'Работает в кабинете электрика: 3D-принтер и пайка',
      '#0284c7',
      '#0f172a',
      205,
      420
    );
    ensureNpc(
      'emp_maxim',
      'Максим',
      'Офис (стол, системный блок и 2 монитора)',
      'Работает за столом с двумя мониторами',
      '#1d4ed8',
      '#1e293b',
      410,
      420
    );
  }

  ensureChaykhonaStaff();

  // Единые координаты плана 1-го этажа (коридор, зона отдыха Д и *, лестница в прессовый зал, Чайхона, кабинеты)
  const F1_PLAN = {
    corridor: { x: 110, y: 245, w: 780, h: 105 },
    lounge: {
      sofaTop: { x: 165, y: 92, w: 84, h: 20 },
      sofaSide: { x: 165, y: 112, w: 20, h: 52 },
      flowers: { x: 258, y: 146, r: 10 }
    },
    zones: [
      { id: 'f1_stairs_press', num: 'Спуск', title: 'Лестница в прессовый зал', desc: 'Переход в прессовый зал (-1 этаж)', x: 110, y: 372, w: 78, h: 170, targetRoomId: 'press_hall', accent: 'orange', directPress: true },
      { id: 'f1_chaykhona', num: 'Чайхона', title: 'Чайхона', desc: 'Кухонька (К), кофемашина, лестница вниз, Саня (3D-принтер, пайка) и Максим (офис, 2 монитора)', x: 196, y: 372, w: 280, h: 170, targetRoomId: 'floor1_suite', accent: 'orange' },
      { id: 'f1_room_107', num: '1.07', title: 'Смежный зал', desc: 'Правое помещение нижнего блока по плану', x: 484, y: 372, w: 230, h: 170, targetRoomId: 'floor1_suite', accent: 'blue' },
      { id: 'f1_room_110', num: '1.10', title: 'Кабинет 1.10', desc: 'Помещение верхнего ряда вдоль коридора', x: 335, y: 90, w: 145, h: 138, targetRoomId: 'floor1_suite', accent: 'blue' },
      { id: 'f1_room_111', num: '1.11', title: 'Кабинет 1.11', desc: 'Помещение верхнего ряда вдоль коридора', x: 488, y: 90, w: 145, h: 138, targetRoomId: 'floor1_suite', accent: 'blue' },
      { id: 'f1_micro', num: 'М', title: 'Микроскоп (Юлия)', desc: 'Кабинет радиомикроскопии', x: 641, y: 90, w: 249, h: 138, targetRoomId: 'xray_lab', accent: 'blue' }
    ]
  };

  // Единые координаты внутри Чайхоны (floor1_suite)
  const CH_PLAN = {
    kitchen: { x: 120, y: 115, w: 165, h: 130, label: 'Кухонька (К)' },
    coffee: { x: 295, y: 125, w: 46, h: 32, label: 'Кофемашина' },
    stairs: { x: 350, y: 185, w: 120, h: 56, label: 'Лестница вниз → Прессовый зал', targetRoomId: 'press_hall' },
    electrician: { x: 120, y: 265, w: 185, h: 245, label: 'Кабинет электрика (Саня)' },
    printer: { x: 138, y: 342, w: 34, h: 28, label: '3D-принтер' },
    solder: { x: 182, y: 343, w: 34, h: 26, label: 'Паяльная' },
    office: { x: 315, y: 265, w: 205, h: 245, label: 'Офис (Максим)' },
    rightRoom: { x: 530, y: 265, w: 310, h: 245, label: 'Смежный зал блока' }
  };

  let hoveredZoneId = null;
  let pointerCanvasPt = { x: 0, y: 0 };

  function getLogicalPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    const cx = canvas.width * 0.5;
    const cy = canvas.height * 0.5;
    const z = (renderer && renderer.cam && renderer.cam.zoom) ? renderer.cam.zoom : 1;
    const ox = (renderer && renderer.cam && renderer.cam.x) ? renderer.cam.x : 0;
    const oy = (renderer && renderer.cam && renderer.cam.y) ? renderer.cam.y : 0;
    return {
      x: (sx - cx - ox) / z + cx,
      y: (sy - cy - oy) / z + cy
    };
  }

  function insideRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  }

  function loadMeetings() {
    try {
      const raw = localStorage.getItem(MEETINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {}
    return [];
  }

  function saveMeetings(list) {
    try {
      localStorage.setItem(MEETINGS_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  let meetings = loadMeetings();

  function openSpotAndMeetingModal(spot) {
    const spotKey = String(spot.id);
    const titleText = spot.num ? `${spot.num} • ${spot.title}` : spot.title;
    const staffOpts = (Array.isArray(npcState) && npcState.length)
      ? npcState.map((n) => `<option value="${n.name}">${n.name}${n.role ? ' — ' + n.role : ''}</option>`).join('')
      : '<option value="Саня">Саня</option><option value="Максим">Максим</option>';

    const renderBody = () => {
      const list = meetings.filter((m) => m.spotKey === spotKey);
      const listHtml = list.length
        ? list.map((m, idx) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:7px;padding:6px 9px;">
              <div>
                <div style="font-size:12px;font-weight:700;color:#0f172a;">${m.topic}</div>
                <div style="font-size:11px;color:#334155;">${m.when} • ${m.person}</div>
                ${m.note ? `<div style="font-size:10.5px;color:#64748b;">${m.note}</div>` : ''}
              </div>
              <button type="button" data-delm="${idx}" style="background:#fff7ed;color:#c2410c;border:1px solid #fdba74;border-radius:6px;padding:3px 7px;font-weight:700;cursor:pointer;">✕</button>
            </div>
          `).join('')
        : '<div style="font-size:11.5px;color:#64748b;">Назначенных встреч в этом месте пока нет.</div>';

      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">${titleText}</div>
            <div class="modal-tag">${spot.desc || ''}</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:9px;font-size:12px;">
          ${(spot.targetRoomId && ROOMS[spot.targetRoomId]) ? `<button type="button" id="mEnterSpot" style="align-self:flex-start;background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">Войти в помещение</button>` : ''}
          <div style="background:#f0f9ff;border:1px solid #93c5fd;border-radius:8px;padding:9px;display:flex;flex-direction:column;gap:7px;">
            <div style="font-weight:700;color:#1e3a8a;">Назначить встречу в этом месте</div>
            <label style="display:flex;flex-direction:column;gap:3px;">
              <span>Тема</span>
              <input id="mtgTopic" type="text" placeholder="Тема встречи" style="background:#fff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 8px;" />
            </label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <label style="display:flex;flex-direction:column;gap:3px;">
                <span>Дата и время</span>
                <input id="mtgWhen" type="datetime-local" style="background:#fff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:5px 7px;" />
              </label>
              <label style="display:flex;flex-direction:column;gap:3px;">
                <span>Участник</span>
                <select id="mtgPerson" style="background:#fff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 7px;">${staffOpts}</select>
              </label>
            </div>
            <label style="display:flex;flex-direction:column;gap:3px;">
              <span>Заметка</span>
              <input id="mtgNote" type="text" placeholder="Детали" style="background:#fff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 8px;" />
            </label>
            <button type="button" id="mtgSave" style="align-self:flex-start;background:#ea580c;color:#fff;border:none;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">📅 Назначить встречу</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;max-height:140px;overflow-y:auto;">
            <div style="font-weight:700;color:#0f172a;">Назначено (${list.length})</div>
            ${listHtml}
          </div>
        </div>
        <div class="modal-actions"><button id="mCancel">Закрыть</button></div>
      `);

      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#mCancel').onclick = closeModal;
      const enterEl = modalContent.querySelector('#mEnterSpot');
      if (enterEl) enterEl.onclick = () => { closeModal(); setRoom(spot.targetRoomId); };

      modalContent.querySelector('#mtgSave').onclick = () => {
        const topic = (modalContent.querySelector('#mtgTopic').value || '').trim() || `Встреча: ${titleText}`;
        const rawW = (modalContent.querySelector('#mtgWhen').value || '').trim();
        const when = rawW ? rawW.replace('T', ' ') : 'Сегодня';
        const person = modalContent.querySelector('#mtgPerson').value || 'Сотрудник';
        const note = (modalContent.querySelector('#mtgNote').value || '').trim();
        meetings.unshift({ id: 'm_' + Date.now().toString(36), spotKey, topic, when, person, note });
        saveMeetings(meetings);
        renderBody();
      };

      modalContent.querySelectorAll('[data-delm]').forEach((btn) => {
        btn.onclick = () => {
          const i = Number(btn.dataset.delm);
          const cur = meetings.filter((m) => m.spotKey === spotKey);
          const item = cur[i];
          if (item) {
            meetings = meetings.filter((m) => m !== item);
            saveMeetings(meetings);
            renderBody();
          }
        };
      });
    };

    renderBody();
  }

  function openSanyaGame(type) {
    if (type === 'printer') {
      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">3D-принтер • Кабинет электрика (Саня)</div>
            <div class="modal-tag">Мини-игра настройки 3D-печати</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
          <div>Саня готовит печать детали. Выбери шаг настройки:</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="prCal" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Калибровать стол (0.05 мм)</button>
            <button type="button" id="prHeat" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Прогреть сопло 215°C</button>
          </div>
          <div id="prRes" style="font-weight:600;color:#1e3a8a;">Готово к запуску</div>
        </div>
      `);
      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#prCal').onclick = () => { modalContent.querySelector('#prRes').textContent = 'Стол выровнен — первый слой ляжет ровно.'; };
      modalContent.querySelector('#prHeat').onclick = () => { modalContent.querySelector('#prRes').textContent = 'Сопло 215°C — 3D-принтер печатает оснастку.'; };
      return;
    }

    openModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">Паяльная станция • Кабинет электрика (Саня)</div>
          <div class="modal-tag">Мини-игра пайки и прозвонки</div>
        </div>
        <button id="mClose">✕</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
        <div>Выбери действие на паяльной станции Сани:</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="slWeld" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">340°C • Запаять контакт</button>
          <button type="button" id="slTest" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Прозвонить цепь</button>
        </div>
        <div id="slRes" style="font-weight:600;color:#9a3412;">Станция готова</div>
      </div>
    `);
    modalContent.querySelector('#mClose').onclick = closeModal;
    modalContent.querySelector('#slWeld').onclick = () => { modalContent.querySelector('#slRes').textContent = 'Пайка выполнена чисто, контакт надёжен.'; };
    modalContent.querySelector('#slTest').onclick = () => { modalContent.querySelector('#slRes').textContent = 'Контакт замкнут штатно, коротких замыканий нет.'; };
  }

  canvas.addEventListener('mousemove', (e) => {
    if (currentRoomId !== 'floor1_corridor') {
      hoveredZoneId = null;
      return;
    }
    const pt = getLogicalPoint(e.clientX, e.clientY);
    pointerCanvasPt = pt;
    const hit = F1_PLAN.zones.find((z) => insideRect(pt, z));
    hoveredZoneId = hit ? hit.id : null;
    if (!editMode) canvas.style.cursor = hit ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (e) => {
    if (editMode) return;
    const pt = getLogicalPoint(e.clientX, e.clientY);

    if (currentRoomId === 'floor1_corridor') {
      const hit = F1_PLAN.zones.find((z) => insideRect(pt, z));
      if (!hit) return;
      e.stopImmediatePropagation();
      if (hit.directPress && hit.targetRoomId && ROOMS[hit.targetRoomId]) {
        setRoom(hit.targetRoomId);
        return;
      }
      openSpotAndMeetingModal(hit);
      return;
    }

    if (currentRoomId === 'floor1_suite') {
      if (insideRect(pt, CH_PLAN.printer)) {
        e.stopImmediatePropagation();
        openSanyaGame('printer');
        return;
      }
      if (insideRect(pt, CH_PLAN.solder)) {
        e.stopImmediatePropagation();
        openSanyaGame('solder');
        return;
      }
      if (insideRect(pt, CH_PLAN.stairs) && ROOMS.press_hall) {
        e.stopImmediatePropagation();
        setRoom('press_hall');
      }
    }
  }, true);

  let touchOrigin = null;
  canvas.addEventListener('touchstart', (e) => {
    if (editMode || !e.touches || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchOrigin = { x: t.clientX, y: t.clientY, time: Date.now() };
  }, { passive: true });

  canvas.addEventListener('touchend', (e) => {
    const start = touchOrigin;
    touchOrigin = null;
    const t = e.changedTouches && e.changedTouches[0];
    if (editMode || !start || !t) return;
    if (currentRoomId !== 'floor1_corridor' && currentRoomId !== 'floor1_suite') return;
    if (Math.hypot(t.clientX - start.x, t.clientY - start.y) > 14 || Date.now() - start.time > 550) return;

    const pt = getLogicalPoint(t.clientX, t.clientY);
    if (currentRoomId === 'floor1_corridor') {
      const hit = F1_PLAN.zones.find((z) => insideRect(pt, z));
      if (!hit) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (hit.directPress && hit.targetRoomId && ROOMS[hit.targetRoomId]) setRoom(hit.targetRoomId);
      else openSpotAndMeetingModal(hit);
    } else if (currentRoomId === 'floor1_suite') {
      if (insideRect(pt, CH_PLAN.printer)) { e.preventDefault(); e.stopImmediatePropagation(); openSanyaGame('printer'); return; }
      if (insideRect(pt, CH_PLAN.solder)) { e.preventDefault(); e.stopImmediatePropagation(); openSanyaGame('solder'); return; }
      if (insideRect(pt, CH_PLAN.stairs) && ROOMS.press_hall) { e.preventDefault(); e.stopImmediatePropagation(); setRoom('press_hall'); }
    }
  }, { passive: false });

  window.renderFloor1VolumetricDepth = function renderFloor1VolumetricDepth() {};
  window.renderFloor1SuitePlanView = function renderFloor1SuitePlanView() {};

  window.renderStableExtensionsOverlay = function renderStableExtensionsOverlay() {
    const ctx = (renderer && renderer.ctx) ? renderer.ctx : canvas.getContext('2d');
    if (!ctx) return;

    if (currentRoomId === 'floor1_corridor') {
      ctx.save();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Коридор в бело-синей гамме
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(F1_PLAN.corridor.x, F1_PLAN.corridor.y, F1_PLAN.corridor.w, F1_PLAN.corridor.h);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(F1_PLAN.corridor.x, F1_PLAN.corridor.y, F1_PLAN.corridor.w, F1_PLAN.corridor.h);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = `600 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Коридор • 1 этаж', F1_PLAN.corridor.x + F1_PLAN.corridor.w * 0.5, F1_PLAN.corridor.y + F1_PLAN.corridor.h * 0.5 + 4);

      // Зона отдыха сверху у коридора (не закрытое помещение): угловой диван (Д) и цветы (*)
      ctx.fillStyle = '#f0f9ff';
      ctx.fillRect(145, 86, 175, 158);
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(145, 86, 175, 158);

      ctx.fillStyle = '#bfdbfe';
      ctx.fillRect(F1_PLAN.lounge.sofaTop.x, F1_PLAN.lounge.sofaTop.y, F1_PLAN.lounge.sofaTop.w, F1_PLAN.lounge.sofaTop.h);
      ctx.fillRect(F1_PLAN.lounge.sofaSide.x, F1_PLAN.lounge.sofaSide.y, F1_PLAN.lounge.sofaSide.w, F1_PLAN.lounge.sofaSide.h);
      ctx.strokeStyle = '#1d4ed8';
      ctx.strokeRect(F1_PLAN.lounge.sofaTop.x, F1_PLAN.lounge.sofaTop.y, F1_PLAN.lounge.sofaTop.w, F1_PLAN.lounge.sofaTop.h);
      ctx.strokeRect(F1_PLAN.lounge.sofaSide.x, F1_PLAN.lounge.sofaSide.y, F1_PLAN.lounge.sofaSide.w, F1_PLAN.lounge.sofaSide.h);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = `600 10px ${FONT}`;
      ctx.fillText('Д (диван)', F1_PLAN.lounge.sofaTop.x + 42, F1_PLAN.lounge.sofaTop.y - 5);

      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(F1_PLAN.lounge.flowers.x + F1_PLAN.lounge.flowers.r, F1_PLAN.lounge.flowers.y + F1_PLAN.lounge.flowers.r, F1_PLAN.lounge.flowers.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText('*', F1_PLAN.lounge.flowers.x + F1_PLAN.lounge.flowers.r, F1_PLAN.lounge.flowers.y - 3);

      // Зоны и помещения на 1-м этаже
      for (const z of F1_PLAN.zones) {
        const isHov = hoveredZoneId === z.id;
        const isOr = z.accent === 'orange';
        ctx.fillStyle = isHov ? (isOr ? '#ffedd5' : '#dbeafe') : (isOr ? '#fffaf5' : '#ffffff');
        ctx.fillRect(z.x, z.y, z.w, z.h);
        ctx.strokeStyle = isHov ? '#ea580c' : (isOr ? '#f97316' : '#3b82f6');
        ctx.lineWidth = isHov ? 2.2 : 1.5;
        ctx.strokeRect(z.x, z.y, z.w, z.h);

        ctx.fillStyle = isOr ? '#9a3412' : '#1e3a8a';
        ctx.font = `600 10.5px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(z.num, z.x + z.w * 0.5, z.y + 20, z.w - 8);
        ctx.font = `500 9.5px ${FONT}`;
        ctx.fillText(z.title, z.x + z.w * 0.5, z.y + 38, z.w - 8);
      }

      // Светло-бежевые стены и светло-коричневые двери
      ctx.fillStyle = '#efe5d6';
      ctx.fillRect(110, 240, 780, 6);
      ctx.fillRect(110, 350, 780, 6);
      ctx.fillStyle = '#c49a6c';
      ctx.fillRect(220, 349, 34, 8);
      ctx.fillRect(370, 349, 34, 8);
      ctx.fillRect(580, 349, 34, 8);

      const hov = F1_PLAN.zones.find((item) => item.id === hoveredZoneId);
      if (hov) {
        const msg = `${hov.num} • ${hov.title}: ${hov.desc}`;
        ctx.font = `500 11px ${FONT}`;
        const tw = Math.min(560, ctx.measureText(msg).width + 18);
        const tx = Math.max(12, Math.min(canvas.width - tw - 12, pointerCanvasPt.x + 12));
        const ty = Math.max(54, Math.min(canvas.height - 38, pointerCanvasPt.y + 14));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(tx, ty, tw, 24);
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(tx, ty, tw, 24);
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'left';
        ctx.fillText(msg, tx + 9, ty + 15.5, tw - 18);
      }

      ctx.restore();
    }

    if (currentRoomId === 'floor1_suite') {
      ensureChaykhonaStaff();
      ctx.save();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const drawZone = (b, fillC, strokeC, textC) => {
        ctx.fillStyle = fillC;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = strokeC;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = textC;
        ctx.font = `600 11px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x + b.w * 0.5, b.y + 20, b.w - 10);
      };

      // Кухонька (К), Кофемашина, Кабинет электрика (Саня), Офис (Максим), Смежный зал
      drawZone(CH_PLAN.kitchen, '#eff6ff', '#3b82f6', '#1e3a8a');
      drawZone(CH_PLAN.coffee, '#ffedd5', '#ea580c', '#9a3412');
      drawZone(CH_PLAN.electrician, '#f0f9ff', '#0284c7', '#0369a1');
      drawZone(CH_PLAN.office, '#ffffff', '#1d4ed8', '#1e3a8a');
      drawZone(CH_PLAN.rightRoom, '#f8fafc', '#60a5fa', '#1e3a8a');

      // Лестница вниз -> переход в прессовый зал
      const st = CH_PLAN.stairs;
      ctx.fillStyle = '#ffedd5';
      ctx.fillRect(st.x, st.y, st.w, st.h);
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(st.x, st.y, st.w, st.h);
      for (let i = 1; i < 6; i++) {
        const sx = st.x + (st.w / 6) * i;
        ctx.beginPath(); ctx.moveTo(sx, st.y + 4); ctx.lineTo(sx, st.y + st.h - 4); ctx.stroke();
      }
      ctx.fillStyle = '#9a3412';
      ctx.font = `600 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(st.label, st.x + st.w * 0.5, st.y - 6);

      // Стол Сани: 3D-принтер + паяльная станция
      ctx.fillStyle = '#efe5d6';
      ctx.fillRect(132, 336, 125, 38);
      ctx.strokeStyle = '#cbb799';
      ctx.strokeRect(132, 336, 125, 38);
      drawZone(CH_PLAN.printer, '#dbeafe', '#1d4ed8', '#1e3a8a');
      drawZone(CH_PLAN.solder, '#ffedd5', '#ea580c', '#9a3412');

      // Офис Максима: стол, 2 монитора и системный блок
      ctx.fillStyle = '#efe5d6';
      ctx.fillRect(335, 340, 145, 40);
      ctx.strokeStyle = '#cbb799';
      ctx.strokeRect(335, 340, 145, 40);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(350, 344, 28, 13);
      ctx.fillRect(384, 344, 28, 13);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(422, 344, 18, 26);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = `600 8.5px ${FONT}`;
      ctx.fillText('2 монитора + ПК', 395, 334);

      // Светло-коричневые двери
      ctx.fillStyle = '#c49a6c';
      ctx.fillRect(303, 385, 8, 38);
      ctx.fillRect(518, 385, 8, 38);

      const people = Array.isArray(npcState) ? npcState.filter((n) => n.roomId === 'floor1_suite') : [];
      for (const npc of people) {
        if (renderer && typeof renderer.drawAvatar === 'function') {
          renderer.drawAvatar(ctx, npc, false);
        }
      }

      ctx.restore();
    }
  };
})();
// === CLEAN FLOOR1 & CHAYKHONA MODULE END ===

// === CLEAN FLOOR1 & CHAYKHONA V10 START ===
(function setupFloor1AndChaykhonaV10() {
  if (window.__floor1AndChaykhonaV10) return;
  window.__floor1AndChaykhonaV10 = true;

  const FONT = '"Inter","Segoe UI",system-ui,-apple-system,sans-serif';
  const M_KEY = 'labtwin_map_meetings_v1';

  if (ROOMS && ROOMS.floor1_suite) {
    ROOMS.floor1_suite.name = 'Чайхона';
    ROOMS.floor1_suite.subtitle = '1 этаж • Кухонька (К), кофемашина, лестница в прессовый зал, Саня (3D-принтер, пайка) и Максим (офис, 2 монитора)';
  }

  // Персонажи Саня и Максим в Чайхоне
  if (Array.isArray(npcState)) {
    const ensurePerson = (id, name, role, status, shirt, pants, x, y) => {
      let p = npcState.find((n) => n.id === id);
      if (!p) {
        p = {
          id, name, role, status,
          color: shirt,
          avatar: { hair: '#1e293b', shirt, skin: '#f1c29b', pants, skinId: 'classic' },
          roomId: 'floor1_suite',
          x, y,
          waypoints: [
            { roomId: 'floor1_suite', x, y },
            { roomId: 'floor1_suite', x: x - 18, y: y - 16 },
            { roomId: 'floor1_suite', x: x + 18, y: y - 16 }
          ],
          wpIndex: 0,
          waitTimer: 80
        };
        npcState.push(p);
      } else {
        p.roomId = 'floor1_suite';
        p.name = name;
        p.role = role;
        p.status = status;
      }
    };

    ensurePerson(
      'emp_sanya',
      'Саня',
      'Электрик (3D-принтер и паяльная станция)',
      'Работает в кабинете электрика: 3D-принтер и пайка',
      '#0284c7',
      '#0f172a',
      200,
      425
    );
    ensurePerson(
      'emp_maxim',
      'Максим',
      'Офис (стол, системный блок и 2 монитора)',
      'Работает в офисе за столом с двумя мониторами',
      '#1d4ed8',
      '#1e293b',
      405,
      425
    );
  }

  // Геометрия 1-го этажа (единый источник координат для отрисовки, наведения и клика)
  const F1 = {
    corridor: { x: 110, y: 245, w: 780, h: 105 },
    lounge: {
      sofaTop: { x: 165, y: 92, w: 84, h: 20 },
      sofaLeft: { x: 165, y: 112, w: 20, h: 52 },
      plant: { x: 258, y: 146, r: 10 }
    },
    spots: [
      { id: 'f1_stairs_press', num: 'Спуск', title: 'Лестница в прессовый зал', desc: 'Переход в прессовый зал (-1 этаж)', x: 110, y: 372, w: 78, h: 170, targetRoomId: 'press_hall', accent: 'orange', goDirect: true },
      { id: 'f1_chaykhona', num: 'Чайхона', title: 'Чайхона', desc: 'Кухонька (К), кофемашина, лестница вниз, Саня (3D-принтер, пайка) и Максим (офис, 2 монитора)', x: 196, y: 372, w: 280, h: 170, targetRoomId: 'floor1_suite', accent: 'orange' },
      { id: 'f1_room_107', num: '1.07', title: 'Смежный зал', desc: 'Правый отсек нижнего блока по плану', x: 484, y: 372, w: 230, h: 170, targetRoomId: 'floor1_suite', accent: 'blue' },
      { id: 'f1_room_110', num: '1.10', title: 'Кабинет 1.10', desc: 'Помещение верхнего ряда вдоль коридора', x: 335, y: 90, w: 145, h: 138, targetRoomId: 'floor1_suite', accent: 'blue' },
      { id: 'f1_room_111', num: '1.11', title: 'Кабинет 1.11', desc: 'Помещение верхнего ряда вдоль коридора', x: 488, y: 90, w: 145, h: 138, targetRoomId: 'floor1_suite', accent: 'blue' },
      { id: 'f1_micro', num: 'М', title: 'Микроскоп (Юлия)', desc: 'Кабинет радиомикроскопии', x: 641, y: 90, w: 249, h: 138, targetRoomId: 'xray_lab', accent: 'blue' }
    ]
  };

  // Геометрия внутри Чайхоны (floor1_suite)
  const CH = {
    kitchen: { x: 120, y: 115, w: 165, h: 130, label: 'Кухонька (К)' },
    coffee: { x: 295, y: 125, w: 46, h: 32, label: 'Кофемашина' },
    stairs: { x: 350, y: 185, w: 120, h: 56, label: 'Лестница вниз → Прессовый зал', targetRoomId: 'press_hall' },
    electrician: { x: 120, y: 265, w: 185, h: 245, label: 'Кабинет электрика (Саня)' },
    printer: { x: 138, y: 342, w: 34, h: 28, label: '3D-принтер' },
    solder: { x: 182, y: 343, w: 34, h: 26, label: 'Паяльная' },
    office: { x: 315, y: 265, w: 205, h: 245, label: 'Офис (Максим)' },
    rightRoom: { x: 530, y: 265, w: 310, h: 245, label: 'Смежный зал блока' }
  };

  let hovId = null;
  let curPt = { x: 0, y: 0 };

  function toLogicalPt(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    const cx = canvas.width * 0.5;
    const cy = canvas.height * 0.5;
    const z = (renderer && renderer.cam && renderer.cam.zoom) ? renderer.cam.zoom : 1;
    const ox = (renderer && renderer.cam && renderer.cam.x) ? renderer.cam.x : 0;
    const oy = (renderer && renderer.cam && renderer.cam.y) ? renderer.cam.y : 0;
    return {
      x: (sx - cx - ox) / z + cx,
      y: (sy - cy - oy) / z + cy
    };
  }

  function inBox(pt, b) {
    return pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h;
  }

  function loadMeetings() {
    try {
      const raw = localStorage.getItem(M_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (Array.isArray(d)) return d;
      }
    } catch (_) {}
    return [];
  }

  function saveMeetings(arr) {
    try { localStorage.setItem(M_KEY, JSON.stringify(arr)); } catch (_) {}
  }

  let meetings = loadMeetings();

  function openSpotDialog(spot) {
    const key = String(spot.id);
    const title = `${spot.num} • ${spot.title}`;
    const peopleOpts = (Array.isArray(npcState) && npcState.length)
      ? npcState.map((n) => `<option value="${n.name}">${n.name}${n.role ? ' — ' + n.role : ''}</option>`).join('')
      : '<option value="Саня">Саня</option><option value="Максим">Максим</option>';

    const paint = () => {
      const items = meetings.filter((m) => m.key === key);
      const htmlList = items.length
        ? items.map((m, idx) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:7px;padding:6px 9px;">
              <div>
                <div style="font-size:12px;font-weight:700;color:#0f172a;">${m.topic}</div>
                <div style="font-size:11px;color:#334155;">${m.when} • ${m.person}</div>
                ${m.note ? `<div style="font-size:10.5px;color:#64748b;">${m.note}</div>` : ''}
              </div>
              <button type="button" data-rm="${idx}" style="background:#fff7ed;color:#c2410c;border:1px solid #fdba74;border-radius:6px;padding:3px 7px;font-weight:700;cursor:pointer;">✕</button>
            </div>
          `).join('')
        : '<div style="font-size:11.5px;color:#64748b;">Встреч в этом месте пока нет.</div>';

      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">${title}</div>
            <div class="modal-tag">${spot.desc || ''}</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:9px;font-size:12px;">
          ${(spot.targetRoomId && ROOMS[spot.targetRoomId]) ? `<button type="button" id="mEnter" style="align-self:flex-start;background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">Войти в помещение</button>` : ''}
          <div style="background:#f0f9ff;border:1px solid #93c5fd;border-radius:8px;padding:9px;display:flex;flex-direction:column;gap:7px;">
            <div style="font-weight:700;color:#1e3a8a;">Назначить встречу в этом месте</div>
            <label style="display:flex;flex-direction:column;gap:3px;">
              <span>Тема</span>
              <input id="mtT" type="text" placeholder="Тема встречи" style="background:#fff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 8px;" />
            </label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <label style="display:flex;flex-direction:column;gap:3px;">
                <span>Дата и время</span>
                <input id="mtW" type="datetime-local" style="background:#fff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:5px 7px;" />
              </label>
              <label style="display:flex;flex-direction:column;gap:3px;">
                <span>Участник</span>
                <select id="mtP" style="background:#fff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 7px;">${peopleOpts}</select>
              </label>
            </div>
            <label style="display:flex;flex-direction:column;gap:3px;">
              <span>Заметка</span>
              <input id="mtN" type="text" placeholder="Заметка" style="background:#fff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 8px;" />
            </label>
            <button type="button" id="mtSave" style="align-self:flex-start;background:#ea580c;color:#fff;border:none;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">📅 Назначить встречу</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;max-height:140px;overflow-y:auto;">
            <div style="font-weight:700;color:#0f172a;">Назначено (${items.length})</div>
            ${htmlList}
          </div>
        </div>
        <div class="modal-actions"><button id="mCancel">Закрыть</button></div>
      `);

      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#mCancel').onclick = closeModal;
      const goBtn = modalContent.querySelector('#mEnter');
      if (goBtn) goBtn.onclick = () => { closeModal(); setRoom(spot.targetRoomId); };

      modalContent.querySelector('#mtSave').onclick = () => {
        const topic = (modalContent.querySelector('#mtT').value || '').trim() || `Встреча: ${title}`;
        const rawW = (modalContent.querySelector('#mtW').value || '').trim();
        const when = rawW ? rawW.replace('T', ' ') : 'Сегодня';
        const person = modalContent.querySelector('#mtP').value || 'Сотрудник';
        const note = (modalContent.querySelector('#mtN').value || '').trim();
        meetings.unshift({ id: 'm_' + Date.now().toString(36), key, topic, when, person, note });
        saveMeetings(meetings);
        paint();
      };

      modalContent.querySelectorAll('[data-rm]').forEach((btn) => {
        btn.onclick = () => {
          const i = Number(btn.dataset.rm);
          const cur = meetings.filter((m) => m.key === key);
          const target = cur[i];
          if (target) {
            meetings = meetings.filter((m) => m !== target);
            saveMeetings(meetings);
            paint();
          }
        };
      });
    };

    paint();
  }

  function openSanyaMiniGame(mode) {
    if (mode === 'printer') {
      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">3D-принтер • Кабинет электрика (Саня)</div>
            <div class="modal-tag">Мини-игра настройки печати</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
          <div>Саня готовит печать детали. Выбери настройку 3D-принтера:</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="g3A" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Калибровать стол (0.05 мм)</button>
            <button type="button" id="g3B" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Прогреть сопло 215°C</button>
          </div>
          <div id="g3Msg" style="font-weight:600;color:#1e3a8a;">Готово к запуску</div>
        </div>
      `);
      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#g3A').onclick = () => { modalContent.querySelector('#g3Msg').textContent = 'Стол выровнен — первый слой ляжет ровно.'; };
      modalContent.querySelector('#g3B').onclick = () => { modalContent.querySelector('#g3Msg').textContent = 'Сопло 215°C — 3D-принтер печатает оснастку.'; };
      return;
    }

    openModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">Паяльная станция • Кабинет электрика (Саня)</div>
          <div class="modal-tag">Мини-игра пайки и прозвонки</div>
        </div>
        <button id="mClose">✕</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
        <div>Выбери действие на паяльной станции Сани:</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="gSA" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">340°C • Запаять контакт</button>
          <button type="button" id="gSB" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Прозвонить цепь</button>
        </div>
        <div id="gSMsg" style="font-weight:600;color:#9a3412;">Станция готова</div>
      </div>
    `);
    modalContent.querySelector('#mClose').onclick = closeModal;
    modalContent.querySelector('#gSA').onclick = () => { modalContent.querySelector('#gSMsg').textContent = 'Пайка выполнена чисто, контакт надёжен.'; };
    modalContent.querySelector('#gSB').onclick = () => { modalContent.querySelector('#gSMsg').textContent = 'Контакт замкнут штатно, коротких замыканий нет.'; };
  }

  canvas.addEventListener('mousemove', (e) => {
    if (currentRoomId !== 'floor1_corridor') { hovId = null; return; }
    const pt = toLogicalPt(e);
    curPt = pt;
    const hit = F1.spots.find((s) => inBox(pt, s));
    hovId = hit ? hit.id : null;
    if (!editMode) canvas.style.cursor = hit ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (e) => {
    if (editMode) return;
    const pt = toLogicalPt(e);

    if (currentRoomId === 'floor1_corridor') {
      const hit = F1.spots.find((s) => inBox(pt, s));
      if (!hit) return;
      e.stopImmediatePropagation();
      if (hit.goDirect && hit.targetRoomId && ROOMS[hit.targetRoomId]) {
        setRoom(hit.targetRoomId);
        return;
      }
      openSpotDialog(hit);
      return;
    }

    if (currentRoomId === 'floor1_suite') {
      if (inBox(pt, CH.printer)) { e.stopImmediatePropagation(); openSanyaMiniGame('printer'); return; }
      if (inBox(pt, CH.solder)) { e.stopImmediatePropagation(); openSanyaMiniGame('solder'); return; }
      if (inBox(pt, CH.stairs) && ROOMS.press_hall) { e.stopImmediatePropagation(); setRoom('press_hall'); }
    }
  }, true);

  // Переопределяем финальный оверлей для 1-го этажа и Чайхоны без наложения старых слоёв
  window.renderStableExtensionsOverlay = function renderFloor1AndChaykhonaClean() {
    const ctx = (renderer && renderer.ctx) ? renderer.ctx : canvas.getContext('2d');
    if (!ctx) return;

    if (currentRoomId === 'floor1_corridor') {
      ctx.save();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Коридор (бело-синий стиль)
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(F1.corridor.x, F1.corridor.y, F1.corridor.w, F1.corridor.h);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(F1.corridor.x, F1.corridor.y, F1.corridor.w, F1.corridor.h);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = `600 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Коридор • 1 этаж', F1.corridor.x + F1.corridor.w * 0.5, F1.corridor.y + F1.corridor.h * 0.5 + 4);

      // Зона отдыха сверху у коридора: угловой диван (Д) и цветы (*) — не отдельное помещение
      ctx.fillStyle = '#f0f9ff';
      ctx.fillRect(145, 86, 175, 158);
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(145, 86, 175, 158);

      ctx.fillStyle = '#bfdbfe';
      ctx.fillRect(F1.lounge.sofaTop.x, F1.lounge.sofaTop.y, F1.lounge.sofaTop.w, F1.lounge.sofaTop.h);
      ctx.fillRect(F1.lounge.sofaLeft.x, F1.lounge.sofaLeft.y, F1.lounge.sofaLeft.w, F1.lounge.sofaLeft.h);
      ctx.strokeStyle = '#1d4ed8';
      ctx.strokeRect(F1.lounge.sofaTop.x, F1.lounge.sofaTop.y, F1.lounge.sofaTop.w, F1.lounge.sofaTop.h);
      ctx.strokeRect(F1.lounge.sofaLeft.x, F1.lounge.sofaLeft.y, F1.lounge.sofaLeft.w, F1.lounge.sofaLeft.h);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = `600 10px ${FONT}`;
      ctx.fillText('Д (диван)', F1.lounge.sofaTop.x + 42, F1.lounge.sofaTop.y - 5);

      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(F1.lounge.plant.x + F1.lounge.plant.r, F1.lounge.plant.y + F1.lounge.plant.r, F1.lounge.plant.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText('*', F1.lounge.plant.x + F1.lounge.plant.r, F1.lounge.plant.y - 3);

      // Зоны и помещения на плане 1-го этажа
      for (const s of F1.spots) {
        const isHov = hovId === s.id;
        const isOr = s.accent === 'orange';
        ctx.fillStyle = isHov ? (isOr ? '#ffedd5' : '#dbeafe') : (isOr ? '#fffaf5' : '#ffffff');
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.strokeStyle = isHov ? '#ea580c' : (isOr ? '#f97316' : '#3b82f6');
        ctx.lineWidth = isHov ? 2.2 : 1.5;
        ctx.strokeRect(s.x, s.y, s.w, s.h);

        ctx.fillStyle = isOr ? '#9a3412' : '#1e3a8a';
        ctx.font = `600 10.5px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(s.num, s.x + s.w * 0.5, s.y + 20, s.w - 8);
        ctx.font = `500 9.5px ${FONT}`;
        ctx.fillText(s.title, s.x + s.w * 0.5, s.y + 38, s.w - 8);
      }

      // Светло-бежевые стены и светло-коричневые двери
      ctx.fillStyle = '#efe5d6';
      ctx.fillRect(110, 240, 780, 6);
      ctx.fillRect(110, 350, 780, 6);
      ctx.fillStyle = '#c49a6c';
      ctx.fillRect(220, 349, 34, 8);
      ctx.fillRect(370, 349, 34, 8);
      ctx.fillRect(580, 349, 34, 8);

      // Подсказка точно у курсора
      const hov = F1.spots.find((item) => item.id === hovId);
      if (hov) {
        const msg = `${hov.num} • ${hov.title}: ${hov.desc}`;
        ctx.font = `500 11px ${FONT}`;
        const tw = Math.min(560, ctx.measureText(msg).width + 18);
        const tx = Math.max(12, Math.min(canvas.width - tw - 12, curPt.x + 12));
        const ty = Math.max(54, Math.min(canvas.height - 38, curPt.y + 14));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(tx, ty, tw, 24);
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(tx, ty, tw, 24);
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'left';
        ctx.fillText(msg, tx + 9, ty + 15.5, tw - 18);
      }

      ctx.restore();
    }

    if (currentRoomId === 'floor1_suite') {
      ctx.save();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const drawBox = (b, fillC, strokeC, textC) => {
        ctx.fillStyle = fillC;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = strokeC;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = textC;
        ctx.font = `600 11px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x + b.w * 0.5, b.y + 20, b.w - 10);
      };

      // Кухонька (К), Кофемашина, Кабинет электрика (Саня), Офис (Максим), Смежный зал
      drawBox(CH.kitchen, '#eff6ff', '#3b82f6', '#1e3a8a');
      drawBox(CH.coffee, '#ffedd5', '#ea580c', '#9a3412');
      drawBox(CH.electrician, '#f0f9ff', '#0284c7', '#0369a1');
      drawBox(CH.office, '#ffffff', '#1d4ed8', '#1e3a8a');
      drawBox(CH.rightRoom, '#f8fafc', '#60a5fa', '#1e3a8a');

      // Лестница вниз -> переход в прессовый зал
      const st = CH.stairs;
      ctx.fillStyle = '#ffedd5';
      ctx.fillRect(st.x, st.y, st.w, st.h);
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(st.x, st.y, st.w, st.h);
      for (let i = 1; i < 6; i++) {
        const sx = st.x + (st.w / 6) * i;
        ctx.beginPath(); ctx.moveTo(sx, st.y + 4); ctx.lineTo(sx, st.y + st.h - 4); ctx.stroke();
      }
      ctx.fillStyle = '#9a3412';
      ctx.font = `600 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(st.label, st.x + st.w * 0.5, st.y - 6);

      // Стол Сани: 3D-принтер + паяльная станция
      ctx.fillStyle = '#efe5d6';
      ctx.fillRect(132, 336, 125, 38);
      ctx.strokeStyle = '#cbb799';
      ctx.strokeRect(132, 336, 125, 38);

      drawBox(CH.printer, '#dbeafe', '#1d4ed8', '#1e3a8a');
      drawBox(CH.solder, '#ffedd5', '#ea580c', '#9a3412');

      // Офис Максима: стол, 2 монитора и системный блок
      ctx.fillStyle = '#efe5d6';
      ctx.fillRect(335, 340, 145, 40);
      ctx.strokeStyle = '#cbb799';
      ctx.strokeRect(335, 340, 145, 40);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(350, 344, 28, 13);
      ctx.fillRect(384, 344, 28, 13);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(422, 344, 18, 26);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = `600 8.5px ${FONT}`;
      ctx.fillText('2 монитора + ПК', 395, 334);

      // Светло-коричневые двери
      ctx.fillStyle = '#c49a6c';
      ctx.fillRect(303, 385, 8, 38);
      ctx.fillRect(518, 385, 8, 38);

      const people = Array.isArray(npcState) ? npcState.filter((n) => n.roomId === 'floor1_suite') : [];
      for (const npc of people) {
        if (renderer && typeof renderer.drawAvatar === 'function') {
          renderer.drawAvatar(ctx, npc, false);
        }
      }

      ctx.restore();
    }
  };
})();
// === CLEAN FLOOR1 & CHAYKHONA V10 END ===

// === CLEAN FLOOR1 & CHAYKHONA MODULE START ===
(function initCleanFloor1AndChaykhona() {
  if (window.__cleanFloor1AndChaykhonaInit) return;
  window.__cleanFloor1AndChaykhonaInit = true;

  const FONT = '"Inter","Segoe UI",system-ui,-apple-system,sans-serif';
  const MEETINGS_KEY = 'labtwin_map_meetings_v1';

  if (ROOMS && ROOMS.floor1_suite) {
    ROOMS.floor1_suite.name = 'Чайхона';
    ROOMS.floor1_suite.subtitle = '1 этаж • Кухонька (К), кофемашина, лестница в прессовый зал, Саня (3D-принтер, пайка) и Максим (офис, 2 монитора)';
  }

  function ensureChaykhonaStaff() {
    if (!Array.isArray(npcState)) return;
    const ensureNpc = (id, name, role, status, shirt, pants, x, y) => {
      let n = npcState.find((item) => item.id === id);
      if (!n) {
        n = {
          id,
          name,
          role,
          status,
          color: shirt,
          avatar: { hair: '#1e293b', shirt, skin: '#f1c29b', pants, skinId: 'classic' },
          roomId: 'floor1_suite',
          x,
          y,
          waypoints: [
            { roomId: 'floor1_suite', x, y },
            { roomId: 'floor1_suite', x: x - 16, y: y - 14 },
            { roomId: 'floor1_suite', x: x + 16, y: y - 14 }
          ],
          wpIndex: 0,
          waitTimer: 90
        };
        npcState.push(n);
      } else {
        n.roomId = 'floor1_suite';
        n.name = name;
        n.role = role;
        n.status = status;
      }
    };

    ensureNpc(
      'emp_sanya',
      'Саня',
      'Электрик (3D-принтер и паяльная станция)',
      'Работает в кабинете электрика: 3D-принтер и пайка',
      '#0284c7',
      '#0f172a',
      205,
      420
    );
    ensureNpc(
      'emp_maxim',
      'Максим',
      'Офис (стол, системный блок и 2 монитора)',
      'Работает за столом с двумя мониторами',
      '#1d4ed8',
      '#1e293b',
      410,
      420
    );
  }

  ensureChaykhonaStaff();

  // Единые координаты плана 1-го этажа (коридор, зона отдыха Д и *, лестница в прессовый зал, Чайхона, кабинеты)
  const F1_PLAN = {
    corridor: { x: 110, y: 245, w: 780, h: 105 },
    lounge: {
      sofaTop: { x: 165, y: 92, w: 84, h: 20 },
      sofaSide: { x: 165, y: 112, w: 20, h: 52 },
      flowers: { x: 258, y: 146, r: 10 }
    },
    zones: [
      { id: 'f1_stairs_press', num: 'Спуск', title: 'Лестница в прессовый зал', desc: 'Переход в прессовый зал (-1 этаж)', x: 110, y: 372, w: 78, h: 170, targetRoomId: 'press_hall', accent: 'orange', directPress: true },
      { id: 'f1_chaykhona', num: 'Чайхона', title: 'Чайхона', desc: 'Кухонька (К), кофемашина, лестница вниз, Саня (3D-принтер, пайка) и Максим (офис, 2 монитора)', x: 196, y: 372, w: 280, h: 170, targetRoomId: 'floor1_suite', accent: 'orange' },
      { id: 'f1_room_107', num: '1.07', title: 'Смежный зал', desc: 'Правое помещение нижнего блока по плану', x: 484, y: 372, w: 230, h: 170, targetRoomId: 'floor1_suite', accent: 'blue' },
      { id: 'f1_room_110', num: '1.10', title: 'Кабинет 1.10', desc: 'Помещение верхнего ряда вдоль коридора', x: 335, y: 90, w: 145, h: 138, targetRoomId: 'floor1_suite', accent: 'blue' },
      { id: 'f1_room_111', num: '1.11', title: 'Кабинет 1.11', desc: 'Помещение верхнего ряда вдоль коридора', x: 488, y: 90, w: 145, h: 138, targetRoomId: 'floor1_suite', accent: 'blue' },
      { id: 'f1_micro', num: 'М', title: 'Микроскоп (Юлия)', desc: 'Кабинет радиомикроскопии', x: 641, y: 90, w: 249, h: 138, targetRoomId: 'xray_lab', accent: 'blue' }
    ]
  };

  // Единые координаты внутри Чайхоны (floor1_suite)
  const CH_PLAN = {
    kitchen: { x: 120, y: 115, w: 165, h: 130, label: 'Кухонька (К)' },
    coffee: { x: 295, y: 125, w: 46, h: 32, label: 'Кофемашина' },
    stairs: { x: 350, y: 185, w: 120, h: 56, label: 'Лестница вниз → Прессовый зал', targetRoomId: 'press_hall' },
    electrician: { x: 120, y: 265, w: 185, h: 245, label: 'Кабинет электрика (Саня)' },
    printer: { x: 138, y: 342, w: 34, h: 28, label: '3D-принтер' },
    solder: { x: 182, y: 343, w: 34, h: 26, label: 'Паяльная' },
    office: { x: 315, y: 265, w: 205, h: 245, label: 'Офис (Максим)' },
    rightRoom: { x: 530, y: 265, w: 310, h: 245, label: 'Смежный зал блока' }
  };

  let hoveredZoneId = null;
  let pointerCanvasPt = { x: 0, y: 0 };

  function getLogicalPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    const cx = canvas.width * 0.5;
    const cy = canvas.height * 0.5;
    const z = (renderer && renderer.cam && renderer.cam.zoom) ? renderer.cam.zoom : 1;
    const ox = (renderer && renderer.cam && renderer.cam.x) ? renderer.cam.x : 0;
    const oy = (renderer && renderer.cam && renderer.cam.y) ? renderer.cam.y : 0;
    return {
      x: (sx - cx - ox) / z + cx,
      y: (sy - cy - oy) / z + cy
    };
  }

  function insideRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  }

  function loadMeetings() {
    try {
      const raw = localStorage.getItem(MEETINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {}
    return [];
  }

  function saveMeetings(list) {
    try {
      localStorage.setItem(MEETINGS_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  let meetings = loadMeetings();

  function openSpotAndMeetingModal(spot) {
    const spotKey = String(spot.id);
    const titleText = spot.num ? `${spot.num} • ${spot.title}` : spot.title;
    const staffOpts = (Array.isArray(npcState) && npcState.length)
      ? npcState.map((n) => `<option value="${n.name}">${n.name}${n.role ? ' — ' + n.role : ''}</option>`).join('')
      : '<option value="Саня">Саня</option><option value="Максим">Максим</option>';

    const renderBody = () => {
      const list = meetings.filter((m) => m.spotKey === spotKey);
      const listHtml = list.length
        ? list.map((m, idx) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:7px;padding:6px 9px;">
              <div>
                <div style="font-size:12px;font-weight:700;color:#0f172a;">${m.topic}</div>
                <div style="font-size:11px;color:#334155;">${m.when} • ${m.person}</div>
                ${m.note ? `<div style="font-size:10.5px;color:#64748b;">${m.note}</div>` : ''}
              </div>
              <button type="button" data-delm="${idx}" style="background:#fff7ed;color:#c2410c;border:1px solid #fdba74;border-radius:6px;padding:3px 7px;font-weight:700;cursor:pointer;">✕</button>
            </div>
          `).join('')
        : '<div style="font-size:11.5px;color:#64748b;">Назначенных встреч в этом месте пока нет.</div>';

      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">${titleText}</div>
            <div class="modal-tag">${spot.desc || ''}</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:9px;font-size:12px;">
          ${(spot.targetRoomId && ROOMS[spot.targetRoomId]) ? `<button type="button" id="mEnterSpot" style="align-self:flex-start;background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">Войти в помещение</button>` : ''}
          <div style="background:#f0f9ff;border:1px solid #93c5fd;border-radius:8px;padding:9px;display:flex;flex-direction:column;gap:7px;">
            <div style="font-weight:700;color:#1e3a8a;">Назначить встречу в этом месте</div>
            <label style="display:flex;flex-direction:column;gap:3px;">
              <span>Тема</span>
              <input id="mtgTopic" type="text" placeholder="Тема встречи" style="background:#fff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 8px;" />
            </label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <label style="display:flex;flex-direction:column;gap:3px;">
                <span>Дата и время</span>
                <input id="mtgWhen" type="datetime-local" style="background:#fff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:5px 7px;" />
              </label>
              <label style="display:flex;flex-direction:column;gap:3px;">
                <span>Участник</span>
                <select id="mtgPerson" style="background:#fff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 7px;">${staffOpts}</select>
              </label>
            </div>
            <label style="display:flex;flex-direction:column;gap:3px;">
              <span>Заметка</span>
              <input id="mtgNote" type="text" placeholder="Детали" style="background:#fff;color:#0f172a;border:1px solid #93c5fd;border-radius:6px;padding:6px 8px;" />
            </label>
            <button type="button" id="mtgSave" style="align-self:flex-start;background:#ea580c;color:#fff;border:none;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">📅 Назначить встречу</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;max-height:140px;overflow-y:auto;">
            <div style="font-weight:700;color:#0f172a;">Назначено (${list.length})</div>
            ${listHtml}
          </div>
        </div>
        <div class="modal-actions"><button id="mCancel">Закрыть</button></div>
      `);

      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#mCancel').onclick = closeModal;
      const enterEl = modalContent.querySelector('#mEnterSpot');
      if (enterEl) enterEl.onclick = () => { closeModal(); setRoom(spot.targetRoomId); };

      modalContent.querySelector('#mtgSave').onclick = () => {
        const topic = (modalContent.querySelector('#mtgTopic').value || '').trim() || `Встреча: ${titleText}`;
        const rawW = (modalContent.querySelector('#mtgWhen').value || '').trim();
        const when = rawW ? rawW.replace('T', ' ') : 'Сегодня';
        const person = modalContent.querySelector('#mtgPerson').value || 'Сотрудник';
        const note = (modalContent.querySelector('#mtgNote').value || '').trim();
        meetings.unshift({ id: 'm_' + Date.now().toString(36), spotKey, topic, when, person, note });
        saveMeetings(meetings);
        renderBody();
      };

      modalContent.querySelectorAll('[data-delm]').forEach((btn) => {
        btn.onclick = () => {
          const i = Number(btn.dataset.delm);
          const cur = meetings.filter((m) => m.spotKey === spotKey);
          const item = cur[i];
          if (item) {
            meetings = meetings.filter((m) => m !== item);
            saveMeetings(meetings);
            renderBody();
          }
        };
      });
    };

    renderBody();
  }

  function openSanyaGame(type) {
    if (type === 'printer') {
      openModal(`
        <div class="modal-header">
          <div>
            <div class="modal-title">3D-принтер • Кабинет электрика (Саня)</div>
            <div class="modal-tag">Мини-игра настройки 3D-печати</div>
          </div>
          <button id="mClose">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
          <div>Саня готовит печать детали. Выбери шаг настройки:</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="prCal" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Калибровать стол (0.05 мм)</button>
            <button type="button" id="prHeat" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Прогреть сопло 215°C</button>
          </div>
          <div id="prRes" style="font-weight:600;color:#1e3a8a;">Готово к запуску</div>
        </div>
      `);
      modalContent.querySelector('#mClose').onclick = closeModal;
      modalContent.querySelector('#prCal').onclick = () => { modalContent.querySelector('#prRes').textContent = 'Стол выровнен — первый слой ляжет ровно.'; };
      modalContent.querySelector('#prHeat').onclick = () => { modalContent.querySelector('#prRes').textContent = 'Сопло 215°C — 3D-принтер печатает оснастку.'; };
      return;
    }

    openModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">Паяльная станция • Кабинет электрика (Саня)</div>
          <div class="modal-tag">Мини-игра пайки и прозвонки</div>
        </div>
        <button id="mClose">✕</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
        <div>Выбери действие на паяльной станции Сани:</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="slWeld" style="background:#ea580c;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">340°C • Запаять контакт</button>
          <button type="button" id="slTest" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:6px 11px;font-weight:600;cursor:pointer;">Прозвонить цепь</button>
        </div>
        <div id="slRes" style="font-weight:600;color:#9a3412;">Станция готова</div>
      </div>
    `);
    modalContent.querySelector('#mClose').onclick = closeModal;
    modalContent.querySelector('#slWeld').onclick = () => { modalContent.querySelector('#slRes').textContent = 'Пайка выполнена чисто, контакт надёжен.'; };
    modalContent.querySelector('#slTest').onclick = () => { modalContent.querySelector('#slRes').textContent = 'Контакт замкнут штатно, коротких замыканий нет.'; };
  }

  canvas.addEventListener('mousemove', (e) => {
    if (currentRoomId !== 'floor1_corridor') {
      hoveredZoneId = null;
      return;
    }
    const pt = getLogicalPoint(e.clientX, e.clientY);
    pointerCanvasPt = pt;
    const hit = F1_PLAN.zones.find((z) => insideRect(pt, z));
    hoveredZoneId = hit ? hit.id : null;
    if (!editMode) canvas.style.cursor = hit ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (e) => {
    if (editMode) return;
    const pt = getLogicalPoint(e.clientX, e.clientY);

    if (currentRoomId === 'floor1_corridor') {
      const hit = F1_PLAN.zones.find((z) => insideRect(pt, z));
      if (!hit) return;
      e.stopImmediatePropagation();
      if (hit.directPress && hit.targetRoomId && ROOMS[hit.targetRoomId]) {
        setRoom(hit.targetRoomId);
        return;
      }
      openSpotAndMeetingModal(hit);
      return;
    }

    if (currentRoomId === 'floor1_suite') {
      if (insideRect(pt, CH_PLAN.printer)) {
        e.stopImmediatePropagation();
        openSanyaGame('printer');
        return;
      }
      if (insideRect(pt, CH_PLAN.solder)) {
        e.stopImmediatePropagation();
        openSanyaGame('solder');
        return;
      }
      if (insideRect(pt, CH_PLAN.stairs) && ROOMS.press_hall) {
        e.stopImmediatePropagation();
        setRoom('press_hall');
      }
    }
  }, true);

  let touchOrigin = null;
  canvas.addEventListener('touchstart', (e) => {
    if (editMode || !e.touches || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchOrigin = { x: t.clientX, y: t.clientY, time: Date.now() };
  }, { passive: true });

  canvas.addEventListener('touchend', (e) => {
    const start = touchOrigin;
    touchOrigin = null;
    const t = e.changedTouches && e.changedTouches[0];
    if (editMode || !start || !t) return;
    if (currentRoomId !== 'floor1_corridor' && currentRoomId !== 'floor1_suite') return;
    if (Math.hypot(t.clientX - start.x, t.clientY - start.y) > 14 || Date.now() - start.time > 550) return;

    const pt = getLogicalPoint(t.clientX, t.clientY);
    if (currentRoomId === 'floor1_corridor') {
      const hit = F1_PLAN.zones.find((z) => insideRect(pt, z));
      if (!hit) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (hit.directPress && hit.targetRoomId && ROOMS[hit.targetRoomId]) setRoom(hit.targetRoomId);
      else openSpotAndMeetingModal(hit);
    } else if (currentRoomId === 'floor1_suite') {
      if (insideRect(pt, CH_PLAN.printer)) { e.preventDefault(); e.stopImmediatePropagation(); openSanyaGame('printer'); return; }
      if (insideRect(pt, CH_PLAN.solder)) { e.preventDefault(); e.stopImmediatePropagation(); openSanyaGame('solder'); return; }
      if (insideRect(pt, CH_PLAN.stairs) && ROOMS.press_hall) { e.preventDefault(); e.stopImmediatePropagation(); setRoom('press_hall'); }
    }
  }, { passive: false });

  window.renderFloor1VolumetricDepth = function renderFloor1VolumetricDepth() {};
  window.renderFloor1SuitePlanView = function renderFloor1SuitePlanView() {};

  window.renderStableExtensionsOverlay = function renderStableExtensionsOverlay() {
    const ctx = (renderer && renderer.ctx) ? renderer.ctx : canvas.getContext('2d');
    if (!ctx) return;

    if (currentRoomId === 'floor1_corridor') {
      ctx.save();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Коридор в бело-синей гамме
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(F1_PLAN.corridor.x, F1_PLAN.corridor.y, F1_PLAN.corridor.w, F1_PLAN.corridor.h);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(F1_PLAN.corridor.x, F1_PLAN.corridor.y, F1_PLAN.corridor.w, F1_PLAN.corridor.h);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = `600 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Коридор • 1 этаж', F1_PLAN.corridor.x + F1_PLAN.corridor.w * 0.5, F1_PLAN.corridor.y + F1_PLAN.corridor.h * 0.5 + 4);

      // Зона отдыха сверху у коридора (не закрытое помещение): угловой диван (Д) и цветы (*)
      ctx.fillStyle = '#f0f9ff';
      ctx.fillRect(145, 86, 175, 158);
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(145, 86, 175, 158);

      ctx.fillStyle = '#bfdbfe';
      ctx.fillRect(F1_PLAN.lounge.sofaTop.x, F1_PLAN.lounge.sofaTop.y, F1_PLAN.lounge.sofaTop.w, F1_PLAN.lounge.sofaTop.h);
      ctx.fillRect(F1_PLAN.lounge.sofaSide.x, F1_PLAN.lounge.sofaSide.y, F1_PLAN.lounge.sofaSide.w, F1_PLAN.lounge.sofaSide.h);
      ctx.strokeStyle = '#1d4ed8';
      ctx.strokeRect(F1_PLAN.lounge.sofaTop.x, F1_PLAN.lounge.sofaTop.y, F1_PLAN.lounge.sofaTop.w, F1_PLAN.lounge.sofaTop.h);
      ctx.strokeRect(F1_PLAN.lounge.sofaSide.x, F1_PLAN.lounge.sofaSide.y, F1_PLAN.lounge.sofaSide.w, F1_PLAN.lounge.sofaSide.h);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = `600 10px ${FONT}`;
      ctx.fillText('Д (диван)', F1_PLAN.lounge.sofaTop.x + 42, F1_PLAN.lounge.sofaTop.y - 5);

      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(F1_PLAN.lounge.flowers.x + F1_PLAN.lounge.flowers.r, F1_PLAN.lounge.flowers.y + F1_PLAN.lounge.flowers.r, F1_PLAN.lounge.flowers.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText('*', F1_PLAN.lounge.flowers.x + F1_PLAN.lounge.flowers.r, F1_PLAN.lounge.flowers.y - 3);

      // Зоны и помещения на 1-м этаже
      for (const z of F1_PLAN.zones) {
        const isHov = hoveredZoneId === z.id;
        const isOr = z.accent === 'orange';
        ctx.fillStyle = isHov ? (isOr ? '#ffedd5' : '#dbeafe') : (isOr ? '#fffaf5' : '#ffffff');
        ctx.fillRect(z.x, z.y, z.w, z.h);
        ctx.strokeStyle = isHov ? '#ea580c' : (isOr ? '#f97316' : '#3b82f6');
        ctx.lineWidth = isHov ? 2.2 : 1.5;
        ctx.strokeRect(z.x, z.y, z.w, z.h);

        ctx.fillStyle = isOr ? '#9a3412' : '#1e3a8a';
        ctx.font = `600 10.5px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(z.num, z.x + z.w * 0.5, z.y + 20, z.w - 8);
        ctx.font = `500 9.5px ${FONT}`;
        ctx.fillText(z.title, z.x + z.w * 0.5, z.y + 38, z.w - 8);
      }

      // Светло-бежевые стены и светло-коричневые двери
      ctx.fillStyle = '#efe5d6';
      ctx.fillRect(110, 240, 780, 6);
      ctx.fillRect(110, 350, 780, 6);
      ctx.fillStyle = '#c49a6c';
      ctx.fillRect(220, 349, 34, 8);
      ctx.fillRect(370, 349, 34, 8);
      ctx.fillRect(580, 349, 34, 8);

      const hov = F1_PLAN.zones.find((item) => item.id === hoveredZoneId);
      if (hov) {
        const msg = `${hov.num} • ${hov.title}: ${hov.desc}`;
        ctx.font = `500 11px ${FONT}`;
        const tw = Math.min(560, ctx.measureText(msg).width + 18);
        const tx = Math.max(12, Math.min(canvas.width - tw - 12, pointerCanvasPt.x + 12));
        const ty = Math.max(54, Math.min(canvas.height - 38, pointerCanvasPt.y + 14));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(tx, ty, tw, 24);
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(tx, ty, tw, 24);
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'left';
        ctx.fillText(msg, tx + 9, ty + 15.5, tw - 18);
      }

      ctx.restore();
    }

    if (currentRoomId === 'floor1_suite') {
      ensureChaykhonaStaff();
      ctx.save();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const drawZone = (b, fillC, strokeC, textC) => {
        ctx.fillStyle = fillC;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = strokeC;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = textC;
        ctx.font = `600 11px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x + b.w * 0.5, b.y + 20, b.w - 10);
      };

      // Кухонька (К), Кофемашина, Кабинет электрика (Саня), Офис (Максим), Смежный зал
      drawZone(CH_PLAN.kitchen, '#eff6ff', '#3b82f6', '#1e3a8a');
      drawZone(CH_PLAN.coffee, '#ffedd5', '#ea580c', '#9a3412');
      drawZone(CH_PLAN.electrician, '#f0f9ff', '#0284c7', '#0369a1');
      drawZone(CH_PLAN.office, '#ffffff', '#1d4ed8', '#1e3a8a');
      drawZone(CH_PLAN.rightRoom, '#f8fafc', '#60a5fa', '#1e3a8a');

      // Лестница вниз -> переход в прессовый зал
      const st = CH_PLAN.stairs;
      ctx.fillStyle = '#ffedd5';
      ctx.fillRect(st.x, st.y, st.w, st.h);
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(st.x, st.y, st.w, st.h);
      for (let i = 1; i < 6; i++) {
        const sx = st.x + (st.w / 6) * i;
        ctx.beginPath(); ctx.moveTo(sx, st.y + 4); ctx.lineTo(sx, st.y + st.h - 4); ctx.stroke();
      }
      ctx.fillStyle = '#9a3412';
      ctx.font = `600 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(st.label, st.x + st.w * 0.5, st.y - 6);

      // Стол Сани: 3D-принтер + паяльная станция
      ctx.fillStyle = '#efe5d6';
      ctx.fillRect(132, 336, 125, 38);
      ctx.strokeStyle = '#cbb799';
      ctx.strokeRect(132, 336, 125, 38);
      drawZone(CH_PLAN.printer, '#dbeafe', '#1d4ed8', '#1e3a8a');
      drawZone(CH_PLAN.solder, '#ffedd5', '#ea580c', '#9a3412');

      // Офис Максима: стол, 2 монитора и системный блок
      ctx.fillStyle = '#efe5d6';
      ctx.fillRect(335, 340, 145, 40);
      ctx.strokeStyle = '#cbb799';
      ctx.strokeRect(335, 340, 145, 40);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(350, 344, 28, 13);
      ctx.fillRect(384, 344, 28, 13);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(422, 344, 18, 26);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = `600 8.5px ${FONT}`;
      ctx.fillText('2 монитора + ПК', 395, 334);

      // Светло-коричневые двери
      ctx.fillStyle = '#c49a6c';
      ctx.fillRect(303, 385, 8, 38);
      ctx.fillRect(518, 385, 8, 38);

      const people = Array.isArray(npcState) ? npcState.filter((n) => n.roomId === 'floor1_suite') : [];
      for (const npc of people) {
        if (renderer && typeof renderer.drawAvatar === 'function') {
          renderer.drawAvatar(ctx, npc, false);
        }
      }

      ctx.restore();
    }
  };
})();
// === CLEAN FLOOR1 & CHAYKHONA MODULE END ===
