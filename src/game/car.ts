import { groundAt, touch, type Arena } from './arena';
import type { SimEvent } from './events';
import { DT, approach, clamp, lerp, wrapAngle } from './math';
import type { CarSpec, Handling, HandlingTicks, Tuning } from './tuning';

// One car, one tick. The numbered steps match section 4.2 of design/systems/car-handling.md.
// yaw 0 faces +z and grows to the right. u is speed along the car, w is speed across it.

export interface CarInput {
  /** -1..1: gas, or brake and reverse. */
  throttle: number;
  /** -1..1: positive turns right. */
  steer: number;
  drift: boolean;
  /** Where the turret should point, in world space, radians. */
  aimYaw: number;
  aimPitch: number;
  /** True only on the tick the key goes down. */
  unstick: boolean;
}

/** Plain data only: it must survive JSON. Every `...Time`, `...Wait` and `charge` counts whole ticks. */
export interface CarState {
  id: number;
  /** Index into `tuning.cars`. */
  model: number;
  alive: boolean;

  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  aimYaw: number;
  aimPitch: number;

  steer: number;
  grip: number;
  grounded: boolean;
  airTime: number;

  drifting: boolean;
  charge: number;
  boostTime: number;
  boostWait: number;

  // Set by skills from milestone 2 on. These are the resting values: 1, 1, 0, false, false, 0.
  speedBuff: number;
  skillSteer: number;
  slow: number;
  invert: boolean;
  ghost: boolean;
  rootTime: number;
  /** Also set by hard bumps. */
  slipTime: number;

  /** Ticks left standing still before `R` moves the car. 0 when `R` was not pressed. */
  unstickTime: number;
  unstickWait: number;
  /** Goes up every time the car is put somewhere else, so the view jumps instead of sliding. */
  teleports: number;
}

export function createCar(id: number, model: number, tuning: Tuning, x = 0, z = 0, yaw = 0): CarState {
  return {
    id, model, alive: true,
    x, y: 0, z, vx: 0, vy: 0, vz: 0, yaw, aimYaw: yaw, aimPitch: 0,
    steer: 0, grip: tuning.cars[model].classGrip, grounded: true, airTime: 0,
    drifting: false, charge: 0, boostTime: 0, boostWait: 0,
    speedBuff: 1, skillSteer: 1, slow: 0, invert: false, ghost: false, rootTime: 0, slipTime: 0,
    unstickTime: 0, unstickWait: 0, teleports: 0,
  };
}

export const neutralInput = (aimYaw = 0, aimPitch = 0): CarInput => ({
  throttle: 0, steer: 0, drift: false, aimYaw, aimPitch, unstick: false,
});

const axis = (v: number): number => (Number.isNaN(Number(v)) ? 0 : clamp(Number(v), -1, 1));
const angle = (v: number): number => Math.atan2(Math.sin(v), Math.cos(v)) || 0;

/** Inputs come over the network later, so never trust them. */
export const sanitizeInput = (i: CarInput): CarInput => ({
  throttle: axis(i.throttle),
  steer: axis(i.steer),
  drift: i.drift === true,
  aimYaw: angle(i.aimYaw),
  aimPitch: angle(i.aimPitch),
  unstick: i.unstick === true,
});

export const groundSpeed = (c: CarState): number => Math.hypot(c.vx, c.vz);

/** Change the kind of car in place. Keeps position and speed, drops the drift. */
export function setModel(c: CarState, model: number, tuning: Tuning): void {
  c.model = model;
  c.grip = tuning.cars[model].classGrip;
  c.drifting = false;
  c.charge = 0;
  c.boostTime = 0;
  c.boostWait = 0;
}

