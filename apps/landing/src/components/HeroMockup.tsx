"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { cn, TaskCard, WorkerCard } from "@foumn/ui";
import { hero } from "@/content";
import { HERO_SEQUENCE, heroStepAt } from "@/lib/hero-timeline";
import { InlineIcon } from "./ui/IconTile";

const LAST = HERO_SEQUENCE.length - 1;

/**
 * "لوحة اليوم" — a live product mockup. One turnover task walks through the
 * real state machine (HERO_SEQUENCE) using the shared @foumn/ui TaskCard,
 * StatusBadge and WorkerCard, so what the visitor sees is literally what the
 * host portal renders. The loop only runs while in view and freezes on the
 * final "completed" frame when the visitor prefers reduced motion.
 */
export function HeroMockup() {
  const { mockup } = hero;
  const rootRef = useRef<HTMLDivElement>(null);
  const inView = useInView(rootRef, { amount: 0.35 });
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduceMotion) {
      setIndex(LAST);
      return;
    }
    if (!inView) return;
    const start = performance.now();
    const id = window.setInterval(() => {
      setIndex(heroStepAt(performance.now() - start));
    }, 200);
    return () => window.clearInterval(id);
  }, [inView, reduceMotion]);

  const step = HERO_SEQUENCE[index] ?? HERO_SEQUENCE[0]!;

  return (
    <div ref={rootRef} className="relative mx-auto w-full max-w-[26rem]">
      {/* Floating context chips — CSS float, neutralised by reduced-motion. */}
      <div className="absolute -top-5 end-2 z-20 animate-float">
        <Chip icon={mockup.partnerChip.icon} label={mockup.partnerChip.label} />
      </div>
      <div className="absolute -bottom-8 start-1 z-20 animate-float-delayed sm:-start-4">
        <Chip
          icon={mockup.invoiceChip.icon}
          label={mockup.invoiceChip.label}
          sub={mockup.invoiceChip.sub}
        />
      </div>

      <div
        role="img"
        aria-label={mockup.ariaLabel}
        className="relative overflow-hidden rounded-2xl border border-line bg-surface shadow-lg"
      >
        {/* Board header */}
        <div className="flex items-center justify-between gap-3 border-b border-line bg-surface-2/60 px-5 py-3.5">
          <div>
            <p className="font-display text-sm font-bold text-ink">{mockup.boardTitle}</p>
            <p className="text-xs text-muted">{mockup.dateLabel}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-text">
            <InlineIcon icon="CalendarDots" size={15} />
            {mockup.departures}
          </span>
        </div>

        {/* Week strip */}
        <ol aria-label={mockup.calendarAria} className="grid grid-cols-7 gap-1 px-4 pt-4">
          {mockup.week.map((cell) => (
            <li
              key={cell.day}
              aria-current={cell.today ? "date" : undefined}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-center",
                cell.today ? "bg-accent text-accent-ink shadow-sm" : "text-ink",
              )}
            >
              <span className={cn("text-[10px]", cell.today ? "text-accent-ink/80" : "text-muted")}>
                {cell.weekday}
              </span>
              <span className="font-display text-sm font-semibold leading-none">{cell.day}</span>
              <span
                aria-hidden
                className={cn(
                  "mt-0.5 size-1 rounded-full",
                  cell.departure ? (cell.today ? "bg-accent-ink" : "bg-accent") : "bg-transparent",
                )}
              />
            </li>
          ))}
        </ol>

        {/* The task, rendered with the product's own components */}
        <div className="flex flex-col gap-3 p-4 pt-4">
          <motion.div layout transition={{ layout: { duration: 0.35, ease: "easeOut" } }}>
            <TaskCard
              propertyLabel={mockup.task.propertyLabel}
              district={mockup.task.district}
              status={step.status}
              window={mockup.task.window}
              checklist={
                step.checklistDone > 0 || step.status === "in_progress"
                  ? { done: step.checklistDone, total: step.checklistTotal }
                  : null
              }
              kitTier="basic"
              className="shadow-none"
            />
          </motion.div>

          <AnimatePresence initial={false}>
            {step.showWorker ? (
              <motion.div
                key="worker"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              >
                <WorkerCard
                  name={mockup.task.worker.name}
                  partnerName={mockup.task.worker.partnerName}
                  verified
                  className="bg-surface-2/60"
                />
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* Status stepper */}
        <div className="border-t border-line bg-surface-2/50 px-4 py-3">
          <ol aria-label={mockup.stepsAria} className="flex items-center justify-between">
            {HERO_SEQUENCE.map((item, i) => {
              const state = i < index ? "done" : i === index ? "active" : "todo";
              return (
                <li
                  key={item.status}
                  aria-current={state === "active" ? "step" : undefined}
                  aria-label={item.label}
                  className="flex flex-1 items-center last:flex-none"
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors duration-300",
                      state === "active" && "border-accent bg-accent text-accent-ink shadow-md",
                      state === "done" && "border-status-done/30 bg-status-done-soft text-status-done-text",
                      state === "todo" && "border-line bg-surface text-muted",
                    )}
                  >
                    <InlineIcon icon={item.icon} size={16} />
                  </span>
                  {i < LAST ? (
                    <span
                      aria-hidden
                      className={cn(
                        "mx-1 h-0.5 flex-1 rounded-full transition-colors duration-300",
                        i < index ? "bg-status-done" : "bg-line",
                      )}
                    />
                  ) : null}
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-center text-xs text-muted" aria-hidden>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={step.status}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="inline-block font-semibold text-ink"
              >
                {step.label}
              </motion.span>
            </AnimatePresence>
          </p>
        </div>
      </div>

      {/* WhatsApp completion notification */}
      <AnimatePresence>
        {step.notify ? (
          <motion.div
            key="notification"
            role="status"
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            className="absolute -top-3 start-2 z-30 w-[min(19rem,calc(100%-1rem))] sm:-start-8"
          >
            <div className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-3 shadow-lg">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-status-done-soft text-status-done-text">
                <InlineIcon icon={mockup.notification.icon} size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-muted">{mockup.notification.app}</p>
                  <span className="text-[11px] text-muted">{mockup.notification.time}</span>
                </div>
                <p className="truncate text-sm font-semibold text-ink">{mockup.notification.title}</p>
                <p className="text-xs text-muted">{mockup.notification.body}</p>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function Chip({
  icon,
  label,
  sub,
}: {
  icon: (typeof hero.mockup.partnerChip)["icon"];
  label: string;
  sub?: string;
}) {
  return (
    <span className="flex items-center gap-2 rounded-full border border-line bg-surface py-1.5 pe-3.5 ps-1.5 shadow-md">
      <span className="flex size-7 items-center justify-center rounded-full bg-accent-soft text-accent-text">
        <InlineIcon icon={icon} size={16} />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-xs font-semibold text-ink">{label}</span>
        {sub ? <span className="text-[10px] text-muted">{sub}</span> : null}
      </span>
    </span>
  );
}
