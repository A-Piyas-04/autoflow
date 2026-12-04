import { Group, Mesh, MeshPhysicalMaterial, Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { P } from '../art/palette';
import { contactShadow } from './kit';
import { FINISHES, mat } from './materials';
import type { Finish } from './materials';

/**
 * The Blender-built models (blender/build_assets.py -> public/models/autoflow.glb).
 *
 * The file carries geometry only that the game trusts: every material is named
 * `token.finish[.glow]` and is swapped here for the cached palette material of that name,
 * so colour still comes only from src/art/palette.ts and the colour-blind swap still works.
 */
const TEMPLATES = new Map<string, Object3D>();

export const MODEL_URL = 'models/autoflow.glb';

/** Parse the model file once at startup, before any view is built. */
export async function loadModels(data: ArrayBuffer): Promise<void> {
  const gltf = await new GLTFLoader().parseAsync(data, '');
  for (const root of [...gltf.scene.children]) {
    root.position.set(0, 0, 0);
    TEMPLATES.set(root.name, root);
  }
}

const isFinish = (s: string): s is Finish => (FINISHES as readonly string[]).includes(s);
const isToken = (s: string): s is keyof typeof P => s in P;

function paletteMaterial(name: string): MeshPhysicalMaterial {
  const [token, finish, glow] = name.split('.');
  if (!isToken(token) || !isFinish(finish)) throw new Error('AUTOFLOW: bad model material ' + name);
  return mat(P[token], finish, glow ? Number(glow) / 10 : 0);
}

export type ModelInstance = {
  group: Group;
  /** A named part (`agent_eyeL` is `part('eyeL')`). Throws if the model has no such part. */
  part(name: string): Object3D;
  /** One private copy of the first part's material, shared by every part named. */
  own(...names: string[]): MeshPhysicalMaterial;
};

/** A fresh copy of a model: geometry shared, palette materials applied, shadows on. */
export function model(id: string): ModelInstance {
  const t = TEMPLATES.get(id);
  if (!t) throw new Error('AUTOFLOW: model not loaded: ' + id);
  const group = new Group();
  group.add(t.clone(true));
  group.traverse((o) => {
    if (!(o instanceof Mesh) || Array.isArray(o.material)) return;
    o.material = paletteMaterial(o.material.name);
    o.castShadow = true;
    o.receiveShadow = true;
  });
  const part = (name: string): Object3D => {
    const o = group.getObjectByName(`${id}_${name}`);
    if (!o) throw new Error(`AUTOFLOW: ${id} has no part ${name}`);
    return o;
  };
  const own = (...names: string[]): MeshPhysicalMaterial => {
    let copy: MeshPhysicalMaterial | null = null;
    for (const name of names) {
      const o = part(name);
      if (!(o instanceof Mesh) || !(o.material instanceof MeshPhysicalMaterial)) {
        throw new Error(`AUTOFLOW: ${id}_${name} is not a mesh`);
      }
      copy = copy ?? o.material.clone();
      o.material = copy;
    }
    if (!copy) throw new Error('AUTOFLOW: own() needs a part');
    return copy;
  };
  return { group, part, own };
}

/** A model on its contact shadow: every machine and fixture is one of these plus motion. */
export function staged(id: string): ModelInstance {
  const m = model(id);
  m.group.add(contactShadow(0.62, 0.004));
  return m;
}
