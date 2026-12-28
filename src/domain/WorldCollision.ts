export interface CollisionBox {
  x: number;
  z: number;
  halfWidth: number;
  halfDepth: number;
  rotation: number;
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

export const WORLD_COLLISION_BOXES: readonly CollisionBox[] = [
  { x: -4.1, z: -1.7, halfWidth: 0.95, halfDepth: 0.95, rotation: 0.04 },
  { x: -6.35, z: -1.45, halfWidth: 0.95, halfDepth: 0.95, rotation: -0.03 },
  { x: -4, z: 0.65, halfWidth: 0.95, halfDepth: 0.95, rotation: -0.02 },
  { x: -6.25, z: 0.9, halfWidth: 0.95, halfDepth: 0.95, rotation: 0.05 },
  { x: 3.4, z: -1.6, halfWidth: 0.46, halfDepth: 0.33, rotation: 0.16 },
  { x: 4.35, z: -1.15, halfWidth: 0.46, halfDepth: 0.33, rotation: -0.22 },
  { x: 3.82, z: -1.38, halfWidth: 0.46, halfDepth: 0.33, rotation: 0.09 },
  { x: 5.7, z: -6.5, halfWidth: 2.24, halfDepth: 1.92, rotation: -0.1 },
  { x: -5.9, z: -6.8, halfWidth: 1.99, halfDepth: 1.82, rotation: 0.13 }
];

const COLLISION_STEP = 0.1;

function isBlocked(
  position: WorldPosition,
  radius: number,
  obstacles: readonly CollisionBox[]
): boolean {
  return obstacles.some((obstacle) => {
    const dx = position.x - obstacle.x;
    const dz = position.z - obstacle.z;
    const cos = Math.cos(obstacle.rotation);
    const sin = Math.sin(obstacle.rotation);
    const localX = dx * cos + dz * sin;
    const localZ = -dx * sin + dz * cos;
    const outsideX = Math.max(Math.abs(localX) - obstacle.halfWidth, 0);
    const outsideZ = Math.max(Math.abs(localZ) - obstacle.halfDepth, 0);

    return outsideX * outsideX + outsideZ * outsideZ < radius * radius;
  });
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