export function stepCar(c: CarState, input: CarInput, arena: Arena, tuning: Tuning, events: SimEvent[]): void {
  const h = tuning.handling;
  const ticks = tuning.ticks;
  const spec = tuning.cars[c.model];
  c.aimYaw = input.aimYaw;
  c.aimPitch = input.aimPitch;

  // 1. Input
  let { throttle, steer: steerIn, drift } = input;
  if (c.invert) {
    throttle = -throttle;
    steerIn = -steerIn;
  }
  if (c.rootTime > 0) {
    throttle = 0;
    steerIn = 0;
    drift = false;
  }
  const returning = Math.abs(steerIn) < Math.abs(c.steer) || Math.sign(steerIn) !== Math.sign(c.steer);
  c.steer = approach(c.steer, steerIn, DT / (returning ? h.steerOutTime : h.steerInTime));

  // 2. Top speed right now
  const boost = c.boostTime > 0 ? h.boostMultiplier : 1;
  let vmax = spec.topSpeed * Math.max(Math.max(c.speedBuff, boost) * (1 - c.slow), h.minSpeedMultiplier);
  if (c.rootTime > 0) vmax = 0;

  if (c.grounded || c.airTime < ticks.coyote) {
    driveOnGround(c, spec, throttle, drift, vmax, h, ticks, events);
  } else {
    const turn = lerp(spec.turnLow, spec.turnHigh, clamp(groundSpeed(c) / spec.topSpeed, 0, 1));
    c.yaw += c.steer * turn * h.airYawMultiplier * DT;
  }

  // 8. Slopes pull the car down, then the hard limit on speed
  if (c.grounded && c.rootTime === 0) {
    const slope = groundAt(arena, c.x, c.z, c.y, h.stepUpHeight);
    c.vx -= arena.gravity * h.slopePull * slope.gx * DT;
    c.vz -= arena.gravity * h.slopePull * slope.gz * DT;
  }
  const speed = groundSpeed(c);
  if (speed > h.hardSpeedLimit) {
    c.vx *= h.hardSpeedLimit / speed;
    c.vz *= h.hardSpeedLimit / speed;
  }

  // 9 and 10
  moveAndLand(c, arena, h, ticks, events);
  hitStatics(c, spec, arena, h, events);

  if (c.boostTime > 0) c.boostTime--;
  if (c.boostWait > 0) c.boostWait--;
  if (c.slipTime > 0) c.slipTime--;
  if (c.rootTime > 0) c.rootTime--;
}

/** Steps 3 to 7: everything that needs the wheels on the ground. */
function driveOnGround(
  c: CarState, spec: CarSpec, throttle: number, drift: boolean, vmax: number,
  h: Handling, ticks: HandlingTicks, events: SimEvent[],
): void {
  // 3. Split the velocity
  let fx = Math.sin(c.yaw);
  let fz = Math.cos(c.yaw);
  let u = c.vx * fx + c.vz * fz;
  let w = c.vx * fz - c.vz * fx;
  const speed = Math.hypot(u, w);
  const slipping = c.slipTime > 0;

  // 4. Drift
  if (!c.drifting && drift && !slipping && Math.abs(c.steer) > h.driftSteerThreshold && u > h.driftMinSpeed) {
    c.drifting = true;
    c.charge = 0;
  }
  if (c.drifting) {
    if (c.boostWait === 0 && Math.abs(Math.atan2(w, u)) > h.driftChargeAngle) c.charge++;
    if (!drift || u < h.driftExitSpeed) {
      if (!drift && c.charge >= ticks.driftCharge) {
        c.boostTime = ticks.boost;
        c.boostWait = ticks.boostCooldown;
        events.push({ type: 'boost', car: c.id });
      }
      c.drifting = false;
      c.charge = 0;
    }
  }

  // 5. Turn the nose
  let rate = lerp(spec.turnLow, spec.turnHigh, clamp(speed / spec.topSpeed, 0, 1)) * Math.min(1, speed / h.pivotSpeed);
  if (c.drifting) rate *= h.driftYawMultiplier;
  if (slipping) rate *= h.slipSteer;
  c.yaw += c.steer * rate * c.skillSteer * (u < -h.reverseThreshold ? -1 : 1) * DT;
  fx = Math.sin(c.yaw);
  fz = Math.cos(c.yaw);
  u = c.vx * fx + c.vz * fz;
  w = c.vx * fz - c.vz * fx;

  // 6. Engine and brakes
  const accel =
    spec.accel *
    (c.speedBuff > 1 ? h.skillAccel : 1) *
    (c.boostTime > 0 ? h.boostAccelMultiplier : 1) *
    (slipping ? h.slipThrottle : 1);
  const total = Math.hypot(u, w);
  const reverseMax = vmax * h.reverseSpeedFraction;
  if (drift && !c.drifting && Math.abs(c.steer) <= h.driftSteerThreshold) {
    u = approach(u, 0, h.handbrakeDecel * DT);
  } else if (throttle > 0 && u < 0) {
    u = Math.min(0, u + spec.brake * throttle * DT);
  } else if (throttle > 0 && total < vmax + 0.01) {
    // The 0.01 matters: a drifting car sits exactly at vmax, and a strict test would branch on rounding errors.
    u = Math.min(vmax, u + accel * throttle * (1 - h.accelFade * (total / vmax) ** 2) * DT);
  } else if (throttle < 0 && u > h.reverseThreshold) {
    u = Math.max(0, u + spec.brake * throttle * DT);
  } else if (throttle < 0 && u > -reverseMax) {
    u = Math.max(-reverseMax, u + accel * h.reverseAccelFraction * throttle * DT);
  } else if (throttle === 0) {
    u = approach(u, 0, h.coastDecel * DT);
  }
  if (c.rootTime > 0) {
    const v = Math.hypot(u, w);
    const k = v > 0 ? Math.max(0, v - h.rootDecel * DT) / v : 0;
    u *= k;
    w *= k;
  }

  // 7. Sideways grip. A drift gets part of the speed it scrubs off back.
  const target = slipping ? h.slipGrip : c.drifting ? h.driftGrip : spec.classGrip;
  const recover = ((spec.classGrip - h.driftGrip) / h.gripRecoverTime) * DT;
  c.grip = target < c.grip ? target : approach(c.grip, target, recover);
  const before = Math.hypot(u, w);
  w *= Math.exp(-c.grip * DT);
  if (c.drifting && u > 0) u += (before - Math.hypot(u, w)) * h.driftSpeedKeep;
  const after = Math.hypot(u, w);
  if (after > vmax) {
    const k = Math.max(vmax, after - h.overspeedDecel * DT) / after;
    u *= k;
    w *= k;
  }

  c.vx = fx * u + fz * w;
  c.vz = fz * u - fx * w;
}

