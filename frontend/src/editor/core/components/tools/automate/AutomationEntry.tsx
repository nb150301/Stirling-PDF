import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Icon, type IconName } from "@editor/ui/Icon";
import { ToolRegistry } from "@editor/data/toolsTaxonomy";
import AutomationActionsMenu, {
  type AutomationAction,
} from "@editor/components/tools/automate/AutomationActionsMenu";
import { toolDisplayName } from "@editor/components/tools/automate/stepSummary";
import classes from "@editor/components/tools/automate/Automate.module.css";

interface AutomationEntryProps {
  title: string;
  /** Replaces the step chain on the second line (e.g. "You ran this 38 times"). */
  subtitle?: string;
  badgeIcon?: IconName;
  operations: string[];
  onClick: () => void;
  actions?: AutomationAction[];
  toolRegistry?: Partial<ToolRegistry>;
}

/**
 * A library row: icon, name, and the step chain on a muted second line, so a
 * row says what it does without hovering. The trailing chevron becomes the
 * actions menu on hover or focus.
 */
export default function AutomationEntry({
  title,
  subtitle,
  badgeIcon = "settings",
  operations,
  onClick,
  actions = [],
  toolRegistry = {},
}: AutomationEntryProps) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);

  const chain = operations.map((op, index) => (
    <span key={`${op}-${index}`} data-testid="automation-chain-step">
      {index > 0 && (
        <span className={classes.chainArrow} aria-hidden>
          →
        </span>
      )}
      {toolDisplayName(t, toolRegistry, op)}
    </span>
  ));

  return (
    <div className={classes.row} data-menu-open={menuOpen || undefined}>
      <button type="button" className={classes.rowButton} onClick={onClick}>
        <span className={classes.iconTile} aria-hidden>
          <Icon name={badgeIcon} size={16} />
        </span>
        <span className={classes.rowText}>
          <span className={classes.rowTitle}>{title}</span>
          {(subtitle || operations.length > 0) && (
            <span className={classes.rowMeta}>{subtitle ?? chain}</span>
          )}
        </span>
      </button>
      <span className={classes.rowTrailing}>
        <Icon
          name="chevron-right"
          size={16}
          className={actions.length > 0 ? classes.rowChevron : undefined}
          style={
            actions.length > 0 ? undefined : { color: "var(--c-text-subtle)" }
          }
        />
        <AutomationActionsMenu
          actions={actions}
          className={classes.rowMenu}
          onOpenChange={setMenuOpen}
          label={t("automate.entryMenu.label", "Open menu for {{title}}", {
            title,
          })}
        />
      </span>
    </div>
  );
}
