import * as T from "three";

export type OcclusionTarget = {
  object: T.Object3D;
  kind: "blue" | "gold" | "exit";
};

type Variant = { original: T.Material; fade: T.Material };
type Guardian = {
  root: T.Group;
  meshes: T.Mesh[];
  bindings: {
    mesh: T.Mesh;
    original: T.Material | T.Material[];
    fade: T.Material | T.Material[];
  }[];
  variants: Variant[];
  opacity: number;
  holdUntil: number;
  fading: boolean;
};
type MarkerKind = "glim" | "blue" | "gold" | "exit";
type Marker = {
  mesh: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>;
  holdUntil: number;
};

const colours = {
  glim: 0xffd47a,
  blue: 0x8aeaff,
  gold: 0xffbb50,
  exit: 0xb8ffcf,
};
const fadeFloor = 0.32;

/** Visual camera queries only. Physics and guardian perception never read this state. */
export class SmartOcclusion {
  private guardians: Guardian[] = [];
  private pillars: T.Box3[] = [];
  private boxRays: T.Mesh[] = [];
  private markers = new Map<T.Object3D, Marker>();
  private geometries = new Map<MarkerKind, T.RingGeometry>();
  private raycaster = new T.Raycaster();
  private hits: T.Intersection[] = [];
  private center = new T.Vector3();
  private aim = new T.Vector3();
  private local = new T.Vector3();
  private projected = new T.Vector3();
  private scratch = new T.Vector3();
  private cameraRight = new T.Vector3();
  private cameraUp = new T.Vector3();
  private origin = new T.Vector3();
  private time = 0;
  private nextCheck = 0;

  constructor(private world: T.Group) {}

  setGuardians(roots: T.Group[], boxes: T.Mesh[]) {
    this.boxRays = boxes;
    this.guardians = roots.map((root) => {
      const meshes: T.Mesh[] = [];
      root.traverse((node) => {
        if (
          node instanceof T.Mesh &&
          !Array.isArray(node.material) &&
          !node.material.transparent &&
          node.material.depthWrite
        )
          meshes.push(node);
      });
      return {
        root,
        meshes,
        bindings: [],
        variants: [],
        opacity: 1,
        holdUntil: -1,
        fading: false,
      };
    });
  }

  addPillar(
    x: number,
    z: number,
    height: number,
    halfX = 0.265,
    halfZ = 0.275,
  ) {
    this.pillars.push(
      new T.Box3(
        new T.Vector3(x - halfX, 0, z - halfZ),
        new T.Vector3(x + halfX, height, z + halfZ),
      ),
    );
  }

  private bind(guardian: Guardian) {
    if (guardian.bindings.length) return;
    const materials = new Map<T.Material, T.Material>();
    for (const mesh of guardian.meshes) {
      const original = mesh.material as T.Material;
      let fade = materials.get(original);
      if (!fade) {
        fade = original.clone();
        fade.transparent = true;
        fade.depthWrite = false;
        materials.set(original, fade);
        guardian.variants.push({ original, fade });
      }
      guardian.bindings.push({ mesh, original, fade });
    }
  }

  private apply(guardian: Guardian, amount: number) {
    guardian.opacity = amount;
    if (amount < 1 && !guardian.fading) {
      this.bind(guardian);
      for (const binding of guardian.bindings)
        binding.mesh.material = binding.fade;
      guardian.fading = true;
    } else if (amount === 1 && guardian.fading) {
      for (const binding of guardian.bindings)
        binding.mesh.material = binding.original;
      guardian.fading = false;
    }
    if (guardian.fading)
      for (const { original, fade } of guardian.variants)
        fade.opacity = original.opacity * amount;
  }

  reset() {
    this.time = 0;
    this.nextCheck = 0;
    for (const g of this.guardians) {
      this.apply(g, 1);
      g.holdUntil = -1;
    }
    for (const marker of this.markers.values()) {
      marker.mesh.visible = false;
      marker.holdUntil = -1;
    }
  }

  clear() {
    this.reset();
    for (const g of this.guardians)
      for (const variant of g.variants) variant.fade.dispose();
    for (const marker of this.markers.values()) {
      marker.mesh.removeFromParent();
      marker.mesh.material.dispose();
    }
    this.markers.clear();
    for (const geometry of this.geometries.values()) geometry.dispose();
    this.geometries.clear();
    this.guardians = [];
    this.pillars = [];
    this.boxRays = [];
  }

  private trace(
    point: T.Vector3,
    environment: boolean,
    blockers: Set<Guardian>,
  ) {
    this.aim.subVectors(point, this.origin);
    const length = this.aim.length();
    if (length < 0.2) return false;
    this.raycaster.set(this.origin, this.aim.multiplyScalar(1 / length));
    this.raycaster.far = length - 0.12;
    let covered = false;
    for (const guard of this.guardians) {
      this.scratch.setFromMatrixPosition(guard.root.matrixWorld);
      this.scratch.y += 1.8;
      if (this.raycaster.ray.distanceSqToPoint(this.scratch) > 14) continue;
      this.hits.length = 0;
      this.raycaster.intersectObjects(guard.meshes, false, this.hits);
      if (this.hits.length) {
        covered = true;
        blockers.add(guard);
      }
    }
    for (const box of this.pillars) {
      if (
        this.raycaster.ray.intersectBox(box, this.scratch) &&
        this.scratch.distanceToSquared(this.origin) < this.raycaster.far ** 2
      )
        return environment;
    }
    this.hits.length = 0;
    this.raycaster.intersectObjects(this.boxRays, false, this.hits);
    return this.hits.length ? environment : covered;
  }

