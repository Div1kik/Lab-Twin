Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$targetRoot = "D:\LabTwin\Lab-Twin"

function Decode-EscapedText([string]$s) {
    return [regex]::Unescape($s)
}

function Write-CleanUtf8([string]$relPath, [string]$escapedContent) {
    $fullPath = Join-Path $targetRoot $relPath
    $dir = Split-Path -Parent $fullPath
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
    }
    $text = Decode-EscapedText $escapedContent
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($fullPath, $text.TrimStart("`r","`n"), $utf8NoBom)
}

# 1. src/render/LabRenderer.js (escaped Unicode)
$rendererEscaped = @'
export class LabRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.tick = 0;
  }

  render(room, equipmentList, staffList, hoveredItem) {
    this.tick += 0.06;
    const ctx = this.ctx;
    const { width, height } = this.canvas;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);

    // Subtle engineering grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 20; x < width - 20; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x, height - 20); ctx.stroke();
    }
    for (let y = 20; y < height - 20; y += 40) {
      ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(width - 20, y); ctx.stroke();
    }

    // Room floor & perimeter
    ctx.fillStyle = '#131e32';
    ctx.fillRect(20, 20, width - 40, height - 40);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 6;
    ctx.strokeRect(20, 20, width - 40, height - 40);

    // Restricted / static zones (grey hatch)
    for (const z of room.zones || []) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(z.x, z.y, z.w, z.h);
      ctx.clip();

      ctx.fillStyle = 'rgba(71, 85, 105, 0.28)';
      ctx.fillRect(z.x, z.y, z.w, z.h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 2;
      for (let d = -z.h; d < z.w + z.h; d += 14) {
        ctx.beginPath();
        ctx.moveTo(z.x + d, z.y);
        ctx.lineTo(z.x + d - z.h, z.y + z.h);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(z.x, z.y, z.w, z.h);
      ctx.setLineDash([]);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      const lines = z.label.split('\n');
      lines.forEach((line, idx) => {
        ctx.fillText(line, z.x + z.w / 2, z.y + z.h - 26 + idx * 14);
      });
    }

    // Special connection TXT <-> Oil station
    if (room.id === 'press_hall') {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(955, 90);
      ctx.lineTo(970, 90);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Internal walls
    for (const w of room.walls || []) {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = w.thickness || 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();
    }

    // Stairs & passage hint
    if (room.stairs) {
      const s = room.stairs;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x, s.y, s.w, s.h);
      for (let i = 1; i < 6; i++) {
        const sy = s.y + (s.h / 6) * i;
        ctx.beginPath(); ctx.moveTo(s.x, sy); ctx.lineTo(s.x + s.w, sy); ctx.stroke();
      }
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      s.label.split('\n').forEach((line, i) => {
        ctx.fillText(line, s.x + s.w / 2, s.y - 22 + i * 13);
      });

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('\u2190 \u041f\u0440\u043e\u0445\u043e\u0434 \u0432 \u043c\u0435\u0445\u043c\u0430\u0441\u0442\u0435\u0440\u0441\u043a\u0443\u044e', 115, 476);
    }

    // Equipment stands with engineering details
    for (const eq of equipmentList) {
      const isHovered = hoveredItem && hoveredItem.id === eq.id;
      this.drawEquipment(ctx, eq, isHovered);
    }

    // NPCs with subtle walk bob
    for (const npc of staffList) {
      const isHovered = hoveredItem && hoveredItem.id === npc.id;
      const bob = npc.moving ? Math.sin(this.tick * 4) * 2.2 : 0;
      const ny = npc.y + bob;

      // Shadow
      ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
      ctx.beginPath();
      ctx.ellipse(npc.x, npc.y + 15, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Body
      ctx.beginPath();
      ctx.arc(npc.x, ny, isHovered ? 16 : 13.5, 0, Math.PI * 2);
      ctx.fillStyle = npc.color;
      ctx.fill();
      ctx.lineWidth = isHovered ? 3 : 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Name plate
      ctx.font = 'bold 10px sans-serif';
      const pad = 8;
      const tw = ctx.measureText(npc.name).width + pad * 2;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      this.roundRect(ctx, npc.x - tw / 2, ny - 34, tw, 16, 5, true, false);
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(npc.name, npc.x, ny - 23);
    }
  }

  drawEquipment(ctx, eq, isHovered) {
    ctx.save();
    ctx.fillStyle = eq.interactive ? eq.color : '#334155';
    ctx.globalAlpha = eq.interactive ? (isHovered ? 0.96 : 0.84) : 0.72;
    this.roundRect(ctx, eq.x, eq.y, eq.w, eq.h, 8, true, false);
    ctx.globalAlpha = 1;

    // Visual details by equipment type
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.25)';
    ctx.lineWidth = 1.5;

    if (eq.id.includes('press') || eq.id === 'txt_stand') {
      // Hydraulic columns & sample platen
      const padX = Math.min(18, eq.w * 0.16);
      ctx.beginPath();
      ctx.moveTo(eq.x + padX, eq.y + 14);
      ctx.lineTo(eq.x + padX, eq.y + eq.h - 14);
      ctx.moveTo(eq.x + eq.w - padX, eq.y + 14);
      ctx.lineTo(eq.x + eq.w - padX, eq.y + eq.h - 14);
      ctx.stroke();
    } else if (eq.id.includes('core_boxes')) {
      // Core box ribs
      for (let gx = eq.x + 28; gx < eq.x + eq.w - 16; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, eq.y + 10);
        ctx.lineTo(gx, eq.y + eq.h - 10);
        ctx.stroke();
      }
    } else if (eq.id.includes('grinder') || eq.id.includes('saw')) {
      // Rotating disc indicator
      ctx.beginPath();
      ctx.arc(eq.x + eq.w - 18, eq.y + eq.h - 18, 9, 0, Math.PI * 2);
      ctx.stroke();
    } else if (eq.id === 'cryo_chamber') {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.75)';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('\u2744', eq.x + 8, eq.y + 18);
    } else if (eq.id.includes('drying_oven')) {
      ctx.fillStyle = 'rgba(255, 237, 213, 0.8)';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('t\u00b0', eq.x + 8, eq.y + 18);
    }

    // Border & hover glow
    if (isHovered) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 12;
    }
    ctx.strokeStyle = isHovered ? '#ffffff' : (eq.interactive ? '#e2e8f0' : '#475569');
    ctx.lineWidth = isHovered ? 2.8 : 1.5;
    this.roundRect(ctx, eq.x, eq.y, eq.w, eq.h, 8, false, true);
    ctx.shadowBlur = 0;

    // Interactive play badge
    if (eq.interactive) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(eq.x + eq.w - 12, eq.y + 12, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('\u25b6', eq.x + eq.w - 11.5, eq.y + 15);
    }

    // Label
    ctx.fillStyle = '#f8fafc';
    ctx.font = eq.interactive ? 'bold 12px sans-serif' : '11px sans-serif';
    ctx.textAlign = 'center';
    this.drawWrappedText(ctx, eq.name, eq.x + eq.w / 2, eq.y + eq.h / 2 + 2, eq.w - 12, 14);
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  drawWrappedText(ctx, text, cx, cy, maxWidth, lineHeight) {
    const words = text.split(' ');
    const lines = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    const startY = cy - ((lines.length - 1) * lineHeight) / 2 + 4;
    lines.forEach((line, idx) => ctx.fillText(line, cx, startY + idx * lineHeight));
  }
}
'@

