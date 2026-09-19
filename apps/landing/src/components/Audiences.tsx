import { audiences } from "@/content";
import type { IconName } from "@/content/icons";
import { Dots } from "./ui/Backdrop";
import { IconTile, InlineIcon } from "./ui/IconTile";
import { Reveal } from "./ui/Reveal";
import { SectionHeading } from "./ui/SectionHeading";
import { BuildingsScene, VanScene } from "./illustrations/AudienceScenes";

export function Audiences() {
  return (
    <section
      id="partners"
      aria-labelledby="audiences-heading"
      className="relative overflow-hidden bg-surface"
    >
      <Dots className="opacity-50" />
      <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading
          id="audiences-heading"
          eyebrow={audiences.eyebrow}
          eyebrowIcon="UsersThree"
          heading={audiences.heading}
          subheading={audiences.subheading}
          align="center"
        />

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <AudienceCard
            {...audiences.host}
            scene={<BuildingsScene label={audiences.host.illustrationAria} />}
            tone="accent"
          />
          <AudienceCard
            {...audiences.partner}
            scene={<VanScene label={audiences.partner.illustrationAria} className="rtl:-scale-x-100" />}
            tone="ink"
            delay={0.1}
          />
        </div>
      </div>
    </section>
  );
}

type Item = { icon: IconName; label: string };

function AudienceCard({
  icon,
  title,
  wants,
  wantsList,
  gets,
  getsList,
  scene,
  tone,
  delay = 0,
}: {
  icon: IconName;
  title: string;
  wants: string;
  wantsList: Item[];
  gets: string;
  getsList: Item[];
  scene: React.ReactNode;
  tone: "accent" | "ink";
  delay?: number;
}) {
  return (
    <Reveal
      as="article"
      delay={delay}
      className="flex flex-col overflow-hidden rounded-2xl border border-line bg-bg shadow-sm"
    >
      <div className="relative h-44 border-b border-line bg-surface-2/60 p-4">
        {scene}
        <IconTile
          icon={icon}
          tone={tone}
          size="md"
          className="absolute bottom-4 start-4 border border-line bg-surface shadow-md"
        />
      </div>

      <div className="flex flex-1 flex-col gap-6 p-6 sm:p-8">
        <h3 className="font-display text-2xl font-bold text-ink">{title}</h3>

        <div>
          <p className="text-xs font-semibold text-muted">{wants}</p>
          <ul className="mt-2.5 flex flex-col gap-2">
            {wantsList.map((item) => (
              <li key={item.label} className="flex items-center gap-2.5 text-sm text-muted">
                <InlineIcon icon={item.icon} size={20} className="text-muted" />
                {item.label}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <p className="text-xs font-semibold text-accent-text">{gets}</p>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {getsList.map((item) => (
              <li key={item.label} className="flex items-center gap-2.5 text-sm text-ink">
                <IconTile icon={item.icon} tone={tone} size="sm" />
                {item.label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Reveal>
  );
}
