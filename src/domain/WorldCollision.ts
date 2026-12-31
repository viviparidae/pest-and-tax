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
export const WORLD_MIN_Z = -15;
export const ACTIVE_FARM_PLOT_ID = "plot-1";
export const FARM_INTERACT_DISTANCE = 1.1;
export const SHIPPING_INTERACT_DISTANCE = FARM_INTERACT_DISTANCE;
export const DEFENSE_INTERACT_DISTANCE = FARM_INTERACT_DISTANCE;
export const TAX_INTERACT_DISTANCE = FARM_INTERACT_DISTANCE;
export const NPC_INTERACT_DISTANCE = FARM_INTERACT_DISTANCE;

export type InteractableTarget =
  | "FARM_PLOT"
  | "SHIPPING_CRATE"
  | "DEFENSE_FACILITY"
  | "TAX_BOX"
  | "VILLAGER"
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

export const TAX_BOX: CollisionBox = {
  x: 2.2,
  z: -8.1,
  halfWidth: 0.42,
  halfDepth: 0.36,
  rotation: -0.1
};

export const VILLAGER_NPC_BOX: CollisionBox = {
  x: 0.55,
  z: -14.1,
  halfWidth: 0.28,
  halfDepth: 0.28,
  rotation: 0
};

export const RIVER_CENTER: WorldPosition = { x: -0.2, z: -11.2 };
export const BROKEN_BRIDGE_BOX: CollisionBox = {
  ...RIVER_CENTER,
  halfWidth: 1.2,
  halfDepth: 2,
  rotation: 0
};

const RIVER_BANK_COLLISION_BOXES: readonly CollisionBox[] = [
  { x: -5.6, z: RIVER_CENTER.z, halfWidth: 4.4, halfDepth: 1.1, rotation: 0 },
  { x: 5.6, z: RIVER_CENTER.z, halfWidth: 4.4, halfDepth: 1.1, rotation: 0 }
];

export const WORLD_COLLISION_BOXES: readonly CollisionBox[] = [
  ...FARM_PLOT_BOXES,
  ...SHIPPING_CRATE_BOXES,
  DEFENSE_FACILITY_BOX,
  TAX_BOX,
  VILLAGER_NPC_BOX,
  ...RIVER_BANK_COLLISION_BOXES,
  BROKEN_BRIDGE_BOX,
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
  plot?: CollisionBox,
  maxDistance = FARM_INTERACT_DISTANCE
): boolean {
  return plot
    ? distanceToCollisionBox(position, plot) <= maxDistance
    : resolveNearestFarmPlot(position, maxDistance) !== null;
}

export function resolveNearestFarmPlot(
  position: WorldPosition,
  maxDistance = Number.POSITIVE_INFINITY
): FarmPlotDefinition | null {
  let nearest: FarmPlotDefinition | null = null;
  let nearestDistance = maxDistance;
  for (const plot of FARM_PLOT_BOXES) {
    const distance = distanceToCollisionBox(position, plot);
    if (distance <= nearestDistance) {
      nearest = plot;
      nearestDistance = distance;
    }
  }
  return nearest;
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
  plot?: CollisionBox,
  crates: readonly CollisionBox[] = SHIPPING_CRATE_BOXES,
  plotMaxDistance = FARM_INTERACT_DISTANCE,
  crateMaxDistance = SHIPPING_INTERACT_DISTANCE,
  defense: CollisionBox = DEFENSE_FACILITY_BOX,
  defenseMaxDistance = DEFENSE_INTERACT_DISTANCE,
  taxBox: CollisionBox = TAX_BOX,
  taxMaxDistance = TAX_INTERACT_DISTANCE,
  villager: CollisionBox = VILLAGER_NPC_BOX,
  villagerMaxDistance = NPC_INTERACT_DISTANCE
): InteractableTarget {
  const nearestPlot = resolveNearestFarmPlot(position);
  const plotDistance = plot
    ? distanceToCollisionBox(position, plot)
    : nearestPlot
      ? distanceToCollisionBox(position, nearestPlot)
      : Infinity;
  const candidates: Array<{ target: Exclude<InteractableTarget, null>; distance: number }> = [
    { target: "FARM_PLOT", distance: plotDistance },
    { target: "SHIPPING_CRATE", distance: distanceToCollisionBoxes(position, crates) },
    { target: "DEFENSE_FACILITY", distance: distanceToCollisionBox(position, defense) },
    { target: "TAX_BOX", distance: distanceToCollisionBox(position, taxBox) },
    { target: "VILLAGER", distance: distanceToCollisionBox(position, villager) }
  ];
  const maxDistances: Record<Exclude<InteractableTarget, null>, number> = {
    FARM_PLOT: plotMaxDistance,
    SHIPPING_CRATE: crateMaxDistance,
    DEFENSE_FACILITY: defenseMaxDistance,
    TAX_BOX: taxMaxDistance,
    VILLAGER: villagerMaxDistance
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
  radius = PLAYER_COLLISION_RADIUS,
  bridgeOpened = false
): WorldPosition {
  const activeObstacles = bridgeOpened
    ? obstacles.filter((obstacle) => obstacle !== BROKEN_BRIDGE_BOX)
    : obstacles;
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
    if (!isBlocked({ x, z: next.z }, radius, activeObstacles)) {
      next.x = x;
    }

    const z = Math.max(WORLD_MIN_Z, Math.min(WORLD_BOUND, next.z + stepZ));
    if (!isBlocked({ x: next.x, z }, radius, activeObstacles)) {
      next.z = z;
    }
  }

  return next;
}
