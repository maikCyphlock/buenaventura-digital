import {
  FLOOR_META,
  FloorNumber,
  MallStore,
  NAV_EDGES,
  NAV_NODES,
  NavEdge,
  NavNode,
  UNITS_PER_METER,
} from '../data/mallData';

export type StepDirectionIcon =
  | 'walk'
  | 'arrow-up'
  | 'arrow-forward'
  | 'arrow-back'
  | 'swap-vertical'
  | 'flag';

export interface RouteStep {
  id: string;
  instruction: string;
  detail: string;
  icon: StepDirectionIcon;
  meters: number;
  floor: FloorNumber;
  nodeIndex: number;
  targetNode: NavNode;
}

export interface ComputedRoute {
  originNode: NavNode;
  destinationStore: MallStore;
  nodes: NavNode[];
  segmentsByFloor: Record<FloorNumber, NavNode[][]>;
  totalMeters: number;
  estimatedMinutes: number;
  hasFloorChange: boolean;
  transitionNode?: NavNode;
  steps: RouteStep[];
}

export interface SimulatedPosition {
  x: number;
  y: number;
  floor: FloorNumber;
  headingDeg: number;
  remainingMeters: number;
  activeStepIndex: number;
  arrived: boolean;
}

const nodeMap = new Map<string, NavNode>();
NAV_NODES.forEach((n) => nodeMap.set(n.id, n));

interface AdjacencyItem {
  to: string;
  meters: number;
  edge: NavEdge;
}

const adjacency = new Map<string, AdjacencyItem[]>();
NAV_NODES.forEach((n) => adjacency.set(n.id, []));

function euclideanMeters(a: NavNode, b: NavNode): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.hypot(dx, dy) / UNITS_PER_METER;
}

NAV_EDGES.forEach((edge) => {
  const a = nodeMap.get(edge.from);
  const b = nodeMap.get(edge.to);
  if (!a || !b) return;
  const meters = edge.customMeters ?? euclideanMeters(a, b);
  adjacency.get(edge.from)?.push({ to: edge.to, meters, edge });
  adjacency.get(edge.to)?.push({ to: edge.from, meters, edge });
});

export function getNavNode(nodeId: string): NavNode | undefined {
  return nodeMap.get(nodeId);
}

/**
 * Computes the shortest walkable indoor route between any origin node and a target store
 * using Dijkstra's algorithm across Nivel Agrícola (1) and Nivel Granero (2).
 */
export function computeIndoorRoute(
  originNodeId: string,
  destinationStore: MallStore
): ComputedRoute | null {
  const originNode = nodeMap.get(originNodeId);
  const targetNodeId = destinationStore.doorNodeId;
  const targetNode = nodeMap.get(targetNodeId);
  if (!originNode || !targetNode) return null;

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const visited = new Set<string>();

  NAV_NODES.forEach((n) => {
    dist.set(n.id, Infinity);
    prev.set(n.id, null);
  });
  dist.set(originNodeId, 0);

  while (visited.size < NAV_NODES.length) {
    let currentId: string | null = null;
    let smallest = Infinity;
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < smallest) {
        smallest = d;
        currentId = id;
      }
    }
    if (!currentId || smallest === Infinity) break;
    if (currentId === targetNodeId) break;
    visited.add(currentId);

    const neighbors = adjacency.get(currentId) ?? [];
    for (const item of neighbors) {
      if (visited.has(item.to)) continue;
      const alt = smallest + item.meters;
      if (alt < (dist.get(item.to) ?? Infinity)) {
        dist.set(item.to, alt);
        prev.set(item.to, currentId);
      }
    }
  }

  // Reconstruct path
  const pathIds: string[] = [];
  let cursor: string | null = targetNodeId;
  while (cursor) {
    pathIds.unshift(cursor);
    cursor = prev.get(cursor) ?? null;
  }

  if (pathIds[0] !== originNodeId) return null;

  const nodes = pathIds.map((id) => nodeMap.get(id)!);
  const totalMeters = Math.max(5, Math.round(dist.get(targetNodeId) ?? 0));
  // Average relaxed indoor mall walking speed ~65 m/min
  const estimatedMinutes = Math.max(1, Math.ceil(totalMeters / 65));

  // Partition into contiguous segments per floor for clean SVG polyline rendering
  const segmentsByFloor: Record<FloorNumber, NavNode[][]> = { 1: [], 2: [] };
  let currentSeg: NavNode[] = [];
  let hasFloorChange = false;
  let transitionNode: NavNode | undefined;

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (currentSeg.length === 0) {
      currentSeg.push(node);
    } else {
      const last = currentSeg[currentSeg.length - 1];
      if (last.floor === node.floor) {
        currentSeg.push(node);
      } else {
        hasFloorChange = true;
        transitionNode = last;
        segmentsByFloor[last.floor].push(currentSeg);
        currentSeg = [node];
      }
    }
  }
  if (currentSeg.length > 0) {
    segmentsByFloor[currentSeg[0].floor].push(currentSeg);
  }

  const steps = buildTurnByTurnSteps(nodes, destinationStore);

  return {
    originNode,
    destinationStore,
    nodes,
    segmentsByFloor,
    totalMeters,
    estimatedMinutes,
    hasFloorChange,
    transitionNode,
    steps,
  };
}