  private register(target: T.Object3D, kind: MarkerKind) {
    let marker = this.markers.get(target);
    if (marker) return marker;
    let geometry = this.geometries.get(kind);
    if (!geometry) {
      const diamond = kind === "blue" || kind === "gold";
      geometry = new T.RingGeometry(diamond ? 0.83 : 0.91, 1, diamond ? 4 : 32);
      this.geometries.set(kind, geometry);
    }
    const mesh = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        color: colours[kind],
        depthTest: false,
        depthWrite: false,
        transparent: true,
        opacity: 0.91,
        toneMapped: false,
        fog: false,
      }),
    );
    mesh.renderOrder = 30;
    mesh.visible = false;
    this.world.add(mesh);
    marker = { mesh, holdUntil: -1 };
    this.markers.set(target, marker);
    return marker;
  }

  private projectedTarget(camera: T.Camera) {
    this.projected.copy(this.center).project(camera);
    return (
      this.projected.z > -1 &&
      this.projected.z < 1 &&
      Math.abs(this.projected.x) < 0.98 &&
      Math.abs(this.projected.y) < 0.98
    );
  }

  private position(target: T.Object3D, kind: MarkerKind) {
    this.local.set(0, kind === "glim" ? 0.467 : kind === "exit" ? 0.99 : 0, 0);
    this.center.copy(target.localToWorld(this.local));
    if (kind !== "glim") return;
    const scale = target.matrixWorld.elements;
    this.scratch.set(scale[0], scale[1], scale[2]);
    this.local.setScalar(this.scratch.length());
  }

  update(options: {
    camera: T.Camera;
    orb: T.Group;
    targets: OcclusionTarget[];
    eligible: (object: T.Object3D, kind: "blue" | "gold" | "exit") => boolean;
    dt: number;
    reduced: boolean;
    low: boolean;
  }) {
    const { camera, orb, targets, eligible, dt, reduced, low } = options;
    this.time += dt;
    // Update the animated geometry only when sampling, not once per ray.
    const check = this.time >= this.nextCheck;
    if (check) {
      this.nextCheck = this.time + (low ? 0.1 : 0.067);
      camera.updateMatrixWorld();
      this.origin.setFromMatrixPosition(camera.matrixWorld);
      this.cameraRight.setFromMatrixColumn(camera.matrixWorld, 0);
      this.cameraUp.setFromMatrixColumn(camera.matrixWorld, 1);
      for (const g of this.guardians) g.root.updateWorldMatrix(true, true);
      for (const box of this.boxRays) box.updateWorldMatrix(true, false);
    }
    if (check) {
      this.checkTarget(orb, "glim", camera);
      for (const { object, kind } of targets) {
        if (eligible(object, kind)) this.checkTarget(object, kind, camera);
        else {
          const marker = this.markers.get(object);
          if (marker) marker.holdUntil = -1;
        }
      }
    }
    for (const [target, marker] of this.markers) {
      const kind = marker.mesh.userData.kind as MarkerKind;
      const active =
        marker.holdUntil > this.time &&
        (kind === "glim" || eligible(target, kind));
      marker.mesh.visible = active;
      if (!active) continue;
      this.position(target, kind);
      marker.mesh.position.copy(this.center);
      marker.mesh.quaternion.copy(camera.quaternion);
      if (kind === "glim") marker.mesh.scale.setScalar(this.local.x * 0.39);
      else if (kind === "exit") marker.mesh.scale.set(0.66, 0.9, 1);
      else marker.mesh.scale.set(0.38, 0.51, 1);
    }
    for (const g of this.guardians) {
      const target = g.holdUntil > this.time ? fadeFloor : 1;
      const stride = (dt / 0.2) * (1 - fadeFloor);
      const amount = reduced
        ? target
        : g.opacity < target
          ? Math.min(target, g.opacity + stride)
          : Math.max(target, g.opacity - stride);
      if (amount !== g.opacity) this.apply(g, amount);
    }
  }
  private currentCandidates = new Set<Guardian>();

  private checkTarget(target: T.Object3D, kind: MarkerKind, camera: T.Camera) {
    this.position(target, kind);
    if (!this.projectedTarget(camera)) return;
    const blockers = this.currentCandidates;
    blockers.clear();
    let blocked = 0;
    const player = kind === "glim";
    const samples = player ? 5 : 2;
    for (let index = 0; index < samples; index++) {
      const offset = player ? 0.27 : 0.18;
      this.sample.copy(this.center);
      if (index === 1) this.sample.addScaledVector(this.cameraUp, offset);
      if (index === 2) this.sample.addScaledVector(this.cameraRight, offset);
      if (index === 3) this.sample.addScaledVector(this.cameraRight, -offset);
      if (index === 4) this.sample.addScaledVector(this.cameraUp, -offset);
      if (this.trace(this.sample, player, blockers)) blocked++;
    }
    if (blocked < (player ? 2 : 1)) return;
    for (const g of blockers) g.holdUntil = this.time + 0.14;
    const marker = this.register(target, kind);
    marker.mesh.userData.kind = kind;
    marker.holdUntil = this.time + 0.14;
  }
  private sample = new T.Vector3();

  stats() {
    return {
      fading: this.guardians.map((g) => g.opacity),
      markers: [...this.markers.values()]
        .filter((m) => m.mesh.visible)
        .map((m) => m.mesh.userData.kind),
      variants: this.guardians.reduce(
        (total, g) => total + g.variants.length,
        0,
      ),
    };
  }
}
