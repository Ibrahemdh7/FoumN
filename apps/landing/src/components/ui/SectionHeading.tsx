import { cn } from "@foumn/ui";
import { InlineIcon } from "./IconTile";
import type { IconName } from "@/content/icons";

type SectionHeadingProps = {
  id: string;
  heading: string;
  subheading?: string;
  eyebrow?: string;
  eyebrowIcon?: IconName;
  align?: "start" | "center";
  className?: string;
};

/**
 * Shared section header: eyebrow pill (with an optional duotone icon), the
 * display-font heading, and a muted subheading. Every section below the hero
 * uses it so scale and rhythm stay identical page-wide.
 */
export function SectionHeading({
  id,
  heading,
  subheading,
  eyebrow,
  eyebrowIcon,
  align = "start",
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "max-w-2xl",
        align === "center" && "mx-auto text-center",
        className,
      )}
    >
      {eyebrow ? (
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-text",
          )}
        >
          {eyebrowIcon ? <InlineIcon icon={eyebrowIcon} size={16} /> : null}
          {eyebrow}
        </span>
      ) : null}
      <h2
        id={id}
        className={cn(
          "text-balance font-display text-3xl font-bold leading-tight text-ink sm:text-4xl",
          eyebrow && "mt-4",
        )}
      >
        {heading}
      </h2>
      {subheading ? (
        <p className="mt-3 text-pretty text-base leading-relaxed text-muted sm:text-lg">
          {subheading}
        </p>
      ) : null}
    </div>
  );
}
