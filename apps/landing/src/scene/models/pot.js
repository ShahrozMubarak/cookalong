import {
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { colors } from "../../config.js";

function lathe(points, material, segments = 96) {
  return new Mesh(
    new LatheGeometry(
      points.map(([r, y]) => new Vector2(r, y)),
      segments,
    ),
    material,
  );
}

function createBasilLeafGeometry() {
  const shape = new Shape();
  shape.moveTo(0, -0.055);
  shape.bezierCurveTo(0.036, -0.028, 0.038, 0.026, 0, 0.06);
  shape.bezierCurveTo(-0.038, 0.026, -0.036, -0.028, 0, -0.055);
  const geo = new ExtrudeGeometry(shape, {
    depth: 0.005,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.0025,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function addHandlesAndHardware(pot, materials) {
  const { enamel, brass } = materials;

  // Sculpted D-loop side handles with mounting bosses and brass rivets.
  for (const side of [-1, 1]) {
    const curve = new CatmullRomCurve3([
      new Vector3(side * 0.885, 0, 0.215),
      new Vector3(side * 1.045, 0.032, 0.205),
      new Vector3(side * 1.18, 0.056, 0.115),
      new Vector3(side * 1.22, 0.066, 0),
      new Vector3(side * 1.18, 0.056, -0.115),
      new Vector3(side * 1.045, 0.032, -0.205),
      new Vector3(side * 0.885, 0, -0.215),
    ]);
    const loop = new Mesh(new TubeGeometry(curve, 40, 0.044, 16, false), enamel);
    loop.scale.set(1, 0.78, 1);
    loop.position.y = 1.015;
    pot.add(loop);

    for (const zSign of [-1, 1]) {
      const boss = new Mesh(
        new CylinderGeometry(0.064, 0.072, 0.055, 24),
        enamel,
      );
      boss.rotation.z = Math.PI / 2;
      boss.position.set(side * 0.905, 1.015, zSign * 0.215);
      pot.add(boss);

      const rivet = new Mesh(new SphereGeometry(0.021, 16, 12), brass);
      rivet.scale.set(0.68, 1, 1);
      rivet.position.set(side * 0.888, 1.015, zSign * 0.285);
      pot.add(rivet);
    }
  }

  // Front maker's brass medallion nestled onto the front wall.
  const badge = new Group();
  badge.position.set(0, 0.95, 0.914);

  const badgePlate = new Mesh(
    new CylinderGeometry(0.112, 0.112, 0.024, 32),
    brass,
  );
  badgePlate.rotation.x = Math.PI / 2;
  badgePlate.scale.set(1.22, 1, 0.64);
  badge.add(badgePlate);

  const badgeRing = new Mesh(new TorusGeometry(0.112, 0.01, 12, 36), brass);
  badgeRing.scale.set(1.22, 0.64, 1);
  badgeRing.position.z = 0.008;
  badge.add(badgeRing);

  const badgeInset = new Mesh(
    new CylinderGeometry(0.086, 0.086, 0.027, 32),
    enamel,
  );
  badgeInset.rotation.x = Math.PI / 2;
  badgeInset.scale.set(1.22, 1, 0.64);
  badge.add(badgeInset);

  pot.add(badge);
}

function createSimmeringDish(materials) {
  const dish = new Group();
  dish.position.y = 0.84;

  // Gently rippled broth surface (points ordered outer-to-center so normals point +Y).
  const brothPoints = [];
  const steps = 36;
  for (let i = 0; i <= steps; i++) {
    const r = 0.858 * (1 - i / steps);
    const ripple = 0.007 * Math.cos(r * 24) * (1 - r / 0.95);
    const meniscus = r > 0.81 ? (r - 0.81) * 0.32 : 0;
    brothPoints.push([r, ripple + meniscus]);
  }
  dish.add(lathe(brothPoints, materials.broth, 80));

  // Cream / coconut milk swirl floating across the surface.
  const swirlPoints = [];
  for (let i = 0; i <= 36; i++) {
    const t = i / 36;
    const angle = t * Math.PI * 3.1;
    const radius = 0.06 + t * 0.48;
    swirlPoints.push(
      new Vector3(Math.cos(angle) * radius, 0.008, Math.sin(angle) * radius),
    );
  }
  const swirl = new Mesh(
    new TubeGeometry(new CatmullRomCurve3(swirlPoints), 64, 0.016, 10, false),
    materials.creamSwirl,
  );
  swirl.scale.set(1, 0.34, 1);
  dish.add(swirl);

  // Roasted cherry tomato halves.
  const tomatoGeo = new SphereGeometry(
    0.082,
    20,
    12,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.52,
  );
  const pulpGeo = new CylinderGeometry(0.076, 0.076, 0.012, 20);
  const tomatoSpots = [
    [0.27, 0.21, 0.22, -0.15],
    [-0.35, 0.14, -0.18, 0.24],
    [-0.14, -0.37, 0.16, 0.22],
    [0.37, -0.24, -0.22, -0.18],
    [0.05, 0.43, 0.12, -0.25],
  ];
  for (const [x, z, rx, rz] of tomatoSpots) {
    const half = new Group();
    half.position.set(x, 0.002, z);
    half.rotation.set(rx, x + z, rz);
    const skin = new Mesh(tomatoGeo, materials.tomatoSkin);
    skin.rotation.x = Math.PI;
    skin.position.y = 0.028;
    const pulp = new Mesh(pulpGeo, materials.tomatoFlesh);
    pulp.position.y = 0.025;
    half.add(skin, pulp);
    dish.add(half);
  }

  // Fresh basil leaves.
  const leafGeo = createBasilLeafGeometry();
  const leaves = [
    [0.02, -0.02, 0.4, 1.15, 0.14],
    [-0.12, 0.18, 1.7, 1.0, -0.12],
    [0.22, -0.05, -0.8, 0.95, 0.18],
    [-0.28, -0.18, 2.5, 0.9, -0.15],
    [0.14, 0.28, 0.9, 0.85, 0.1],
    [-0.46, 0.34, -1.2, 0.82, -0.16],
  ];
  for (const [x, z, ry, s, tilt] of leaves) {
    const leaf = new Mesh(leafGeo, materials.basilLeaf);
    leaf.position.set(x, 0.012, z);
    leaf.rotation.set(tilt, ry, tilt * 0.6);
    leaf.scale.setScalar(s);
    dish.add(leaf);
  }

  // Golden garlic cloves, red chili rings, oil droplets, and simmer bubbles.
  const garlicGeo = new SphereGeometry(0.036, 14, 10);
  for (const [x, z, ry] of [
    [-0.18, -0.05, 0.5],
    [0.12, -0.25, 1.8],
    [0.44, 0.05, -0.6],
    [-0.08, 0.36, 2.3],
    [-0.48, -0.04, 1.1],
  ]) {
    const clove = new Mesh(garlicGeo, materials.garlic);
    clove.position.set(x, 0.008, z);
    clove.rotation.set(0.15, ry, 0.1);
    clove.scale.set(1.45, 0.72, 0.85);
    dish.add(clove);
  }

  const chiliGeo = new TorusGeometry(0.032, 0.011, 10, 20);
  for (const [x, z, tilt] of [
    [0.14, 0.12, 0.14],
    [-0.22, 0.32, -0.18],
    [0.28, -0.38, 0.2],
    [-0.38, -0.28, -0.12],
    [0.48, 0.24, 0.15],
  ]) {
    const ring = new Mesh(chiliGeo, materials.chili);
    ring.position.set(x, 0.01, z);
    ring.rotation.set(Math.PI / 2 + tilt, 0, tilt);
    dish.add(ring);
  }

  const oilGeo = new SphereGeometry(0.03, 14, 10);
  for (const [x, z, s] of [
    [0.08, -0.12, 1.3],
    [-0.24, 0.06, 1.0],
    [0.34, 0.36, 1.1],
    [-0.04, -0.46, 0.85],
    [-0.52, 0.18, 1.15],
    [0.54, -0.12, 0.9],
    [0.2, 0.5, 0.95],
  ]) {
    const drop = new Mesh(oilGeo, materials.oilDrop);
    drop.position.set(x, 0.007, z);
    drop.scale.set(s, 0.2, s * 0.92);
    dish.add(drop);
  }

  const seedGeo = new SphereGeometry(0.011, 8, 8);
  for (let i = 0; i < 18; i++) {
    const angle = i * 2.39996;
    const radius = 0.12 + Math.sqrt((i + 0.5) / 18) * 0.58;
    const seed = new Mesh(seedGeo, materials.spiceDark);
    seed.position.set(
      Math.cos(angle) * radius,
      0.008,
      Math.sin(angle) * radius,
    );
    dish.add(seed);
  }

  const bubbleGeo = new SphereGeometry(0.019, 12, 10);
  for (const [x, z, s] of [
    [0.64, 0.28, 1.1],
    [0.68, -0.16, 0.85],
    [-0.62, 0.32, 1.0],
    [-0.66, -0.22, 0.75],
    [0.18, 0.66, 0.9],
    [-0.22, -0.64, 1.15],
    [0.05, 0.14, 0.8],
    [-0.16, -0.16, 0.7],
    [0.42, 0.52, 0.9],
    [-0.44, -0.48, 0.85],
  ]) {
    const bubble = new Mesh(bubbleGeo, materials.broth);
    bubble.position.set(x, 0.006, z);
    bubble.scale.set(s, s * 0.65, s);
    dish.add(bubble);
  }

  return dish;
}

function createLid(materials) {
  const { enamel, cream, iron, brass } = materials;
  const lid = new Group();
  lid.name = "lid";
  lid.position.y = 1.32;

  // Stepped cast-iron domed top (outer-to-center so normals point +Y).
  lid.add(
    lathe(
      [
        [0.955, 0.004],
        [0.962, 0.022],
        [0.942, 0.042],
        [0.875, 0.048],
        [0.855, 0.072],
        [0.7, 0.088],
        [0.67, 0.108],
        [0.49, 0.125],
        [0.46, 0.142],
        [0.24, 0.162],
        [0.0, 0.168],
      ],
      enamel,
    ),
  );

  // Matte cast-iron lid seating rim (center-to-outer so normals point -Y).
  lid.add(
    lathe(
      [
        [0.868, 0.0],
        [0.945, 0.0],
        [0.955, 0.004],
      ],
      iron,
    ),
  );

  // Warm cream enameled underside visible when the lid lifts and tilts.
  lid.add(
    lathe(
      [
        [0.0, 0.132],
        [0.35, 0.118],
        [0.64, 0.088],
        [0.84, 0.048],
        [0.868, 0.0],
      ],
      cream,
    ),
  );

  // Self-basting condensation dimples inside the lid.
  const dimpleGeo = new SphereGeometry(0.019, 12, 8);
  for (const [count, radius, y] of [
    [12, 0.56, 0.094],
    [8, 0.3, 0.12],
  ]) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const dimple = new Mesh(dimpleGeo, cream);
      dimple.position.set(
        Math.cos(angle) * radius,
        y,
        Math.sin(angle) * radius,
      );
      dimple.scale.set(1, 0.65, 1);
      lid.add(dimple);
    }
  }

  // Brushed brass escutcheon collar.
  lid.add(
    lathe(
      [
        [0.175, 0.158],
        [0.175, 0.172],
        [0.138, 0.184],
        [0.092, 0.188],
        [0.0, 0.188],
      ],
      brass,
      64,
    ),
  );

  // Ergonomic turned brass lid knob.
  lid.add(
    lathe(
      [
        [0.0, 0.186],
        [0.075, 0.186],
        [0.068, 0.205],
        [0.062, 0.228],
        [0.085, 0.25],
        [0.156, 0.275],
        [0.156, 0.287],
        [0.138, 0.298],
        [0.102, 0.291],
        [0.0, 0.291],
      ],
      brass,
      64,
    ),
  );

  return lid;
}

// Sculpted enameled cast-iron Dutch oven with brushed brass hardware and simmering dal inside.
export function createPot() {
  const pot = new Group();
  const materials = {
    enamel: new MeshPhysicalMaterial({
      color: colors.emerald,
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.88,
      clearcoatRoughness: 0.12,
    }),
    cream: new MeshPhysicalMaterial({
      color: "#F4EAD5",
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
    }),
    iron: new MeshStandardMaterial({
      color: "#27292C",
      roughness: 0.68,
      metalness: 0.35,
    }),
    brass: new MeshStandardMaterial({
      color: colors.brass,
      roughness: 0.24,
      metalness: 0.86,
    }),
    broth: new MeshPhysicalMaterial({
      color: colors.broth,
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    }),
    creamSwirl: new MeshStandardMaterial({
      color: "#F7ECD2",
      roughness: 0.32,
    }),
    tomatoSkin: new MeshPhysicalMaterial({
      color: "#B8291A",
      roughness: 0.26,
      clearcoat: 0.6,
    }),
    tomatoFlesh: new MeshStandardMaterial({
      color: "#E66E4C",
      roughness: 0.4,
    }),
    basilLeaf: new MeshPhysicalMaterial({
      color: "#3D7E42",
      roughness: 0.34,
      clearcoat: 0.45,
    }),
    garlic: new MeshStandardMaterial({
      color: "#ECD298",
      roughness: 0.38,
    }),
    chili: new MeshStandardMaterial({
      color: "#9C1C14",
      roughness: 0.3,
    }),
    spiceDark: new MeshStandardMaterial({
      color: "#2A1B14",
      roughness: 0.5,
    }),
    oilDrop: new MeshPhysicalMaterial({
      color: "#E9A936",
      roughness: 0.08,
      clearcoat: 1.0,
    }),
  };

  // Outer enameled body (bottom-to-top so normals face outward).
  pot.add(
    lathe(
      [
        [0.76, 0.02],
        [0.83, 0.04],
        [0.875, 0.12],
        [0.905, 0.36],
        [0.916, 0.68],
        [0.922, 1.02],
        [0.914, 1.22],
        [0.95, 1.272],
        [0.962, 1.302],
        [0.95, 1.318],
      ],
      materials.enamel,
    ),
  );

  // Subtle embossed shoulder ribs.
  for (const y of [1.135, 1.175]) {
    const rib = new Mesh(
      new TorusGeometry(0.918, 0.0085, 12, 96),
      materials.enamel,
    );
    rib.rotation.x = Math.PI / 2;
    rib.position.y = y;
    pot.add(rib);
  }

  // Matte cast-iron induction foot ring & exposed top rim lip.
  pot.add(
    lathe(
      [
        [0.0, 0.006],
        [0.62, 0.006],
        [0.64, 0.0],
        [0.76, 0.0],
        [0.77, 0.022],
        [0.755, 0.022],
      ],
      materials.iron,
    ),
  );
  pot.add(
    lathe(
      [
        [0.95, 1.318],
        [0.946, 1.326],
        [0.874, 1.326],
        [0.866, 1.316],
      ],
      materials.iron,
    ),
  );

  // Cream enameled interior wall & curved floor.
  pot.add(
    lathe(
      [
        [0.866, 1.316],
        [0.864, 1.2],
        [0.858, 0.72],
        [0.844, 0.24],
        [0.8, 0.12],
        [0.71, 0.075],
        [0.0, 0.068],
      ],
      materials.cream,
    ),
  );

  addHandlesAndHardware(pot, materials);
  pot.add(createSimmeringDish(materials));
  pot.add(createLid(materials));

  return pot;
}
