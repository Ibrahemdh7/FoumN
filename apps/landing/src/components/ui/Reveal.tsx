"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

const ELEMENTS = {
  div: motion.div,
  li: motion.li,
  article: motion.article,
  section: motion.section,
  figure: motion.figure,
} as const;

type RevealProps = {
  children: ReactNode;
  className?: string;
  /** Seconds. Stagger siblings with `index * 0.08`. */
  delay?: number;
  /** Vertical travel in px; 0 turns the reveal into a pure fade. */
  y?: number;
  as?: keyof typeof ELEMENTS;
};

/**
 * In-view reveal: fades + lifts a block the first time it scrolls into view.
 * Sections stay Server Components and simply wrap blocks in <Reveal>; only
 * this thin wrapper is client-side. Under prefers-reduced-motion the root
 * MotionConfig turns the lift off and keeps a plain fade.
 */
export function Reveal({ children, className, delay = 0, y = 18, as = "div" }: RevealProps) {
  const Element = ELEMENTS[as];
  return (
    <Element
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Element>
  );
}
