import { Constants } from '@babylonjs/core/Engines/constants';
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer';
import type { Material } from '@babylonjs/core/Materials/material';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { Solid } from '../game/arena';
import type { CarBox } from './arenaLook';
import { MeshKit } from './meshKit';
import { Swarm } from './swarm';

/** Size of the picture that gets blurred, as a part of the screen, and how far the blur reaches in it, as a part of its height. */
const RATIO = 0.25;
const REACH = 0.17;
/** The black shape of a solid is this many metres smaller on every side, so it never hides more than the thing itself does. */
const INSET = 0.15;
/** Nothing that stands on the ground has to go deeper than this. */
const UNDERGROUND = -3;
const MOST_CARS = 10;

/**
 * The light that lamps and neon tubes spread around them. Only what shines by itself is drawn, small and with everything
 * in front of it in black, then blurred and laid over the finished picture. Nothing else in the picture gets hazy.
 *
 * Cars and most things are black boxes, ramps and tubes here, seen by this layer only: the real ones would cost as much
 * as the whole picture once more. The ground is left out. It is lower than every lamp, and the camera above it.
 */
export class NeonGlow {
  private readonly layer: GlowLayer;
  private readonly meshes: Mesh[];
  private readonly box: Swarm;
  private readonly ramp: Swarm;
  private readonly tube: Swarm;

  /** `lamps` are drawn with materials that show nothing but their light. `dark` meshes and the `solids` only hide what is behind them. */
  constructor(scene: Scene, lamps: { mesh: Mesh; material: ShaderMaterial }[], dark: Mesh[], private readonly solids: Solid[], any: Material) {
    this.layer = new GlowLayer('neon', scene, {
      mainTextureRatio: RATIO, mainTextureSamples: 4, blurKernelSize: 32,
      alphaBlendingMode: Constants.ALPHA_SCREENMODE, // light on something light keeps its colour instead of burning out
    });
    const shapes: Mesh[] = [];
    /** Many copies of a shape that is 1 m big and stands on 0. */
    const swarm = (kit: MeshKit, name: string, limit: number): Swarm => {
      const mesh = kit.build(name, scene);
      shapes.push(mesh);
      return new Swarm(mesh, limit);
    };
    const count = (...kinds: Solid['kind'][]) => solids.filter((s) => kinds.includes(s.kind)).length;
    this.box = swarm(new MeshKit(0).box([1, 1, 1], [0, 0.5, 0], '#000000'), 'boxShade', count('box', 'deck') + MOST_CARS);
    this.ramp = swarm(new MeshKit(0).wedge(1, 1, 1, '#000000'), 'rampShade', count('ramp'));
    this.tube = swarm(new MeshKit(0).cylinder({ bottom: 1, height: 1, sides: 12 }, [0, 0.5, 0], '#000000'), 'tubeShade', count('pillar'));
    this.meshes = [...lamps.map(({ mesh }) => mesh), ...dark, ...shapes];
    for (const mesh of this.meshes) {
      mesh.material ??= any; // it takes one to be drawn at all, but this layer brings its own
      this.layer.addIncludedOnlyMesh(mesh); // or it would make itself ready for all others too
    }
    for (const mesh of shapes) mesh.layerMask = 0;
    for (const { mesh, material } of lamps) this.layer.setMaterialForRendering(mesh, material);
  }

  set on(on: boolean) {
    this.layer.isEnabled = on;
  }

  /** Call before every picture, with all the cars there are to see, the solids that are not quite there right now, and the things that are not there at all. */
  update(cars: CarBox[], hiding: ReadonlySet<Solid>, gone: ReadonlySet<number>): void {
    for (const { x, y, z, yaw, width, height, length } of cars) this.box.add(x, y, z, width, height, length, [0, 0, 0], 1, yaw);
    for (const s of this.solids) if (!hiding.has(s) && !gone.has(s.thing)) this.hide(s);
    this.box.show();
    this.ramp.show();
    this.tube.show();
    this.layer.mainTexture.renderList = this.meshes; // a new texture after every change of size
    this.layer.blurKernelSize = Math.max(8, Math.round((this.layer.mainTexture.getRenderHeight() * REACH) / 4) * 4);
  }

  private hide(s: Solid): void {
    const shape = s.kind === 'ramp' ? this.ramp : s.kind === 'pillar' ? this.tube : this.box;
    const foot = s.kind === 'ramp' ? s.foot : Math.max(UNDERGROUND, s.base + INSET);
    const wide = (s.kind === 'pillar' ? 2 * s.radius : s.width) - 2 * INSET;
    const long = (s.kind === 'pillar' ? 2 * s.radius : s.length) - 2 * INSET;
    if (wide > 0 && long > 0) shape.add(s.x, foot, s.z, wide, s.height - INSET - foot, long, [0, 0, 0], 1, s.yaw);
  }

  dispose(): void {
    this.layer.dispose();
  }
}
