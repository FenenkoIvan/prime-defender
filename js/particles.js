// Частинки та зоряний фон на canvas.
const Particles = (function () {
  'use strict';

  let particles = [];
  let stars = [];
  let W = 0, H = 0;

  function resize(w, h) {
    W = w;
    H = h;
    // 3 шари зірок з паралаксом
    stars = [];
    const count = Math.min(140, Math.floor((w * h) / 9000));
    for (let i = 0; i < count; i++) {
      const layer = i % 3;
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.6 + layer * 0.7 + Math.random() * 0.6,
        speed: 6 + layer * 14,
        alpha: 0.25 + layer * 0.25,
        twinkle: Math.random() * Math.PI * 2
      });
    }
  }

  function spawn(p) {
    particles.push(p);
  }

  // вибух: дрібні трикутні уламки + спалах
  function spawnExplosion(x, y, color, n) {
    for (let i = 0; i < (n || 26); i++) {
      const ang = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 260;
      spawn({
        type: 'shard',
        x: x, y: y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        size: 3 + Math.random() * 8,
        life: 0, maxLife: 0.6 + Math.random() * 0.5,
        color: color
      });
    }
    spawn({ type: 'flash', x: x, y: y, size: 10, life: 0, maxLife: 0.22, color: '#ffffff' });
  }

  // два великі уламки-камінці з числами-множниками (виглядають як шматки астероїда)
  function spawnFactorShards(x, y, a, b) {
    [[a, -1], [b, 1]].forEach(function (pair) {
      const shape = [];
      for (let i = 0; i < 8; i++) shape.push(0.8 + Math.random() * 0.35);
      spawn({
        type: 'factor',
        x: x, y: y,
        vx: pair[1] * (90 + Math.random() * 60),
        vy: -150 - Math.random() * 60,
        rot: Math.random() * 0.6 - 0.3,
        vrot: pair[1] * 1.2,
        size: 20 + String(pair[0]).length * 5,
        life: 0, maxLife: 1.35,
        color: '#ffffff',
        text: String(pair[0]),
        shape: shape
      });
    });
  }

  // спливаючі очки «+30»: менші, іншим шрифтом і з затримкою,
  // щоб не плутались з уламками-множниками
  function spawnScore(x, y, text, color) {
    spawn({
      type: 'score',
      x: x, y: y - 26,
      vx: 0, vy: -85,
      size: 17,
      life: 0, maxLife: 1.0,
      delay: 0.28,
      color: color,
      text: text
    });
  }

  // іскри при спійманому кристалі
  function spawnSparks(x, y, color) {
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 140;
      spawn({
        type: 'spark',
        x: x, y: y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 40,
        size: 1.5 + Math.random() * 2.5,
        life: 0, maxLife: 0.5 + Math.random() * 0.4,
        color: color
      });
    }
    spawn({ type: 'ring', x: x, y: y, size: 6, life: 0, maxLife: 0.45, color: color });
  }

  function update(dt) {
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.y += s.speed * dt;
      s.twinkle += dt * 2;
      if (s.y > H + 2) { s.y = -2; s.x = Math.random() * W; }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.life += dt;
      if (p.life >= p.maxLife) { particles.splice(i, 1); continue; }
      if (p.vx !== undefined) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.type === 'shard' || p.type === 'factor') p.vy += 220 * dt; // гравітація
        if (p.vrot) p.rot += p.vrot * dt;
      }
    }
  }

  function draw(ctx) {
    // зірки
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = 0.7 + 0.3 * Math.sin(s.twinkle);
      ctx.globalAlpha = s.alpha * tw;
      ctx.fillStyle = '#e8ecff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (p.delay > 0) continue;
      const t = p.life / p.maxLife;
      const fade = 1 - t;
      ctx.save();
      ctx.globalAlpha = fade;
      if (p.type === 'shard') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(-p.size, p.size * 0.6);
        ctx.lineTo(0, -p.size);
        ctx.lineTo(p.size, p.size * 0.5);
        ctx.closePath();
        ctx.fill();
      } else if (p.type === 'factor') {
        // камінець-уламок у стилі астероїда, число всередині
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        for (let k = 0; k < p.shape.length; k++) {
          const ang = (k / p.shape.length) * Math.PI * 2;
          const rr = p.size * p.shape[k];
          const px = Math.cos(ang) * rr;
          const py = Math.sin(ang) * rr;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        const rockGrad = ctx.createRadialGradient(-p.size * 0.3, -p.size * 0.3, p.size * 0.2, 0, 0, p.size * 1.1);
        rockGrad.addColorStop(0, '#7d84ad');
        rockGrad.addColorStop(1, '#3c4067');
        ctx.fillStyle = rockGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 210, 79, 0.8)';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#ffd24f';
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.rotate(-p.rot); // число тримаємо рівно
        const ffs = p.size * 0.85;
        ctx.font = '700 ' + ffs + 'px Unbounded, "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = Math.max(2, ffs * 0.14);
        ctx.strokeStyle = 'rgba(8, 10, 26, 0.9)';
        ctx.strokeText(p.text, 0, 0);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, 0, 0);
      } else if (p.type === 'score') {
        ctx.font = '700 ' + p.size + 'px Rubik, "Helvetica Neue", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      } else if (p.type === 'spark') {
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * fade, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * fade;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size + t * 70, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.type === 'flash') {
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size + t * 120);
        grad.addColorStop(0, 'rgba(255,255,255,' + (0.9 * fade) + ')');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size + t * 120, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function reset() {
    particles = [];
  }

  return {
    resize: resize,
    update: update,
    draw: draw,
    reset: reset,
    spawnExplosion: spawnExplosion,
    spawnFactorShards: spawnFactorShards,
    spawnSparks: spawnSparks,
    spawnScore: spawnScore
  };
})();
