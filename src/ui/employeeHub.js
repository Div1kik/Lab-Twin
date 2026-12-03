export function createSpinningBadgeController() {
  let animId = null;

  function show(title, subtitle) {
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
        <div style="font-size:17px;font-weight:800;color:#0f172a;margin-top:3px;">${title}</div>
        <div style="font-size:12px;color:#334155;margin-top:5px;line-height:1.4;">${subtitle}</div>
        <button type="button" id="badgeOkBtn" style="margin-top:14px;background:#1d4ed8;color:#ffffff;border:none;border-radius:8px;padding:8px 18px;font-size:12.5px;font-weight:700;cursor:pointer;">Отлично!</button>
      </div>
    `;
    overlay.style.display = 'flex';

    const bCanvas = overlay.querySelector('#badge3DCanvas');
    const bCtx = bCanvas.getContext('2d');
    const okBtn = overlay.querySelector('#badgeOkBtn');
    const startTime = Date.now();

    const closeBadge = () => {
      if (animId) {
        cancelAnimationFrame(animId);
        animId = null;
      }
      overlay.style.display = 'none';
    };

    okBtn.onclick = closeBadge;
    overlay.onclick = (ev) => {
      if (ev.target === overlay) closeBadge();
    };

    const renderFrame = () => {
      if (overlay.style.display === 'none') return;
      const elapsed = (Date.now() - startTime) * 0.0032;
      const spinX = Math.cos(elapsed);
      const absSpin = Math.max(0.18, Math.abs(spinX));
      const depthShift = -spinX * 10;

      bCtx.clearRect(0, 0, bCanvas.width, bCanvas.height);
      const cx = bCanvas.width * 0.5;
      const cy = bCanvas.height * 0.5;

      bCtx.save();
      bCtx.fillStyle = '#1e40af';
      bCtx.beginPath();
      bCtx.ellipse(cx + depthShift, cy + 2, 46 * absSpin, 46, 0, 0, Math.PI * 2);
      bCtx.fill();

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

      if (absSpin > 0.35) {
        bCtx.fillStyle = '#1d4ed8';
        bCtx.font = '800 22px "Inter","Segoe UI",system-ui,sans-serif';
        bCtx.textAlign = 'center';
        bCtx.textBaseline = 'middle';
        bCtx.fillText('★', cx, cy + 1);
      }
      bCtx.restore();

      animId = requestAnimationFrame(renderFrame);
    };

    renderFrame();
  }

  return { show };
}