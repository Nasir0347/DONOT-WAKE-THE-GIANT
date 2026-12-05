import * as T from "three";
import { expect, it } from "vitest";
import { SmartOcclusion, type OcclusionTarget } from "../src/smart-occlusion";

it("detects camera obstruction, preserves shared materials and restores both guardians", () => {
  const world = new T.Group();
  const occlusion = new SmartOcclusion(world);
  const camera = new T.PerspectiveCamera(40, 1.5, 0.1, 100);
  camera.position.set(0, 2, 8);
  camera.lookAt(0, 0.5, 0);
  const material = new T.MeshStandardMaterial({ opacity: 0.95 });
  const geometry = new T.BoxGeometry(1.8, 2.2, 0.7);
  const guardian = (z: number) => {
    const g = new T.Group();
    const mesh = new T.Mesh(geometry, material);
    mesh.position.y = 0.9;
    g.position.z = z;
    g.add(mesh);
    world.add(g);
    return { g, mesh };
  };
  const a = guardian(3),
    b = guardian(2);
  const player = new T.Group();
  world.add(player);
  const blue = new T.Group();
  blue.position.set(0.3, 0.4, -0.3);
  world.add(blue);
  const gold = new T.Group();
  gold.position.set(-0.3, 0.4, -0.3);
  world.add(gold);
  const decoy = new T.Mesh(geometry, material);
  world.add(decoy);
  const targets: OcclusionTarget[] = [
    { object: blue, kind: "blue" },
    { object: gold, kind: "gold" },
  ];
  let blueAvailable = true;
  occlusion.setGuardians([a.g, b.g], []);
  const update = (count: number) => {
    for (let i = 0; i < count; i++)
      occlusion.update({
        camera,
        orb: player,
        targets,
        eligible: (o) => o === blue && blueAvailable,
        dt: 1 / 60,
        reduced: false,
        low: false,
      });
    return occlusion.stats();
  };
  a.g.position.x = b.g.position.x = 5;
  expect(update(10).fading).toEqual([1, 1]);
  a.g.position.x = b.g.position.x = 0;
  const during = update(22);
  expect(during.fading).toEqual([0.32, 0.32]);
  expect(during.markers).toContain("glim");
  expect(during.markers).toContain("blue");
  expect(during.markers).not.toContain("gold");
  expect(a.mesh.material).not.toBe(material);
  expect(decoy.material).toBe(material);
  expect(material.opacity).toBe(0.95);
  blueAvailable = false;
  expect(update(1).markers).not.toContain("blue");
  const variants = during.variants;
  a.g.position.x = b.g.position.x = 5;
  expect(update(26)).toMatchObject({ fading: [1, 1], markers: [], variants });
  expect(a.mesh.material).toBe(material);
  expect(b.mesh.material).toBe(material);
  occlusion.clear();
  expect(occlusion.stats().variants).toBe(0);
  geometry.dispose();
  material.dispose();
});

it("uses a player-only outline when solid scenery covers the camera ray", () => {
  const world = new T.Group();
  const assist = new SmartOcclusion(world);
  const camera = new T.PerspectiveCamera(42, 1.7, 0.1, 100);
  camera.position.set(0, 2, 8);
  camera.lookAt(0, 0.45, 0);
  const orb = new T.Group();
  world.add(orb);
  const geometry = new T.BoxGeometry(1.2, 1.8, 0.6);
  const material = new T.MeshBasicMaterial();
  const crate = new T.Mesh(geometry, material);
  world.add(crate);
  crate.position.set(0, 0.9, 3);
  const objective = new T.Group();
  objective.position.set(0, 0.6, 0);
  world.add(objective);
  const tick = () => {
    assist.update({
      camera,
      orb,
      targets: [{ object: objective, kind: "exit" }],
      eligible: () => true,
      dt: 0.1,
      reduced: true,
      low: true,
    });
    return assist.stats();
  };
  assist.setGuardians([], [crate]);
  expect(tick().markers).toEqual(["glim"]);
  expect(crate.material).toBe(material);
  crate.position.x = 4;
  tick();
  expect(tick().markers).toEqual([]);
  assist.addPillar(0, 2, 1.8, 0.55);
  expect(tick().markers).toEqual(["glim"]);
  assist.reset();
  expect(assist.stats().markers).toEqual([]);
  assist.clear();
  geometry.dispose();
  material.dispose();
});
