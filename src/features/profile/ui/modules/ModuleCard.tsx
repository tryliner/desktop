import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/shared/lib";
import { useTranslation } from "@/languages";
import type { ProfileRange, ProfileTrack } from "../../model/types";
import { FadeImage } from "./FadeImage";
import { TrackArtistsLink } from "./ProfileLinks";

interface ModuleCardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: ReactNode;
  action?: ReactNode;
  /** blurred art behind the content, usually the first cover */
  glow?: ReactNode;
}

export const MODULE_SURFACE =
  "bg-white not-dark:[--text-tertiary:rgb(0_0_0/0.58)] dark:bg-fill-subtle";

export function ModuleCard({
  title,
  action,
  glow,
  className,
  children,
  ...rest
}: ModuleCardProps) {
  return (
    <section
      className={cn(
        "relative isolate flex min-w-0 flex-col gap-3 overflow-hidden rounded-item p-3",
        MODULE_SURFACE,
        className,
      )}
      {...rest}
    >
      {glow}
      {title || action ? (
        <header className="relative z-10 flex min-w-0 items-baseline justify-between gap-3">
          {title ? (
            <h3 className="m-0 truncate text-xl font-[600] tracking-[-0.04em] text-text-primary/80">
              {title}
            </h3>
          ) : null}
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function RangedTitle({
  title,
  range,
}: {
  title: string;
  range?: ProfileRange;
}) {
  const { t } = useTranslation();
  return (
    <>
      {title}
      {range ? (
        <span className="ml-2 text-label font-[500] tracking-normal text-text-tertiary">
          {t(`profile.range_${range}`)}
        </span>
      ) : null}
    </>
  );
}

interface ModuleGlowProps {
  src?: string;
  color?: string;
  className?: string;
}

export function ModuleGlow({ src, color, className }: ModuleGlowProps) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute -inset-x-10 -bottom-6 -z-10 hidden h-[72%] blur-[50px] saturate-[1.6] [mask-image:linear-gradient(to_top,black_30%,transparent_100%)] dark:block",
        className,
      )}
      style={color ? { backgroundColor: color } : undefined}
    >
      {src ? (
        <FadeImage
          src={src}
          className="size-full bg-transparent"
          imgClassName="scale-110"
          skeletonClassName="hidden"
        />
      ) : null}
    </div>
  );
}

export function TrackCover({
  src,
  className,
}: {
  src?: string;
  className?: string;
}) {
  const shape = cn("size-8 shrink-0 rounded-control", className);
  if (!src) return <div aria-hidden className={cn(shape, "bg-fill-strong")} />;
  return <FadeImage src={src} className={shape} />;
}

interface TrackTextProps {
  track: ProfileTrack;
  className?: string;
  titleClassName?: string;
  artistClassName?: string;
}

export function TrackText({
  track,
  className,
  titleClassName,
  artistClassName,
}: TrackTextProps) {
  return (
    <div
      className={cn("flex min-w-0 flex-col gap-0.5 leading-tight", className)}
    >
      <span
        className={cn(
          "truncate text-label font-[500] text-text-primary",
          titleClassName,
        )}
      >
        {track.title}
      </span>
      <TrackArtistsLink
        track={track}
        className={cn("text-caption text-text-secondary", artistClassName)}
      />
    </div>
  );
}
