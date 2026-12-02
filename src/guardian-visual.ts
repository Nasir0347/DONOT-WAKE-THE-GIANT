import * as T from "three";
import { torchHalfAngle, type Guardian, type Simulation } from "./simulation";

export const reachContact = 0.4;
const ease = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
export function catchPose(age: number, reduced: boolean) {
  const reach = ease(age / reachContact);
  return {
    reach,
    bend: reach * (reduced ? 0.26 : 0.43),
    grip: ease((age - 0.31) / 0.19),
    lift: ease((age - reachContact) / 0.34) * (reduced ? 0.53 : 1),
    reaction: ease((age - 0.53) / 0.19),
    contact: age >= reachContact,
  };
}
export function elbowSpan(distance: number, upper: number, lower: number) {
  const along =
    (upper * upper - lower * lower + distance * distance) / (2 * distance);
  return {
    along,
    offset: Math.sqrt(Math.max(0, upper * upper - along * along)),
  };
}

const rays = 10;
const verticesPerSector = 18;
const beamWeights = Array.from(
  { length: rays + 1 },
  (_, i) => Math.sin((i * Math.PI) / rays) ** 0.72,
);
export function makeBeam() {
  const geo = new T.BufferGeometry();
  geo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      new Float32Array(rays * verticesPerSector * 3),
      3,
    ).setUsage(T.DynamicDrawUsage),
  );
  geo.setAttribute(
    "strength",
    new T.Float32BufferAttribute(
      new Float32Array(rays * verticesPerSector),
      1,
    ).setUsage(T.DynamicDrawUsage),
  );
  const material = new T.ShaderMaterial({
    uniforms: { power: { value: 0 } },
    vertexShader:
      "attribute float strength; varying float vStrength; void main(){vStrength=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader:
      "uniform float power; varying float vStrength; void main(){gl_FragColor=vec4(1.0,0.64,0.24,power*vStrength);}",
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const mesh = new T.Mesh(geo, material);
  mesh.visible = false;
  mesh.frustumCulled = false;
  return mesh;
}
export type Beam = ReturnType<typeof makeBeam>;
export function searchPower(state: Guardian["state"]) {
  switch (state) {
    case "Suspicious":
      return 0.4;
    case "Investigating":
      return 0.87;
    case "Partially awake":
      return 0.53;
    case "Awake":
      return 0.69;
    case "Searching":
      return 1;
    case "Chasing":
      return 0.78;
    default:
      return 0;
  }
}

export class GuardianEffects {
  private x = new T.Vector3();
  private y = new T.Vector3();
  private z = new T.Vector3();
  private elbowAxis = new T.Vector3();
  private forearmAxis = new T.Vector3();
  private bend = new T.Vector3();
  private inverse = new T.Quaternion();

  reach(
    arm: T.Group,
    elbow: T.Group,
    palm: T.Group,
    grip: T.Object3D,
    target: T.Vector3,
    side: number,
  ) {
    // Work in the shoulder parent's space so camera changes and guardian scaling do not affect the reach.
    const direction = arm
      .parent!.worldToLocal(this.x.copy(target))
      .sub(arm.position);
    const distance = direction.length();
    const upper = elbow.position.length();
    const lower = this.forearmAxis
      .copy(palm.position)
      .add(grip.position)
      .length();
    if (
      distance < 0.15 ||
      distance > upper + lower - 0.004 ||
      distance < Math.abs(upper - lower)
    )
      return false;
    direction.multiplyScalar(1 / distance);
    const { along, offset } = elbowSpan(distance, upper, lower);
    const bend = this.bend.set(side ? 0.86 : -0.86, 0.65, 0.06);
    bend.addScaledVector(direction, -bend.dot(direction)).normalize();
    const mid = this.y
      .copy(direction)
      .multiplyScalar(along)
      .addScaledVector(bend, offset);
    arm.quaternion.setFromUnitVectors(
      this.elbowAxis.copy(elbow.position).normalize(),
      this.z.copy(mid).normalize(),
    );
    const end = direction
      .multiplyScalar(distance)
      .sub(mid)
      .normalize()
      .applyQuaternion(this.inverse.copy(arm.quaternion).invert());
    elbow.quaternion.setFromUnitVectors(this.forearmAxis.normalize(), end);
    return true;
  }

  drawBeam(
    beam: Beam,
    sim: Simulation,
    origin: T.Vector3,
    direction: number,
    power: number,
    limit: number,
    volume: boolean,
  ) {
    beam.visible = power > 0.025 && !sim.obscures(origin.x, origin.z);
    if (!beam.visible) return;
    beam.material.uniforms.power.value = power;
    const pos = beam.geometry.getAttribute("position");
    const fade = beam.geometry.getAttribute("strength");
    let vertex = 0;
    const write = (x: number, y: number, z: number, strength: number) => {
      pos.setXYZ(vertex, x, y, z);
      fade.setX(vertex++, strength);
    };
    let start = direction - torchHalfAngle;
    let left = sim.torchRay(origin.x, origin.z, start, limit);
    for (let i = 1; i <= rays; i++) {
      const end = direction + torchHalfAngle * ((2 * i) / rays - 1);
      const right = sim.torchRay(origin.x, origin.z, end, limit);
      const mid = sim.torchRay(origin.x, origin.z, (start + end) * 0.5, limit);
      const stop = Math.min(left, mid, right);
      const distance = Math.max(0, stop - 0.09);
      const ax = origin.x + Math.sin(start) * distance,
        az = origin.z + Math.cos(start) * distance;
      const bx = origin.x + Math.sin(end) * distance,
        bz = origin.z + Math.cos(end) * distance;
      const nearWeight = beamWeights[i - 1];
      const farWeight = beamWeights[i];
      const contact =
        stop < limit && Math.max(left, right, mid) - stop < 0.28 ? 0.75 : 0.073;
      const mx = (origin.x + ax) * 0.5;
      const mz = (origin.z + az) * 0.5;
      const nx = (origin.x + bx) * 0.5;
      const nz = (origin.z + bz) * 0.5;
      const centerA = 0.74 * nearWeight;
      const centerB = 0.74 * farWeight;
      const contactPower = contact > 0.1 ? 0.58 : 0;
      const edgeA = contactPower * nearWeight;
      const edgeB = contactPower * farWeight;
      write(origin.x, 0.089, origin.z, (0.32 * (nearWeight + farWeight)) / 2);
      write(mx, 0.089, mz, centerA);
      write(nx, 0.089, nz, centerB);
      write(mx, 0.089, mz, centerA);
      write(ax, 0.089, az, edgeA);
      write(bx, 0.089, bz, edgeB);
      write(mx, 0.089, mz, centerA);
      write(bx, 0.089, bz, edgeB);
      write(nx, 0.089, nz, centerB);
      write(ax, 0.089, az, edgeA);
      write(ax, contact, az, 0);
      write(bx, contact, bz, 0);
      write(ax, 0.089, az, edgeA);
      write(bx, contact, bz, 0);
      write(bx, 0.089, bz, edgeB);
      write(
        origin.x,
        volume ? origin.y : 0.074,
        origin.z,
        volume ? (0.05 * (nearWeight + farWeight)) / 2 : 0,
      );
      write(ax, 0.078, az, 0);
      write(bx, 0.078, bz, 0);
      start = end;
      left = right;
    }
    pos.needsUpdate = true;
    fade.needsUpdate = true;
  }
}