# 2. src/minigames/MiniGames.js (specialized testing & prep modes)
$miniGamesEscaped = @'
const MODE_CONFIG = {
  compression: {
    metric: '\u041e\u0441\u0435\u0432\u0430\u044f \u043d\u0430\u0433\u0440\u0443\u0437\u043a\u0430 (kN / %)',
    desc: '\u0417\u0430\u0444\u0438\u043a\u0441\u0438\u0440\u0443\u0439\u0442\u0435 \u043c\u043e\u043c\u0435\u043d\u0442 \u043f\u0438\u043a\u043e\u0432\u043e\u0439 \u043d\u0430\u0433\u0440\u0443\u0437\u043a\u0438 \u0432 \u0437\u0435\u043b\u0451\u043d\u043e\u0439 \u0437\u043e\u043d\u0435 \u0434\u043b\u044f \u0440\u0430\u0441\u0447\u0451\u0442\u0430 \u043f\u0440\u0435\u0434\u0435\u043b\u0430 \u043f\u0440\u043e\u0447\u043d\u043e\u0441\u0442\u0438 \u0438 \u0434\u0435\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u0439.',
    start: 60, width: 22, speed: 2.3, unit: '\u041c\u041f\u0430 (\u0448\u043a\u0430\u043b\u0430)'
  },
  triaxial: {
    metric: '\u0414\u0430\u0432\u043b\u0435\u043d\u0438\u0435 \u043c\u0430\u0441\u043b\u043e\u0441\u0442\u0430\u043d\u0446\u0438\u0438 \u0422\u0425\u0422',
    desc: '\u041e\u0441\u0442\u0430\u043d\u043e\u0432\u0438\u0442\u0435 \u043f\u0430\u0440\u0430\u043c\u0435\u0442\u0440 \u0432 \u0437\u0435\u043b\u0451\u043d\u043e\u0439 \u0437\u043e\u043d\u0435 \u0432 \u0441\u0442\u0430\u0431\u0438\u043b\u044c\u043d\u043e\u043c \u0440\u0435\u0436\u0438\u043c\u0435 \u0442\u0440\u0451\u0445\u043e\u0441\u043d\u043e\u0433\u043e \u0441\u0436\u0430\u0442\u0438\u044f / \u0441\u0440\u0435\u0437\u0430 \u0441\u043e \u0441\u0436\u0430\u0442\u0438\u0435\u043c.',
    start: 55, width: 20, speed: 2.6, unit: '\u0435\u0434.'
  },
  shear: {
    metric: '\u041a\u0430\u0441\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u0443\u0441\u0438\u043b\u0438\u0435 \u0441\u0434\u0432\u0438\u0433\u0430',
    desc: '\u0417\u0430\u0444\u0438\u043a\u0441\u0438\u0440\u0443\u0439\u0442\u0435 \u043f\u0438\u043a\u043e\u0432\u043e\u0435 \u0441\u043e\u043f\u0440\u043e\u0442\u0438\u0432\u043b\u0435\u043d\u0438\u0435 \u0441\u0434\u0432\u0438\u0433\u0443 \u043f\u043e \u043f\u043b\u043e\u0441\u043a\u043e\u0441\u0442\u0438 \u0432 \u0440\u0430\u0441\u0447\u0451\u0442\u043d\u043e\u043c \u0434\u0438\u0430\u043f\u0430\u0437\u043e\u043d\u0435.',
    start: 50, width: 24, speed: 2.2, unit: '\u043a\u041d (\u0448\u043a\u0430\u043b\u0430)'
  },
  ultrasonic: {
    metric: '\u0421\u0438\u043d\u0445\u0440\u043e\u043d\u0438\u0437\u0430\u0446\u0438\u044f \u0438\u043c\u043f\u0443\u043b\u044c\u0441\u0430 Vp / Vs',
    desc: '\u041f\u043e\u0439\u043c\u0430\u0439\u0442\u0435 \u0447\u0451\u0442\u043a\u0438\u0439 \u043e\u0442\u043a\u043b\u0438\u043a \u0443\u043b\u044c\u0442\u0440\u0430\u0437\u0432\u0443\u043a\u0430 \u0432 \u0437\u0435\u043b\u0451\u043d\u043e\u0439 \u0437\u043e\u043d\u0435.',
    start: 64, width: 20, speed: 2.8, unit: '\u043a\u043c/\u0441 (\u0448\u043a\u0430\u043b\u0430)'
  },
  indenter: {
    metric: '\u0412\u0434\u0430\u0432\u043b\u0438\u0432\u0430\u043d\u0438\u0435 \u0438\u043d\u0434\u0435\u043d\u0442\u043e\u0440\u0430 / \u0440\u0430\u0441\u0442\u044f\u0436\u0435\u043d\u0438\u0435',
    desc: '\u0417\u0430\u0444\u0438\u043a\u0441\u0438\u0440\u0443\u0439\u0442\u0435 \u043a\u043e\u043d\u0442\u0440\u043e\u043b\u044c\u043d\u044b\u0439 \u0437\u0430\u043c\u0435\u0440 \u0432 \u0437\u0435\u043b\u0451\u043d\u043e\u0439 \u0437\u043e\u043d\u0435.',
    start: 58, width: 22, speed: 2.5, unit: '\u0448\u043a\u0430\u043b\u0430'
  },
  prep: {
    metric: '\u0422\u043e\u0447\u043d\u043e\u0441\u0442\u044c \u043e\u043f\u0435\u0440\u0430\u0446\u0438\u0438 \u043f\u0440\u043e\u0431\u043e\u043f\u043e\u0434\u0433\u043e\u0442\u043e\u0432\u043a\u0438',
    desc: '\u0412\u044b\u043f\u043e\u043b\u043d\u0438\u0442\u0435 \u043e\u043f\u0435\u0440\u0430\u0446\u0438\u044e \u0432 \u0440\u0430\u0441\u0447\u0451\u0442\u043d\u043e\u043c \u0434\u043e\u043f\u0443\u0441\u043a\u0435, \u0447\u0442\u043e\u0431\u044b \u043f\u0435\u0440\u0435\u0434\u0430\u0442\u044c \u043e\u0431\u0440\u0430\u0437\u0435\u0446 \u0434\u0430\u043b\u044c\u0448\u0435 \u043f\u043e \u0446\u0438\u043a\u043b\u0443.',
    start: 55, width: 26, speed: 2.0, unit: '\u0434\u043e\u043f\u0443\u0441\u043a'
  }
};

