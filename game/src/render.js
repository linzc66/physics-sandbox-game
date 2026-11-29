// Tumbleworks — the renderer: sky, ground, materials with texture and
// weight, particles, and the sky-line. One canvas, no images.

import { FIELD, SKY_LINE_Y } from './config.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }

  function drawSky(world) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#7ec3ee');
    g.addColorStop(0.55, '#bfe3f7');
    g.addColorStop(1, '#e8f4fb');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(1120, 90, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
    ctx.beginPath();
    ctx.arc(1120, 90, 62, 0, Math.PI * 2);
    ctx.fill();
    // Clouds.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    for (const cloud of world.clouds) {
      ctx.beginPath();
      ctx.ellipse(cloud.x, cloud.y, 56 * cloud.scale, 20 * cloud.scale, 0, 0, Math.PI * 2);
      ctx.ellipse(cloud.x - 34 * cloud.scale, cloud.y + 8 * cloud.scale, 34 * cloud.scale, 14 * cloud.scale, 0, 0, Math.PI * 2);
      ctx.ellipse(cloud.x + 36 * cloud.scale, cloud.y + 8 * cloud.scale, 36 * cloud.scale, 15 * cloud.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills.
    ctx.fillStyle = '#a8d8a0';
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.quadraticCurveTo(220, FIELD.groundY - 130, 480, FIELD.groundY);
    ctx.quadraticCurveTo(760, FIELD.groundY - 100, 1020, FIELD.groundY);
    ctx.quadraticCurveTo(1180, FIELD.groundY - 60, 1280, FIELD.groundY);
    ctx.lineTo(1280, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround() {
    ctx.fillStyle = '#8a6b48';
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = '#6fbf5a';
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 14);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let x = 0; x < FIELD.width; x += 64) {
      ctx.fillRect(x, FIELD.groundY + 22, 30, 4);
    }
  }

  function drawSkyLine(world) {
    ctx.save();
    ctx.setLineDash([14, 10]);
    ctx.strokeStyle = world.skyReached ? '#2fae4e' : '#e05252';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, SKY_LINE_Y);
    ctx.lineTo(FIELD.width, SKY_LINE_Y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = world.skyReached ? '#2fae4e' : '#e05252';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(world.skyReached ? '★ SKY LINE — REACHED!' : '— SKY LINE: build up here! —', 16, SKY_LINE_Y - 10);
    ctx.restore();
  }

  function drawBodyShadow(body) {
    const bounds = body.kind === 'circle' ? body.r : Math.max(body.w, body.h) / 2;
    const groundGap = FIELD.groundY - (body.y + bounds);
    if (groundGap > 260) return;
    const alpha = Math.max(0.05, 0.22 - groundGap / 1400);
    ctx.fillStyle = `rgba(20, 40, 20, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(body.x, FIELD.groundY + 4, bounds * 0.9, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBody(body) {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    ctx.fillStyle = body.color;
    ctx.strokeStyle = body.edge;
    ctx.lineWidth = 2.5;
    if (body.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, body.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Spokes, so spin reads on screen.
      ctx.strokeStyle = body.edge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(body.r * 0.85, 0);
      ctx.moveTo(0, 0);
      ctx.lineTo(-body.r * 0.6, body.r * 0.6);
      ctx.moveTo(0, 0);
      ctx.lineTo(-body.r * 0.6, -body.r * 0.6);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.arc(-body.r * 0.3, -body.r * 0.35, body.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const hw = body.w / 2;
      const hh = body.h / 2;
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, body.w, body.h, 4);
      ctx.fill();
      ctx.stroke();
      if (body.material === 'wood') {
        // Grain lines along the plank.
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.lineWidth = 1.5;
        for (let i = -1; i <= 1; i += 1) {
          ctx.beginPath();
          ctx.moveTo(-hw + 8, (i * hh) / 2);
          ctx.lineTo(hw - 8, (i * hh) / 2);
          ctx.stroke();
        }
      } else if (body.material === 'steel') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.fillRect(-hw + 4, -hh + 4, body.w - 8, 5);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.beginPath();
        ctx.arc(-hw + 10, -hh + 10, 3, 0, Math.PI * 2);
        ctx.arc(hw - 10, hh - 10, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (body.material === 'glass') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.moveTo(-hw + 6, hh - 6);
        ctx.lineTo(-hw + 22, -hh + 6);
        ctx.lineTo(-hw + 34, -hh + 6);
        ctx.lineTo(-hw + 18, hh - 6);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawFloaters(world) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px system-ui, sans-serif';
    for (const f of world.floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawBanner(world) {
    if (!world.banner) return;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 40, 20, 0.75)';
    const w = 560;
    ctx.beginPath();
    ctx.roundRect((FIELD.width - w) / 2, 90, w, 64, 12);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.banner, FIELD.width / 2, 130);
    ctx.restore();
  }

  function drawDragLine(drag) {
    if (!drag || !drag.body) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(30, 90, 160, 0.7)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(drag.body.x, drag.body.y);
    ctx.lineTo(drag.x, drag.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(30, 90, 160, 0.85)';
    ctx.beginPath();
    ctx.arc(drag.x, drag.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawWindArrow(wind) {
    if (!wind || wind.active !== true) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(40, 120, 200, 0.8)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(wind.x1, wind.y1);
    ctx.lineTo(wind.x2, wind.y2);
    ctx.stroke();
    const angle = Math.atan2(wind.y2 - wind.y1, wind.x2 - wind.x1);
    ctx.fillStyle = 'rgba(40, 120, 200, 0.8)';
    ctx.beginPath();
    ctx.moveTo(wind.x2, wind.y2);
    ctx.lineTo(wind.x2 - 18 * Math.cos(angle - 0.4), wind.y2 - 18 * Math.sin(angle - 0.4));
    ctx.lineTo(wind.x2 - 18 * Math.cos(angle + 0.4), wind.y2 - 18 * Math.sin(angle + 0.4));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawTitle() {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 35, 55, 0.55)';
    ctx.beginPath();
    ctx.roundRect(300, 250, 680, 240, 18);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('TUMBLEWORKS', FIELD.width / 2, 330);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8ff';
    ctx.fillText('A physics sandbox — build it up, knock it down.', FIELD.width / 2, 372);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffd94d';
    ctx.fillText('Click a tool, drop parts, drag to throw — Space to start', FIELD.width / 2, 420);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#e8f4fb';
    ctx.fillText('Reach the red SKY LINE with your tower. Bombs optional.', FIELD.width / 2, 452);
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 35, 55, 0.5)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P or Space to keep playing', FIELD.width / 2, FIELD.height / 2 + 36);
    ctx.restore();
  }

  return {
    resize,
    draw(world, screen, drag, wind) {
      resize();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const shakeX = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
      const shakeY = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
      ctx.setTransform(scale, 0, 0, scale, offsetX + shakeX * scale, offsetY + shakeY * scale);
      drawSky(world);
      drawGround();
      drawSkyLine(world);
      for (const body of world.bodies) drawBodyShadow(body);
      for (const body of world.bodies) drawBody(body);
      drawParticles(world);
      drawFloaters(world);
      drawDragLine(drag);
      drawWindArrow(wind);
      drawBanner(world);
      if (screen === 'title') drawTitle();
      else if (screen === 'paused') drawPaused();
    },
  };
}
