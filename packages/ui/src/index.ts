/**
 * @foumn/ui — public barrel. Import from "@foumn/ui" (never deep-import
 * a component file) so this stays the one place that defines the
 * package's surface.
 */

export { cn } from "./lib/cn";
export type {
  IssueKind,
  KitTier,
  Locale,
  PhotoPhase,
  TaskStatus,
} from "./lib/types";

export { Button, buttonVariants } from "./components/Button";
export type { ButtonProps } from "./components/Button";

export { Card, CardBody, CardHeader } from "./components/Card";
export type { CardProps } from "./components/Card";

export { StatusBadge, STATUS_BADGE_MAP } from "./components/StatusBadge";
export type { StatusBadgeEntry, StatusBadgeProps } from "./components/StatusBadge";

export { TaskCard } from "./components/TaskCard";
export type { TaskCardChecklist, TaskCardProps, TaskCardWorker } from "./components/TaskCard";

export { WorkerCard } from "./components/WorkerCard";
export type { WorkerCardProps } from "./components/WorkerCard";

export { ProgressBar } from "./components/ProgressBar";
export type { ProgressBarProps } from "./components/ProgressBar";

export { PhotoGrid } from "./components/PhotoGrid";
export type { PhotoGridProps, PhotoSlot } from "./components/PhotoGrid";

export { ChecklistItem } from "./components/ChecklistItem";
export type { ChecklistItemProps } from "./components/ChecklistItem";

export { IssueButton } from "./components/IssueButton";
export type { IssueButtonProps } from "./components/IssueButton";

export { CountdownTimer, formatCountdown } from "./components/CountdownTimer";
export type { CountdownParts, CountdownTimerProps } from "./components/CountdownTimer";

export { LangSwitch } from "./components/LangSwitch";
export type { LangSwitchProps } from "./components/LangSwitch";

export { EmptyState } from "./components/EmptyState";
export type { EmptyStateProps } from "./components/EmptyState";

export { Skeleton } from "./components/Skeleton";
export type { SkeletonProps } from "./components/Skeleton";