export function renderMiniGame(container, eq, onClose) {
  const cfg = MODE_CONFIG[eq.gameType] || MODE_CONFIG.compression;
  let progress = 0;
  let running = true;
  let dir = 1;

  container.innerHTML = `
    <div class="modal-header">
      <div>
        <div class="modal-title">${eq.gameTitle}</div>
        <div class="modal-tag">${eq.gost}</div>
      </div>
      <button id="mgClose">\u2715</button>
    </div>
    <div class="modal-body">${cfg.desc}</div>
    <div class="game-box">
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#94a3b8;">
        <span>${cfg.metric}</span>
        <span id="mgVal">0%</span>
      </div>
      <div class="progress-track">
        <div class="target-zone" style="left:${cfg.start}%;width:${cfg.width}%;"></div>
        <div class="progress-fill" id="mgFill"></div>
      </div>
      <div id="mgResult" style="font-size:13px;font-weight:600;min-height:22px;"></div>
    </div>
    <div class="modal-actions">
      <button class="primary" id="mgAction">\u0417\u0430\u0444\u0438\u043a\u0441\u0438\u0440\u043e\u0432\u0430\u0442\u044c \u043f\u043e\u043a\u0430\u0437\u0430\u0442\u0435\u043b\u044c</button>
      <button id="mgRestart" style="display:none;">\u041f\u043e\u0432\u0442\u043e\u0440\u0438\u0442\u044c \u0437\u0430\u043c\u0435\u0440</button>
    </div>
  `;

  const fill = container.querySelector('#mgFill');
  const val = container.querySelector('#mgVal');
  const res = container.querySelector('#mgResult');
  const btnAction = container.querySelector('#mgAction');
  const btnRestart = container.querySelector('#mgRestart');

  const timer = setInterval(() => {
    if (!running) return;
    progress += dir * cfg.speed;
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
    const hit = progress >= cfg.start && progress <= cfg.start + cfg.width;
    const p = Math.round(progress);
    if (hit) {
      res.style.color = '#22c55e';
      res.textContent = `\u2714 \u0413\u043e\u0442\u043e\u0432\u043e! \u041f\u043e\u043a\u0430\u0437\u0430\u0442\u0435\u043b\u044c ${p}% \u0432 \u043d\u043e\u0440\u043c\u0435 (${eq.gost}).`;
    } else {
      res.style.color = '#f59e0b';
      res.textContent = `\u26a0 \u041e\u0442\u043a\u043b\u043e\u043d\u0435\u043d\u0438\u0435 (${p}%). \u041f\u043e\u0432\u0442\u043e\u0440\u0438\u0442\u0435 \u043e\u043f\u0435\u0440\u0430\u0446\u0438\u044e.`;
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
'@

Write-CleanUtf8 "src\render\LabRenderer.js" $rendererEscaped
Write-CleanUtf8 "src\minigames\MiniGames.js" $miniGamesEscaped

Write-Host "Patched LabRenderer.js and MiniGames.js successfully." -ForegroundColor Green