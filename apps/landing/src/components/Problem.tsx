import { problem } from "@/content";
import { Dots } from "./ui/Backdrop";
import { IconTile } from "./ui/IconTile";
import { Reveal } from "./ui/Reveal";
import { SectionHeading } from "./ui/SectionHeading";
import { ChaosScene, EvidenceGapScene, WindowScene } from "./illustrations/ProblemScenes";

const SCENES = [ChaosScene, WindowScene, EvidenceGapScene] as const;

export function Problem() {
  return (
    <section aria-labelledby="problem-heading" className="relative overflow-hidden bg-bg">
      <Dots className="opacity-60" />
      <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading
          id="problem-heading"
          eyebrow={problem.eyebrow}
          eyebrowIcon="ChatCircleDots"
          heading={problem.heading}
          subheading={problem.subheading}
        />

        <ul className="mt-12 grid gap-6 md:grid-cols-3">
          {problem.cards.map((card, index) => {
            const Scene = SCENES[index] ?? ChaosScene;
            return (
              <Reveal
                as="li"
                key={card.title}
                delay={index * 0.1}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative h-40 border-b border-line bg-surface-2/50 p-4">
                  <Scene label={card.sceneAria} />
                </div>
                <div className="flex flex-1 flex-col gap-3 p-6">
                  <IconTile icon={card.icon} />
                  <h3 className="font-display text-xl font-bold text-ink">{card.title}</h3>
                  <p className="text-sm leading-relaxed text-muted">{card.body}</p>
                </div>
              </Reveal>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
