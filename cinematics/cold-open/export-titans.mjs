// Exports the game's titan rigs as joint hierarchies Blender can animate.
// Run from the repo root: node cinematics/cold-open/export-titans.mjs <outDir>
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { buildSandwichTortoiseRig } from '../../src/titans/tortoise-model.js';
import { buildYogurtYetiRig } from '../../src/titans/yeti-model.js';
import { buildBobaBasiliskRig } from '../../src/titans/basilisk-model.js';
import { buildMelonMintMantisRig } from '../../src/titans/mantis-model.js';
import { buildButterbackMinionRig } from '../../src/titans/minion-models-a.js';

const out = process.argv[2];
if (!out) throw new Error('usage: export-titans.mjs <outDir>');
fs.mkdirSync(out, { recursive: true });
const RIGS = { tortoise: buildSandwichTortoiseRig, yeti: buildYogurtYetiRig, hydra: buildBobaBasiliskRig, mantis: buildMelonMintMantisRig, butterback: buildButterbackMinionRig };

for (const [name, build] of Object.entries(RIGS)) {
  const rig = build();
  rig.root.updateMatrixWorld(true);
  const names = new Map();
  for (const set of [rig.organs, rig.joints]) for (const [k, o] of Object.entries(set || {})) if (o?.isObject3D) names.set(o, [...(names.get(o) || []), k]);
  if (rig.muzzleAnchor) names.set(rig.muzzleAnchor, ['muzzle']);
  const solid = (o) => o.isMesh && o.visible && !(o.material.type === 'MeshBasicMaterial' && o.material.transparent);
  const keep = (o) => { let k = solid(o) || names.has(o); for (const c of o.children) if (c.visible && keep(c)) k = true; return k; };
  const nodes = [], data = []; let verts = 0, min = Infinity; const v = new THREE.Vector3();
  const walk = (o, parent) => {
    if (!keep(o)) return;
    const id = nodes.length, r = o.rotation;
    if (r.order !== 'XYZ') console.log(name, 'rotation order', r.order);
    const n = { parent, names: names.get(o) || [], p: o.position.toArray(), r: [r.x, r.y, r.z], s: o.scale.toArray() };
    nodes.push(n);
    if (solid(o)) {
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, m = o.material, basic = m.type === 'MeshBasicMaterial';
      const count = g.index ? g.index.count : P.count; n.start = verts; n.count = count; verts += count; const c = m.color || { r: 1, g: 1, b: 1 };
      for (let k = 0; k < count; k++) {
        const i = g.index ? g.index.getX(k) : k;
        data.push(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), (C ? C.getX(i) : 1) * c.r, (C ? C.getY(i) : 1) * c.g, (C ? C.getZ(i) : 1) * c.b, basic ? 1 : 0);
        min = Math.min(min, v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).y);
      }
    }
    for (const ch of o.children) if (ch.visible) walk(ch, id);
  };
  walk(rig.root, -1);
  fs.writeFileSync(path.join(out, name + '.bin'), Buffer.from(new Float32Array(data).buffer));
  fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify({ min, nodes }));
  console.log(name, 'nodes', nodes.length, 'verts', verts, 'min', min.toFixed(2), 'named', nodes.flatMap((n) => n.names).join(' '));
}
