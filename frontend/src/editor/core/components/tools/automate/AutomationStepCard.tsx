import type { ReactNode } from "react";
import { Loader } from "@mantine/core";
import { Icon } from "@editor/ui/Icon";
import type { ExecutionStep } from "@editor/types/automation";
import classes from "@editor/components/tools/automate/Automate.module.css";

interface AutomationStepCardProps {
  /** Zero-based; shown one-based in the step badge. */
  index: number;
  title: ReactNode;
  meta?: ReactNode;
  status?: ExecutionStep["status"];
  actions?: ReactNode;
  expanded?: boolean;
  /** Draws the card and its number in the warning colour until it is opened. */
  needsSettings?: boolean;
  /** Rendered under the head: the tool picker, the settings, or a step error. */
  children?: ReactNode;
}

function StepBadge({
  index,
  status,
}: {
  index: number;
  status: ExecutionStep["status"];
}) {
  return (
    <span className={classes.stepIndex} data-status={status} aria-hidden>
      {status === "completed" ? (
        <Icon name="check" size={12} />
      ) : status === "error" ? (
        <Icon name="x" size={12} />
      ) : status === "running" ? (
        <Loader size={10} color="currentColor" />
      ) : (
        index + 1
      )}
    </span>
  );
}

/** One step, drawn the same in the builder and the workspace. */
export default function AutomationStepCard({
  index,
  title,
  meta,
  status = "pending",
  actions,
  expanded = false,
  needsSettings = false,
  children,
}: AutomationStepCardProps) {
  return (
    <div
      className={classes.stepCard}
      data-expanded={expanded || undefined}
      data-needs-settings={needsSettings || undefined}
      data-status={status}
      data-testid="automation-step-card"
    >
      <div className={classes.stepHead}>
        <StepBadge index={index} status={status} />
        <div className={classes.stepText}>
          <span className={classes.stepTitle}>{title}</span>
          {meta && <span className={classes.stepMeta}>{meta}</span>}
        </div>
        {actions && <div className={classes.stepActions}>{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function StepConnector() {
  return <div className={classes.stepConnector} aria-hidden />;
}
