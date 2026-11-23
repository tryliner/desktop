import type { ComponentProps } from "react";
import { PlayFill } from "@mingcute/react";

type PlayIconProps = ComponentProps<typeof PlayFill>;

/**
 * The play glyph used next to labels in buttons and menus. One place to tune
 * its size and optical alignment instead of every call site.
 */
export default function PlayIcon({ size = 16, ...rest }: PlayIconProps) {
  return <PlayFill size={size} {...rest} />;
}
