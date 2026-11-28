import { WATER_Y, ISLAND_TOP } from '../core/level.js';

const W = 720, H = 405;      // resolucion interna; se escala al lienzo
const VY0 = 172;              // altura del mundo que queda en el borde superior
const WS = WATER_Y - VY0;     // linea del agua en pantalla

// Dibuja el mundo. El mundo sobre el agua se pinta en una capa aparte y esa
// capa se refleja debajo de la linea del agua. La calidad decide la resolucion
// del reflejo: completa, la mitad, o ninguno (agua plana).
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.out = canvas.getContext('2d');
    this.frame = document.createElement('canvas');
    this.frame.width = W; this.frame.height = H;
    this.ctx = this.frame.getContext('2d');
    this.layer = document.createElement('canvas');
    this.layer.width = W; this.layer.height = WS;
    this.lctx = this.layer.getContext('2d');
    this.half = document.createElement('canvas');
    this.half.width = W / 2; this.half.height = WS / 2;
    this.stars = Array.from({ length: 90 }, (_, i) => ({ x: (i * 197) % 2000, y: (i * 89) % 170, r: (i % 3) * 0.5 + 0.6, t: i * 0.7 }));
    this.cam = 0;
    this.clock = 0;
  }

  draw(game, quality, dt = 1 / 60) {
    this.clock += dt;
    const { ctx, lctx } = this;
    const p = game.player;
    const target = Math.max(0, Math.min(game.level.width - W, p.x - W * 0.36));
    this.cam += (target - this.cam) * 0.12;
    const cam = Math.round(this.cam);
    const lit = game.engineLight.enabled;
    const glow = lit ? 0.55 + game.torch.resin / 220 : 0;

    // Capa sobre el agua.
    lctx.clearRect(0, 0, W, WS);
    this.sky(lctx, cam);
    lctx.save(); lctx.translate(-cam, -VY0);
    this.islands(lctx, game);
    this.apachetas(lctx, game);
    this.yaretas(lctx, game);
    this.slabs(lctx, game, 0.35);
    this.goal(lctx, game);
    this.wara(lctx, p, game.fsm.current.name, lit);
    this.embers(lctx, game, quality.particles);
    lctx.restore();
    if (lit) this.torchLight(lctx, p.x + p.w / 2 - cam, p.y + 6 - VY0, glow);

    ctx.drawImage(this.layer, 0, 0);

    // Agua y reflejo.
    const wg = ctx.createLinearGradient(0, WS, 0, H);
    wg.addColorStop(0, '#0d1830'); wg.addColorStop(1, '#050913');
    ctx.fillStyle = wg; ctx.fillRect(0, WS, W, H - WS);
    if (quality.reflection > 0) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.translate(0, WS * 2); ctx.scale(1, -1);
      if (quality.reflection < 1) {
        const h = this.half.getContext('2d');
        h.clearRect(0, 0, W / 2, WS / 2);
        h.drawImage(this.layer, 0, 0, W / 2, WS / 2);
        ctx.drawImage(this.half, 0, 0, W, WS);
      } else ctx.drawImage(this.layer, 0, 0);
      ctx.restore();
      // En el reflejo las losas se ven nitidas: ahi es donde "existen".
      ctx.save(); ctx.translate(0, WS * 2); ctx.scale(1, -1); ctx.translate(-cam, -VY0);
      this.slabs(ctx, game, 1);
      ctx.restore();
    }
    // Brillo del agua y ondas.
    ctx.fillStyle = 'rgba(180,200,255,0.08)';
    for (let i = 0; i < 14; i++) {
      const x = ((i * 137 - cam * 0.6 + this.clock * 12) % (W + 80)) - 40;
      ctx.fillRect(x, WS + 8 + (i % 5) * 22, 40 + (i % 3) * 16, 1);
    }
    ctx.strokeStyle = 'rgba(220,230,255,0.5)';
    for (const r of game.ripples.active) {
      ctx.globalAlpha = Math.max(0, r.life);
      ctx.beginPath(); ctx.ellipse(r.x - cam, WS + 4, r.r * 2, r.r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(0, WS, W, 1);
    if (!lit) { ctx.fillStyle = 'rgba(2,4,12,0.28)'; ctx.fillRect(0, 0, W, H); }
    this.out.imageSmoothingEnabled = false;
    this.out.drawImage(this.frame, 0, 0, this.canvas.width, this.canvas.height);
  }

  sky(c, cam) {
    const g = c.createLinearGradient(0, 0, 0, WS);
    g.addColorStop(0, '#050816'); g.addColorStop(0.7, '#172347'); g.addColorStop(1, '#2c3460');
    c.fillStyle = g; c.fillRect(0, 0, W, WS);
    for (const s of this.stars) {
      const x = ((s.x - cam * 0.08) % 2000 + 2000) % 2000;
      if (x > W) continue;
      c.globalAlpha = 0.5 + 0.5 * Math.sin(this.clock * 1.5 + s.t);
      c.fillStyle = '#e8ecff'; c.fillRect(x, s.y, s.r, s.r);
    }
    c.globalAlpha = 1;
    c.fillStyle = '#121a35';
    c.beginPath(); c.moveTo(0, WS);
    for (let x = 0; x <= W; x += 30) {
      const wx = x + cam * 0.25;
      c.lineTo(x, WS - 30 - 22 * Math.abs(Math.sin(wx / 210)) - 12 * Math.abs(Math.sin(wx / 77)));
    }
    c.lineTo(W, WS); c.fill();
  }

  islands(c, game) {
    for (const i of game.level.islands) {
      c.fillStyle = '#d9dbe4'; c.fillRect(i.x, ISLAND_TOP, i.w, WATER_Y - ISLAND_TOP);
      c.fillStyle = '#eef0f6'; c.fillRect(i.x, ISLAND_TOP, i.w, 2);
      c.strokeStyle = 'rgba(120,130,160,0.45)'; c.beginPath();
      for (let x = i.x + 14; x < i.x + i.w - 6; x += 22) { c.moveTo(x, ISLAND_TOP + 2); c.lineTo(x + 6, WATER_Y); }
      c.stroke();
    }
  }

  slabs(c, game, strength) {
    for (const s of game.slabs) {
      if (s.reveal <= 0.01) continue;
      c.globalAlpha = s.reveal * strength;
      c.fillStyle = s.kind === 'monolith' ? '#f4c46a' : s.kind === 'step' ? '#9fd8ff' : '#c9e7ff';
      c.fillRect(s.x, s.y, s.w, s.h);
      c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(s.x, s.y, s.w, 2);
      if (s.kind === 'step') { c.strokeStyle = 'rgba(20,40,80,0.6)'; c.strokeRect(s.x + s.w / 2 - 6, s.y + 3, 12, 8); }
    }
    c.globalAlpha = 1;
  }

  apachetas(c, game) {
    game.level.apachetas.forEach((a, i) => {
      const on = i <= game.checkpoint;
      const sizes = [16, 13, 10, 7];
      let y = ISLAND_TOP;
      sizes.forEach((s, k) => { c.fillStyle = k % 2 ? '#8b8f9c' : '#a7abb8'; c.fillRect(a.x - s / 2, y - 7, s, 7); y -= 7; });
      if (on) { c.fillStyle = 'rgba(255,190,90,0.9)'; c.fillRect(a.x - 2, y - 6, 4, 6); }
    });
  }

  yaretas(c, game) {
    game.level.yaretas.forEach((y, i) => {
      if (game.taken.has(i)) return;
      c.fillStyle = '#4f8a3a'; c.beginPath(); c.ellipse(y.x, ISLAND_TOP - 6, 14, 8, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#8bd06a';
      for (let k = -2; k <= 2; k++) c.fillRect(y.x + k * 5, ISLAND_TOP - 12 + Math.abs(k) * 2, 2, 2);
    });
  }

  goal(c, game) {
    const x = game.level.goal.x;
    c.fillStyle = 'rgba(255,220,140,0.15)'; c.fillRect(x - 30, VY0, 60, ISLAND_TOP - VY0);
    c.fillStyle = '#f6d38a'; c.fillRect(x - 3, ISLAND_TOP - 70, 6, 70);
  }

  wara(c, p, state, lit) {
    const x = Math.round(p.x), y = Math.round(p.y), f = p.facing;
    const step = state === 'Walk' ? Math.sin(this.clock * 14) * 3 : 0;
    c.fillStyle = '#3b2a22'; c.fillRect(x + 4, y + 26, 4, 8 + step); c.fillRect(x + 10, y + 26, 4, 8 - step);
    c.fillStyle = '#7b2d6b'; c.fillRect(x + 1, y + 18, 16, 10);
    c.fillStyle = '#c7382f'; c.fillRect(x, y + 9, 18, 11);
    c.fillStyle = '#e7a33c'; c.fillRect(x, y + 14, 18, 2);
    c.fillStyle = '#8a5a3c'; c.fillRect(x + 4, y, 10, 10);
    c.fillStyle = '#1d1512'; c.fillRect(x + 3, y - 1, 12, 4); c.fillRect(f > 0 ? x + 2 : x + 14, y + 2, 2, 14);
    const hx = f > 0 ? x + 18 : x - 3;
    c.fillStyle = '#5a3a24'; c.fillRect(hx, y + 2, 3, 14);
    if (lit) { c.fillStyle = '#ffd27a'; c.fillRect(hx - 1, y - 3, 5, 5); }
  }

  embers(c, game, amount) {
    const list = game.embers.active;
    const step = amount >= 1 ? 1 : Math.round(1 / Math.max(amount, 0.01));
    for (let i = 0; i < list.length; i += step) {
      const e = list[i];
      c.globalAlpha = Math.max(0, Math.min(1, e.life));
      c.fillStyle = '#ffb347'; c.fillRect(e.x, e.y, 2, 2);
    }
    c.globalAlpha = 1;
  }

  torchLight(c, x, y, k) {
    const g = c.createRadialGradient(x, y, 4, x, y, 220 * k);
    g.addColorStop(0, 'rgba(255,200,120,0.35)'); g.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = g; c.fillRect(x - 260, y - 260, 520, 520);
  }
}
