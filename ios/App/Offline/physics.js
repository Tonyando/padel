// Metres and seconds. Positive Z is the near pair. The ball origin is its centre.
(() => {
  'use strict';
  const R = 0.0328, X = 5 - R, Z = 10 - R, K = .19, EPS = 1e-8;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const net = x => .88 + .04 * (x / 5) ** 2;
  // Horizontal linear drag has an analytic inverse, so impact times and
  // first-bounce placement do not depend on frame rate or simulation speed.
  const travel = t => -Math.expm1(-K * t) / K;
  const timeFor = d => d < 0 || K * d >= 1 ? Infinity : -Math.log1p(-K * d) / K;
  // minimum speed, maximum speed, effective vertical spin acceleration, net clearance
  const shots = {
    serve: [9, 21, -.45, .16],
    drive: [10, 26, 2.2, .24],
    slice: [8, 21, -1.05, .18],
    lob: [7, 13, .5, 1.5],
    volley: [9, 24, -.35, .15],
    bandeja: [12, 27, -1.35, .23],
    smash: [17, 42, 2.7, .12]
  };
  function launch(b, side, targetX, targetZ, kind = 'drive', power = .5, arc = 0) {
    const [min, max, baseSpin, margin] = shots[kind] || shots.drive;
    const profile = kind === 'serve' ? clamp(arc, -1, 1) : 0;
    const spin = baseSpin + 2.7 * profile;
    const strength = clamp(power, 0, 1);
    const dx = targetX - b.x, dz = targetZ - b.z;
    const d = Math.hypot(dx, dz);
    const y = b.y = Math.max(b.y, R);
    const g = 9.81 + spin;
    let t = Math.max(.18, timeFor(Math.min(4, d / (min + (max - min) * strength))));
    if (profile) t *= 1 + .14 * profile;
    if (kind === 'lob') {
      const apex = Math.max(y + .65, 6.4 - 2 * strength);
      t = Math.sqrt(2 * (apex - y) / g) + Math.sqrt(2 * (apex - R) / g);
    }
    // Keep the intended landing point. When a low, powerful drive cannot clear
    // the tape, lengthen flight time instead of teleporting the ball over it.
    const fraction = -b.z / dz;
    const vertical = duration => (R - y) / duration + .5 * g * duration;
    if (fraction > 0 && fraction < 1) {
      const needed = net(b.x + dx * fraction) + R + margin + profile * .11;
      const clears = duration => {
        const n = timeFor(travel(duration) * fraction);
        return y + vertical(duration) * n - .5 * g * n * n >= needed;
      };
      if (!clears(t) && t < 2.2) {
        let lo = t, hi = 2.2;
        for (let i = 0; i < 16; i++) {
          const mid = (lo + hi) / 2;
          if (clears(mid)) hi = mid;
          else lo = mid;
        }
        t = hi;
      }
    }
    const range = travel(t);
    Object.assign(b, {
      vx: dx / range, vy: vertical(t), vz: dz / range,
      side, spin, bounces: 0, serve: kind === 'serve',
      box: Math.sign(targetX) || -Math.sign(b.x) || 1,
      netCord: false, crossed: false
    });
    return b;
  }

  function step(b, dt) {
    b.bounces ??= 0;
    b.spin ??= 0;
    const miss = reason => b.serve && b.bounces === 0
      ? { winner: -b.side, reason, fault: true }
      : { winner: -b.side, reason };
    const fault = reason => ({winner: -b.side, reason, fault: true});
    const win = reason => ({winner: b.side, reason});
    // Process contacts in time order. Recompute the remainder after every
    // collision, including two panels in a corner during the same frame.
    while (dt > EPS) {
      const g = 9.81 + clamp(b.spin, -4, 6);
      const floor = (b.vy + Math.sqrt(b.vy * b.vy + 2 * g * Math.max(0, b.y - R))) / g;
      const wallTime = (pos, v, limit) => !v ? Infinity :
        timeFor(Math.max(0, (limit - Math.sign(v) * pos) / Math.abs(v)));
      const sideTime = wallTime(b.x, b.vx, X);
      const endTime = wallTime(b.z, b.vz, Z);
      const netTime = b.z * b.vz < 0 ? timeFor(-b.z / b.vz) : Infinity;
      const impact = Math.min(floor, sideTime, endTime, netTime);
      const t = Math.min(impact, dt);
      const distance = travel(t);
      b.x += b.vx * distance;
      b.z += b.vz * distance;
      b.y += b.vy * t - .5 * g * t * t;
      b.vx *= 1 - K * distance;
      b.vz *= 1 - K * distance;
      b.vy -= g * t;
      dt -= t;
      if (impact > t) break;

      // FIP 14.i: a simultaneous floor/wall contact is a fair bounce.
      if (floor <= impact + EPS) {
        b.y = R;
        if (b.bounces) {
          b.bounces++;
          return win('Второй отскок');
        }
        if (b.side * b.z >= 0) return miss('Мяч на своей половине');
        if (b.serve && (Math.abs(b.z) > 6.95 + .025 || b.box * b.x < -.025))
          return fault('Подача вне квадрата');
        b.bounces = 1;
        // A net serve must be replayed unless the next hit is the fence.
        // Trace just the free flight on a copy, with let handling disabled.
        if (b.serve && b.netCord) {
          rebound(b);
          const probe = {...b, netCord: false};
          const next = step(probe, 5);
          if (next?.fault) return next;
          return {winner: -b.side, let: true, reason: 'Повтор подачи'};
        }
        rebound(b);
      } else if (impact === netTime) {
        b.z = 0;
        const h = net(b.x);
        if (b.y < h - R) {
          if (b.bounces) {
            // A legal shot may come back off the rear glass into the net.
            b.vz *= -.1;
            b.vy = Math.min(0, b.vy * .35);
            b.vx *= .5;
          } else return miss('Мяч в сетке');
        } else {
          if (b.y <= h + R) {
            b.netCord = true;
            b.y = h + R;
            b.vz *= .68;
            b.vx *= .8;
            b.vy = Math.max(.35, b.vy * .3);
          }
          b.crossed = true;
        }
      } else {
        const lateral = impact === sideTime;
        const depth = Math.abs(b.z);
        const height = lateral && depth < 8 ? 3 : 4;
        if (b.y - R > height)
          return b.bounces ? win('Мяч вышел после отскока') : miss('Аут');
        const wire = b.y > 3 || (lateral && depth < 6);
        if (!b.bounces && (b.z * b.side < 0 || b.crossed))
          return miss(wire ? 'Сразу в решётку' : 'Сразу в стекло');
        if (b.serve && (!b.bounces || wire)) return fault(wire ? 'Подача в решётку' : 'Подача в стекло');
        if (!b.bounces && wire) return miss('Своя решётка');
        const axis = lateral ? 'vx' : 'vz', along = lateral ? 'vz' : 'vx';
        const speed = Math.abs(b[axis]);
        // Stable variations on the wire, tied to the position of the impact.
        const ripple = wire ? Math.sin(2 * Math.PI * (b.y + (lateral ? b.z : b.x)) / .06) : 0;
        b[axis] *= wire ? -(.45 + .09 * ripple) : -.76;
        b[along] *= wire ? .72 : .94;
        b.vy = b.vy * (wire ? .68 : .93) + speed * (.1 * ripple - .025 * b.spin);
        b.spin *= .46;
        if (lateral) b.x = Math.sign(b.x) * (X - EPS);
        else b.z = Math.sign(b.z) * (Z - EPS);
      }
    }
    return null;
  }

  function rebound(b) {
    const retention = clamp(.78 + b.spin * .034, .59, .93);
    b.vx *= retention;
    b.vz *= retention;
    b.vy *= -clamp(.689 + b.spin * .028, .52, .78);
    b.spin *= .55;
  }
  globalThis.PadelPhysics = {step, launch};
})();
