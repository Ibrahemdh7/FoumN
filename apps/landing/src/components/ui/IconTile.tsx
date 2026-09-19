import { cn } from "@foumn/ui";
import { ICONS, type IconName } from "@/content/icons";

type IconTileProps = {
  icon: IconName;
  /** `accent` (default) for everything; `kit` ONLY for the consumables kit —
   * DESIGN.md reserves amber for the kit and nothing else. `ink` for neutral
   * tiles (e.g. the partner column). */
  tone?: "accent" | "kit" | "ink";
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Decorative by default; pass a label to expose the icon to AT. */
  label?: string;
};

const TONE = {
  accent: "bg-accent-soft text-accent-text",
  kit: "bg-kit-soft text-kit-text",
  ink: "bg-surface-2 text-ink",
} as const;

const SIZE = {
  sm: { tile: "size-9 rounded-lg", icon: 20 },
  md: { tile: "size-12 rounded-xl", icon: 26 },
  lg: { tile: "size-14 rounded-2xl", icon: 30 },
} as const;

/**
 * IconTile — a Phosphor duotone icon sitting on a soft-tinted square. The
 * duotone secondary layer renders at 20% of `currentColor`, so on
 * `accent-soft` it reads as a lighter turquoise wash with no extra token.
 */
export function IconTile({ icon, tone = "accent", size = "md", className, label }: IconTileProps) {
  const Icon = ICONS[icon];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        TONE[tone],
        SIZE[size].tile,
        className,
      )}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <Icon size={SIZE[size].icon} weight="duotone" />
    </span>
  );
}

/** Inline duotone icon (no tile) for list rows and pills. */
export function InlineIcon({
  icon,
  size = 18,
  className,
}: {
  icon: IconName;
  size?: number;
  className?: string;
}) {
  const Icon = ICONS[icon];
  return <Icon size={size} weight="duotone" aria-hidden className={cn("shrink-0", className)} />;
}