function getTurnInstruction(
  prev: NavNode,
  curr: NavNode,
  next: NavNode
): { verb: string; icon: StepDirectionIcon } {
  const v1x = curr.x - prev.x;
  const v1y = curr.y - prev.y;
  const v2x = next.x - curr.x;
  const v2y = next.y - curr.y;

  const len1 = Math.hypot(v1x, v1y);
  const len2 = Math.hypot(v2x, v2y);
  if (len1 < 1 || len2 < 1) {
    return { verb: 'Continúa recto', icon: 'arrow-up' };
  }

  // In SVG screen coords (+X right, +Y down), positive cross product = clockwise = RIGHT turn
  const cross = (v1x * v2y - v1y * v2x) / (len1 * len2);
  const dot = (v1x * v2x + v1y * v2y) / (len1 * len2);

  if (dot > 0.78) {
    return { verb: 'Continúa recto', icon: 'arrow-up' };
  }
  if (cross > 0.25) {
    return { verb: 'Gira a la derecha', icon: 'arrow-forward' };
  }
  if (cross < -0.25) {
    return { verb: 'Gira a la izquierda', icon: 'arrow-back' };
  }
  return { verb: 'Continúa recto', icon: 'arrow-up' };
}

function buildTurnByTurnSteps(
  nodes: NavNode[],
  destinationStore: MallStore
): RouteStep[] {
  if (nodes.length <= 1) {
    return [
      {
        id: 'step-arrived',
        instruction: `Ya estás en ${destinationStore.name}`,
        detail: `${destinationStore.levelLabel} · ${destinationStore.local}`,
        icon: 'flag',
        meters: 0,
        floor: destinationStore.floor,
        nodeIndex: 0,
        targetNode: nodes[0],
      },
    ];
  }

  const steps: RouteStep[] = [];
  let accumulatedMeters = 0;

  for (let i = 1; i < nodes.length; i++) {
    const prev = nodes[i - 1];
    const curr = nodes[i];
    const isLast = i === nodes.length - 1;

    // Floor transition step
    if (prev.floor !== curr.floor) {
      const goingUp = curr.floor > prev.floor;
      const targetFloorName = FLOOR_META[curr.floor].name;
      const via =
        curr.kind === 'elevator'
          ? 'el Ascensor Panorámico'
          : curr.label;
      steps.push({
        id: `step-floor-${i}`,
        instruction: `${goingUp ? 'Sube' : 'Baja'} al ${targetFloorName}`,
        detail: `Usa ${via}`,
        icon: 'swap-vertical',
        meters: 14,
        floor: curr.floor,
        nodeIndex: i,
        targetNode: curr,
      });
      accumulatedMeters = 0;
      continue;
    }

    const segMeters = Math.round(euclideanMeters(prev, curr));
    accumulatedMeters += segMeters;

    if (isLast) {
      let approach = 'Llega a';
      let icon: StepDirectionIcon = 'flag';
      if (i >= 2 && nodes[i - 2].floor === prev.floor) {
        const turn = getTurnInstruction(nodes[i - 2], prev, curr);
        if (turn.icon === 'arrow-forward') {
          approach = 'Gira a la derecha hacia';
          icon = 'arrow-forward';
        } else if (turn.icon === 'arrow-back') {
          approach = 'Gira a la izquierda hacia';
          icon = 'arrow-back';
        }
      }
      steps.push({
        id: `step-dest-${i}`,
        instruction: `${approach} ${destinationStore.name}`,
        detail: `${destinationStore.levelLabel} · ${destinationStore.local}`,
        icon,
        meters: Math.max(3, accumulatedMeters),
        floor: curr.floor,
        nodeIndex: i,
        targetNode: curr,
      });
      accumulatedMeters = 0;
      continue;
    }

    const next = nodes[i + 1];
    // If next step is a floor change, flush the walk to the escalator/elevator
    if (next.floor !== curr.floor) {
      steps.push({
        id: `step-walk-vc-${i}`,
        instruction: `Dirígete a ${curr.label}`,
        detail: `${FLOOR_META[curr.floor].name} · ${Math.max(4, accumulatedMeters)} m`,
        icon: i === 1 ? 'walk' : 'arrow-up',
        meters: Math.max(4, accumulatedMeters),
        floor: curr.floor,
        nodeIndex: i,
        targetNode: curr,
      });
      accumulatedMeters = 0;
      continue;
    }

    const turn = getTurnInstruction(prev, curr, next);
    if (turn.icon !== 'arrow-up' || i === 1) {
      const label =
        i === 1
          ? `Camina hacia ${curr.label}`
          : `${turn.verb} en ${curr.label}`;
      steps.push({
        id: `step-turn-${i}`,
        instruction: label,
        detail: `${FLOOR_META[curr.floor].name} · ${Math.max(4, accumulatedMeters)} m`,
        icon: i === 1 ? 'walk' : turn.icon,
        meters: Math.max(4, accumulatedMeters),
        floor: curr.floor,
        nodeIndex: i,
        targetNode: curr,
      });
      accumulatedMeters = 0;
    }
  }

  return steps;
}

