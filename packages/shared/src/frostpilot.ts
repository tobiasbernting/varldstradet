// Route eligibility for the optional Frost lesson. This only selects a lane; it
// does not mutate the route or enable the unfinished encounter.
import type { RouteNode, RoutePlan } from './runmap.ts';

/** A reachable row-six lane that can be replaced without losing a shop or the ordinary bypass. */
export function frostPilotLane(route: RoutePlan): RouteNode | undefined {
  if (route.dungeon !== 'frost') return undefined;
  const mini = route.nodes.find((node) => node.row === 5);
  if (!mini) return undefined;
  const reachable = route.nodes.filter((node) => node.row === 6 && mini.next.includes(node.id));
  const shops = route.nodes.filter((node) => node.row >= 6 && node.row <= 8 && node.kind === 'shop').length;
  return reachable.find((node) => {
    if (node.kind === 'rest' || (node.kind === 'shop' && shops <= 1)) return false;
    return reachable.some((other) => other.id !== node.id && (other.kind === 'flock' || other.kind === 'rest'));
  });
}
