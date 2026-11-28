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
          <div style="font-weight:700;font-size:14px;">в†’ ${ex.label}</div>
          <div style="font-size:12px;color:#94a3b8;margin-top:2px;">${ex.hint}</div>
        </div>
        <span style="color:#38bdf8;font-weight:700;">РџРµСЂРµР№С‚Рё</span>
      </div>`
    )
    .join('');

  openModal(`
    <div class="modal-header">
      <div>
        <div class="modal-title">Р’С‹С…РѕРґ РёР·: ${room.name}</div>
        <div class="modal-tag">РќР°РІРёРіР°С†РёСЏ РїРѕ Р»Р°Р±РѕСЂР°С‚РѕСЂРёРё</div>
      </div>
      <button id="mClose">вњ•</button>
    </div>
    <div class="modal-body">Р’С‹Р±РµСЂРёС‚Рµ СЃРјРµР¶РЅСѓСЋ Р·РѕРЅСѓ РґР»СЏ РїРµСЂРµС…РѕРґР°:</div>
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
        <div style="font-weight:700;font-size:14px;">${f.name} вЂ” ${f.department}</div>
        <div style="font-size:12px;color:#94a3b8;margin-top:2px;">
          ${f.unlocked ? 'Р”РѕСЃС‚СѓРїРЅРѕ РІ РїРёР»РѕС‚Рµ (3 РёРЅС‚РµСЂР°РєС‚РёРІРЅС‹Рµ Р·РѕРЅС‹)' : 'Р—Р°РїР»Р°РЅРёСЂРѕРІР°РЅРѕ РЅР° СЃР»РµРґСѓСЋС‰РёР№ СЌС‚Р°Рї'}
        </div>
      </div>
      <span style="font-size:12px;color:${f.unlocked ? '#22c55e' : '#94a3b8'};">
        ${f.id === currentFloorId ? 'Р’С‹ Р·РґРµСЃСЊ' : f.unlocked ? 'РћС‚РєСЂС‹С‚СЊ' : 'РЎРєРѕСЂРѕ'}
      </span>
    </div>`
  ).join('');

  openModal(`
    <div class="modal-header">
      <div>
        <div class="modal-title">РљР°СЂС‚Р° СѓСЂРѕРІРЅРµР№ РѕСЂРіР°РЅРёР·Р°С†РёРё</div>
        <div class="modal-tag">РђСЂС…РёС‚РµРєС‚СѓСЂР° С†РёС„СЂРѕРІРѕРіРѕ РґРІРѕР№РЅРёРєР°</div>
      </div>
      <button id="mClose">вњ•</button>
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
  return {
    x: ((e.clientX - rect.left) / rect.width) * canvas.width,
    y: ((e.clientY - rect.top) / rect.height) * canvas.height
  };
}

function hitTest(x, y) {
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

canvas.addEventListener('mousemove', (e) => {
  const { x, y } = getCanvasPos(e);
  const hit = hitTest(x, y);
  hoveredItem = hit ? hit.data : null;
  canvas.style.cursor = hit ? 'pointer' : 'default';
});

canvas.addEventListener('click', (e) => {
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
        <button id="mClose">вњ•</button>
      </div>
      <div class="modal-body">${eq.method}</div>
      <div class="modal-actions">
        <button id="mClose2">Р—Р°РєСЂС‹С‚СЊ</button>
        <button class="primary" id="mStartGame">в–¶ Р—Р°РїСѓСЃС‚РёС‚СЊ РјРёРЅРё-РёРіСЂСѓ</button>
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
        <button id="mClose">вњ•</button>
      </div>
      <div class="modal-body">
        <p><strong>РўРµРєСѓС‰Р°СЏ Р·Р°РґР°С‡Р°:</strong> ${npc.status}</p>
        <p style="margin-top:8px;font-size:12px;color:#94a3b8;">
          РњРѕРґСѓР»СЊ РєРѕРјРјСѓРЅРёРєР°С†РёРё РїРѕСЂС‚Р°Р»Р°: РІ РїРѕР»РЅРѕР№ РІРµСЂСЃРёРё Р·РґРµСЃСЊ Р±СѓРґРµС‚ РґРѕСЃС‚СѓРїРµРЅ РїСЂСЏРјРѕР№ С‡Р°С‚ СЃ СЃРѕС‚СЂСѓРґРЅРёРєРѕРј Рё Р·Р°РїРёСЃСЊ РЅР° СЌРєСЃРєСѓСЂСЃРёСЋ РІ Р»Р°Р±РѕСЂР°С‚РѕСЂРёСЋ.
        </p>
      </div>
      <div class="modal-actions">
        <button id="mTour">рџ“… Р—Р°РїРёСЃР°С‚СЊСЃСЏ РЅР° СЌРєСЃРєСѓСЂСЃРёСЋ</button>
        <button class="primary" id="mChat">рџ’¬ РќР°РїРёСЃР°С‚СЊ РІ С‡Р°С‚</button>
      </div>
    `);
    modalContent.querySelector('#mClose').onclick = closeModal;
    modalContent.querySelector('#mTour').onclick = () => {
      alert(`Р—Р°СЏРІРєР° РЅР° СЌРєСЃРєСѓСЂСЃРёСЋ Рє СЃРѕС‚СЂСѓРґРЅРёРєСѓ (${npc.name}) СЃС„РѕСЂРјРёСЂРѕРІР°РЅР° (РґРµРјРѕ-СЂРµР¶РёРј).`);
    };
    modalContent.querySelector('#mChat').onclick = () => {
      alert(`РћС‚РєСЂС‹С‚РёРµ РєРѕСЂРїРѕСЂР°С‚РёРІРЅРѕРіРѕ С‡Р°С‚Р° СЃ ${npc.name} Р±СѓРґРµС‚ РїРѕРґРєР»СЋС‡РµРЅРѕ РїСЂРё РёРЅС‚РµРіСЂР°С†РёРё СЃ РїРѕСЂС‚Р°Р»РѕРј.`);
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