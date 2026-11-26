import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Icon, type IconName } from "@editor/ui/Icon";
import AutomationActionsMenu, {
  type AutomationAction,
} from "@editor/components/tools/automate/AutomationActionsMenu";
import classes from "@editor/components/tools/automate/Automate.module.css";

interface AutomationEntryProps {
  title: string;
  badgeIcon?: IconName;
  onClick: () => void;
  actions?: AutomationAction[];
}

/**
 * A library row: icon and name. The trailing chevron becomes the actions menu
 * on hover or focus.
 */
export default function AutomationEntry({
  title,
  badgeIcon = "settings",
  onClick,
  actions = [],
}: AutomationEntryProps) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className={classes.row} data-menu-open={menuOpen || undefined}>
      <button type="button" className={classes.rowButton} onClick={onClick}>
        <span className={classes.iconTile} aria-hidden>
          <Icon name={badgeIcon} size={16} />
        </span>
        <span className={classes.rowText}>
          <span className={classes.rowTitle}>{title}</span>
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