/**
 * Interpolates a smooth walking position along the computed route for the Uber-style
 * live navigation simulation (progress: 0 -> 1).
 */
export function sampleRoutePosition(
  route: ComputedRoute,
  progress: number
): SimulatedPosition {
  const clamped = Math.max(0, Math.min(1, progress));
  const nodes = route.nodes;
  if (nodes.length < 2) {
    return {
      x: nodes[0].x,
      y: nodes[0].y,
      floor: nodes[0].floor,
      headingDeg: 0,
      remainingMeters: 0,
      activeStepIndex: 0,
      arrived: true,
    };
  }

  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const len = a.floor !== b.floor ? 14 : euclideanMeters(a, b);
    segLengths.push(len);
    totalLen += len;
  }

  const targetDist = clamped * totalLen;
  let walked = 0;
  let segIdx = 0;

  for (let i = 0; i < segLengths.length; i++) {
    if (walked + segLengths[i] >= targetDist || i === segLengths.length - 1) {
      segIdx = i;
      break;
    }
    walked += segLengths[i];
  }

  const a = nodes[segIdx];
  const b = nodes[segIdx + 1];
  const segLen = Math.max(0.001, segLengths[segIdx]);
  const localT = Math.max(0, Math.min(1, (targetDist - walked) / segLen));

  const x = a.floor === b.floor ? a.x + (b.x - a.x) * localT : b.x;
  const y = a.floor === b.floor ? a.y + (b.y - a.y) * localT : b.y;
  const floor = localT >= 0.5 ? b.floor : a.floor;

  const headingRad = Math.atan2(b.y - a.y, b.x - a.x);
  const headingDeg = (headingRad * 180) / Math.PI + 90;

  const remainingMeters = Math.max(0, Math.round(totalLen - targetDist));

  // Find active turn-by-turn step whose target node is ahead of current segment
  let activeStepIndex = route.steps.length - 1;
  for (let s = 0; s < route.steps.length; s++) {
    if (route.steps[s].nodeIndex >= segIdx + 1) {
      activeStepIndex = s;
      break;
    }
  }

  return {
    x,
    y,
    floor,
    headingDeg,
    remainingMeters,
    activeStepIndex,
    arrived: clamped >= 0.995,
  };
}
