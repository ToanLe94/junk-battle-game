// Pure game rules: no Babylon, no DOM. Vitest runs this in Node, and a server can run it later.

export interface Tuning {
  maxSpeed: number;     // m/s
  accel: number;        // m/s^2
  brake: number;        // m/s^2
  drag: number;         // 1/s
  turnRate: number;     // rad/s at low speed
  arenaHalfSize: number;
}

export interface Input {
  throttle: number; // -1..1
  steer: number;    // -1..1 (positive = right)
}

export interface Car {
  x: number;
  z: number;
  heading: number; // radians, 0 = +z
  speed: number;
}

export interface World {
  tick: number;
  rngState: number;
  cars: Car[];
}

/** Deterministic RNG (mulberry32). Never use Math.random in gameplay code. */
export function nextRandom(world: World): number {
  let t = (world.rngState = (world.rngState + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function createWorld(seed: number, carCount = 1): World {
  const world: World = { tick: 0, rngState: seed | 0, cars: [] };
  for (let i = 0; i < carCount; i++) {
    world.cars.push({ x: (i - (carCount - 1) / 2) * 6, z: 0, heading: 0, speed: 0 });
  }
  return world;
}

export function stepCar(car: Car, input: Input, t: Tuning, dt: number): void {
  if (input.throttle > 0) car.speed += input.throttle * t.accel * dt;
  else if (input.throttle < 0) car.speed += input.throttle * (car.speed > 0 ? t.brake : t.accel * 0.5) * dt;
  car.speed -= car.speed * t.drag * dt;
  car.speed = Math.max(-t.maxSpeed * 0.4, Math.min(t.maxSpeed, car.speed));

  // brake-to-turn: slower cars turn tighter; no turning at a standstill
  const speedFactor = Math.min(1, Math.abs(car.speed) / 4);
  const grip = 1 - 0.5 * (Math.abs(car.speed) / t.maxSpeed);
  car.heading += input.steer * t.turnRate * grip * speedFactor * Math.sign(car.speed || 1) * dt;

  car.x += Math.sin(car.heading) * car.speed * dt;
  car.z += Math.cos(car.heading) * car.speed * dt;

  const h = t.arenaHalfSize;
  if (Math.abs(car.x) > h || Math.abs(car.z) > h) {
    car.x = Math.max(-h, Math.min(h, car.x));
    car.z = Math.max(-h, Math.min(h, car.z));
    car.speed *= -0.3; // bounce off the wall
  }
}

export function stepWorld(world: World, inputs: Input[], t: Tuning, dt: number): void {
  world.cars.forEach((car, i) => stepCar(car, inputs[i] ?? { throttle: 0, steer: 0 }, t, dt));
  world.tick++;
}
