import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  RingGeometry,
} from "three";
import { colors } from "../../config";

export function createPot() {
  const pot = new Group();
  const ceramic = new MeshStandardMaterial({
    color: colors.tomato,
    roughness: 0.35,
  });
  const band = new MeshStandardMaterial({
    color: colors.tomato,
    roughness: 0.25,
  });
  const add = (
    parent: Group,
    top: number,
    bottom: number,
    height: number,
    y: number,
    material = ceramic,
    open = false,
  ) => {
    const mesh = new Mesh(new CylinderGeometry(top, bottom, height, 64, 1, open), material);
    mesh.position.y = y;
    parent.add(mesh);
    return mesh;
  };
  add(pot, 0.9, 0.9, 1.3, 0.65, ceramic, true);
  add(pot, 0.902, 0.86, 0.055, 0.027);
  add(pot, 0.923, 0.91, 0.055, 1.28, band, true);
  const rim = new Mesh(new RingGeometry(0.89, 0.923, 64), band);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 1.3075;
  pot.add(rim);
  const inside = ceramic.clone();
  inside.color.multiplyScalar(0.64);
  const wall = add(pot, 0.895, 0.85, 1.23, 0.65, inside, true);
  wall.scale.x = -1;
  add(pot, 0.878, 0.878, 0.02, 0.065, inside);
  for (const side of [-1, 1]) {
    const ear = add(pot, 0.23, 0.21, 0.11, 1.04);
    ear.scale.set(1.5, 1, 0.82);
    ear.position.x = side * 0.97;
  }
  const lid = new Group();
  lid.name = "lid";
  lid.position.y = 1.32;
  pot.add(lid);
  add(lid, 0.9, 0.947, 0.09, 0.035, band);
  add(lid, 0.8, 0.9, 0.055, 0.106);
  add(lid, 0.11, 0.085, 0.1, 0.17);
  add(lid, 0.16, 0.145, 0.07, 0.25, band);
  return pot;
}
