import { BufferGeometry, Group, Material, Mesh, Object3D } from 'three';

/** Every solid in the game is shadowed the same way; this is the only place that is set. */
export function solid(g: BufferGeometry, m: Material, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function flat(g: BufferGeometry, m: Material, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  return mesh;
}

export function group(...kids: Object3D[]): Group {
  const g = new Group();
  for (const k of kids) g.add(k);
  return g;
}