/** Step 9: move, then look at the ground under one point, the centre of the car. */
function moveAndLand(c: CarState, arena: Arena, h: Handling, ticks: HandlingTicks, events: SimEvent[]): void {
  c.x += c.vx * DT;
  c.z += c.vz * DT;
  const ground = groundAt(arena, c.x, c.z, c.y, h.stepUpHeight);
  const falling = Math.max(-h.terminalFallSpeed, c.vy - arena.gravity * DT);
  const following = ground.gx * c.vx + ground.gz * c.vz;

  if (c.grounded) {
    if (c.y - ground.y > h.stepUpHeight || falling > following + h.launchMargin) {
      c.grounded = false;
      c.vy = falling;
      c.y = Math.max(ground.y, c.y + c.vy * DT);
    } else {
      c.y = ground.y;
      c.vy = following;
    }
  } else {
    const before = c.y;
    c.vy = falling;
    c.y += c.vy * DT;
    if (c.vy > 0) stopUnderDecks(c, before, arena, h);
    if (c.y <= ground.y) {
      events.push({ type: 'land', car: c.id, speed: Math.max(0, following - c.vy) });
      c.y = ground.y;
      c.vy = following;
      c.grounded = true;
    }
  }

  c.airTime = c.grounded ? 0 : c.airTime + 1;
  if (c.airTime > ticks.driftAirCancel) {
    c.drifting = false;
    c.charge = 0;
  }
}

function stopUnderDecks(c: CarState, before: number, arena: Arena, h: Handling): void {
  for (const s of arena.solids) {
    if (s.kind !== 'deck' || before + h.bodyHeight > s.base + 1e-6 || c.y + h.bodyHeight <= s.base) continue;
    const dx = c.x - s.x;
    const dz = c.z - s.z;
    if (Math.abs(dx * s.cos - dz * s.sin) > s.width / 2 || Math.abs(dx * s.sin + dz * s.cos) > s.length / 2) continue;
    c.y = s.base - h.bodyHeight;
    c.vy = 0;
  }
}

/** Section 4.3: push the car out of walls and obstacles, slide along them, never hurt it. */
export function hitStatics(c: CarState, spec: CarSpec, arena: Arena, h: Handling, events: SimEvent[]): void {
  const fromCentre = Math.hypot(c.x, c.z);
  const outside = fromCentre - (arena.radius - spec.radius);
  if (outside > 0) hitWall(c, -c.x / fromCentre, -c.z / fromCentre, outside, h, events);
  for (const s of arena.solids) {
    const hit = touch(s, c.x, c.z, c.y, spec.radius, h.stepUpHeight, h.bodyHeight);
    if (hit) hitWall(c, hit.nx, hit.nz, hit.depth, h, events);
  }
}

/** Below this the bump is not worth showing. */
const WALL_EVENT_SPEED = 3;

function hitWall(c: CarState, nx: number, nz: number, depth: number, h: Handling, events: SimEvent[]): void {
  const push = Math.min(depth, h.maxPushOutPerStep);
  c.x += nx * push;
  c.z += nz * push;
  const into = c.vx * nx + c.vz * nz;
  if (into >= 0) return;
  if (into < -WALL_EVENT_SPEED) events.push({ type: 'wall', car: c.id, speed: -into, nx, nz });

  c.vx -= (1 + h.wallRestitution) * into * nx;
  c.vz -= (1 + h.wallRestitution) * into * nz;
  const tx = -nz;
  const tz = nx;
  const along = c.vx * tx + c.vz * tz;
  const friction = Math.min(Math.abs(along), h.wallFriction * -into) * Math.sign(along);
  c.vx -= friction * tx;
  c.vz -= friction * tz;

  // The nose turns to slide along the wall instead of digging into it.
  const dir = along >= 0 ? 1 : -1;
  const off = wrapAngle(Math.atan2(tx * dir, tz * dir) - c.yaw);
  if (Math.abs(off) < h.wallAlignMaxAngle) c.yaw += clamp(off, -h.wallAlignSpeed * DT, h.wallAlignSpeed * DT);
}
