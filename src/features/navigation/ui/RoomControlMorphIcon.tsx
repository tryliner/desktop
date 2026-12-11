import { MorphIcon } from "morphicons/react";
import type { IconNode } from "morphicons/react";

// lucide `user` and `users` (ISC), circles written as arcs so both are paths
const ICON_HOST_ONLY: IconNode = [
  ["path", { d: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" }],
  ["path", { d: "M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0" }],
];

const ICON_SHARED: IconNode = [
  ["path", { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" }],
  ["path", { d: "M5 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0" }],
  ["path", { d: "M22 21v-2a4 4 0 0 0-3-3.87" }],
  ["path", { d: "M16 3.13a4 4 0 0 1 0 7.75" }],
];

interface RoomControlMorphIconProps {
  shared: boolean;
  size: number;
}

export function RoomControlMorphIcon({
  shared,
  size,
}: RoomControlMorphIconProps) {
  return (
    <MorphIcon
      icon={shared ? ICON_SHARED : ICON_HOST_ONLY}
      size={size}
      spring="snappy"
      reducedMotion="user"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}
