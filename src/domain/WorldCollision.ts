export interface CollisionBox {
  x: number;
  z: number;
  halfWidth: number;
  halfDepth: number;
  rotation: number;
}

export interface FarmPlotDefinition extends CollisionBox {
  id: string;
}

export interface WorldPosition {
  x: number;
  z: number;
}

export interface MovementVector {
  x: number;
  y: number;
}

export const PLAYER_MOVE_SPEED = 4.2;
export const PLAYER_COLLISION_RADIUS = 0.32;
export const WORLD_BOUND = 10;
export const ACTIVE_FARM_PLOT_ID = "plot-1";
export const FARM_INTERACT_DISTANCE = 1.1;
export const SHIPPING_INTERACT_DISTANCE = FARM_INTERACT_DISTANCE;
export const DEFENSE_INTERACT_DISTANCE = FARM_INTERACT_DISTANCE;

export type InteractableTarget =
  | "FARM_PLOT"
  | "SHIPPING_CRATE"
  | "DEFENSE_FACILITY"
  | null;

export const FARM_PLOT_BOXES: readonly FarmPlotDefinition[] = [
  { id: "plot-2", x: -4.1, z: -1.7, halfWidth: 0.95, halfDepth: 0.95, rotation: 0.04 },
  { id: "plot-3", x: -6.35, z: -1.45, halfWidth: 0.95, halfDepth: 0.95, rotation: -0.03 },
  { id: ACTIVE_FARM_PLOT_ID, x: -4, z: 0.65, halfWidth: 0.95, halfDepth: 0.95, rotation: -0.02 },
  { id: "plot-4", x: -6.25, z: 0.9, halfWidth: 0.95, halfDepth: 0.95, rotation: 0.05 }
];

export const ACTIVE_FARM_PLOT: FarmPlotDefinition = FARM_PLOT_BOXES[2];

export const SHIPPING_CRATE_BOXES: readonly CollisionBox[] = [
  { x: 3.4, z: -1.6, halfWidth: 0.46, halfDepth: 0.33, rotation: 0.16 },
  { x: 4.35, z: -1.15, halfWidth: 0.46, halfDepth: 0.33, rotation: -0.22 },
  { x: 3.82, z: -1.38, halfWidth: 0.46, halfDepth: 0.33, rotation: 0.09 }
];

export const DEFENSE_FACILITY_BOX: CollisionBox = {
  x: -2.6,
  z: -4.0,
  halfWidth: 0.45,
  halfDepth: 0.45,
  rotation: 0.06
};

export const WORLD_COLLISION_BOXES: readonly CollisionBox[] = [
  ...FARM_PLOT_BOXES,
  ...SHIPPING_CRATE_BOXES,
  DEFENSE_FACILITY_BOX,
  { x: 5.7, z: -6.5, halfWidth: 2.24, halfDepth: 1.92, rotation: -0.1 },
  { x: -5.9, z: -6.8, halfWidth: 1.99, halfDepth: 1.82, rotation: 0.13 }
];

const COLLISION_STEP = 0.1;

export function distanceToCollisionBox(
  position: WorldPosition,
  box: CollisionBox
): number {
  const dx = position.x - box.x;
  const dz = position.z - box.z;
  const cos = Math.cos(box.rotation);
  const sin = Math.sin(box.rotation);
  const localX = dx * cos + dz * sin;
  const localZ = -dx * sin + dz * cos;
  const outsideX = Math.max(Math.abs(localX) - box.halfWidth, 0);
  const outsideZ = Math.max(Math.abs(localZ) - box.halfDepth, 0);

  return Math.hypot(outsideX, outsideZ);
}

export function distanceToCollisionBoxes(
  position: WorldPosition,
  boxes: readonly CollisionBox[]
): number {
  let minDistance = Infinity;
  for (const box of boxes) {
    minDistance = Math.min(minDistance, distanceToCollisionBox(position, box));
  }
  return minDistance;
}

export function isNearFarmPlot(
  position: WorldPosition,
  plot: CollisionBox = ACTIVE_FARM_PLOT,
  maxDistance = FARM_INTERACT_DISTANCE
): boolean {
  return distanceToCollisionBox(position, plot) <= maxDistance;
}

export function isNearShippingCrate(
  position: WorldPosition,
  crates: readonly CollisionBox[] = SHIPPING_CRATE_BOXES,
  maxDistance = SHIPPING_INTERACT_DISTANCE
): boolean {
  return distanceToCollisionBoxes(position, crates) <= maxDistance;
}

export function isNearDefenseFacility(
  position: WorldPosition,
  facility: CollisionBox = DEFENSE_FACILITY_BOX,
  maxDistance = DEFENSE_INTERACT_DISTANCE
): boolean {
  return distanceToCollisionBox(position, facility) <= maxDistance;
}

export function resolveNearestInteractable(
  position: WorldPosition,
  plot: CollisionBox = ACTIVE_FARM_PLOT,
  crates: readonly CollisionBox[] = SHIPPING_CRATE_BOXES,
  plotMaxDistance = FARM_INTERACT_DISTANCE,
  crateMaxDistance = SHIPPING_INTERACT_DISTANCE,
  defense: CollisionBox = DEFENSE_FACILITY_BOX,
  defenseMaxDistance = DEFENSE_INTERACT_DISTANCE
): InteractableTarget {
  const candidates: Array<{ target: Exclude<InteractableTarget, null>; distance: number }> = [
    { target: "FARM_PLOT", distance: distanceToCollisionBox(position, plot) },
    { target: "SHIPPING_CRATE", distance: distanceToCollisionBoxes(position, crates) },
    { target: "DEFENSE_FACILITY", distance: distanceToCollisionBox(position, defense) }
  ];
  const maxDistances: Record<Exclude<InteractableTarget, null>, number> = {
    FARM_PLOT: plotMaxDistance,
    SHIPPING_CRATE: crateMaxDistance,
    DEFENSE_FACILITY: defenseMaxDistance
  };

  let nearest: Exclude<InteractableTarget, null> | null = null;
  let nearestDistance = Infinity;
  for (const candidate of candidates) {
    if (
      candidate.distance <= maxDistances[candidate.target] &&
      candidate.distance < nearestDistance
    ) {
      nearest = candidate.target;
      nearestDistance = candidate.distance;
    }
  }

  return nearest;
}

function isBlocked(
  position: WorldPosition,
  radius: number,
  obstacles: readonly CollisionBox[]
): boolean {
  return obstacles.some(
    (obstacle) => distanceToCollisionBox(position, obstacle) < radius
  );
}

export function moveWithinWorld(
  position: WorldPosition,
  vector: MovementVector,
  deltaSeconds: number,
  obstacles: readonly CollisionBox[] = WORLD_COLLISION_BOXES,
  radius = PLAYER_COLLISION_RADIUS
): WorldPosition {
  const deltaX = vector.x * PLAYER_MOVE_SPEED * deltaSeconds;
  const deltaZ = vector.y * PLAYER_MOVE_SPEED * deltaSeconds;
  const steps = Math.max(
    1,
    Math.ceil(Math.max(Math.abs(deltaX), Math.abs(deltaZ)) / COLLISION_STEP)
  );
  const stepX = deltaX / steps;
  const stepZ = deltaZ / steps;
  const next = { ...position };

  for (let i = 0; i < steps; i++) {
    const x = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, next.x + stepX));
    if (!isBlocked({ x, z: next.z }, radius, obstacles)) {
      next.x = x;
    }

    const z = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, next.z + stepZ));
    if (!isBlocked({ x: next.x, z }, radius, obstacles)) {
      next.z = z;
    }
  }

  return next;
}
