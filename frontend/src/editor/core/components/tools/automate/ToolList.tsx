import { Fragment, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { Loader, Menu } from "@mantine/core";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { Button } from "@editor/ui/Button";
import { Icon } from "@editor/ui/Icon";
import { AutomationTool } from "@editor/types/automation";
import { ToolRegistry } from "@editor/data/toolsTaxonomy";
import { ToolId } from "@editor/types/toolId";
import ToolSelector from "@editor/components/tools/automate/ToolSelector";
import AutomationStepCard, {
  StepConnector,
} from "@editor/components/tools/automate/AutomationStepCard";
import {
  defaultParametersFor,
  summariseStepParameters,
  toolDisplayName,
} from "@editor/components/tools/automate/stepSummary";
import classes from "@editor/components/tools/automate/Automate.module.css";

function scrollIntoViewOnMount(element: HTMLElement | null) {
  element?.scrollIntoView?.({ block: "nearest" });
}

interface ToolListProps {
  steps: AutomationTool[];
  toolRegistry: Partial<ToolRegistry>;
  /** The one step whose settings are open, or null. */
  expandedStepId: string | null;
  /** A step just added: its picker opens straight away. */
  pickerStepId?: string | null;
  isStepReady: (step: AutomationTool) => boolean;
  onToggleSettings: (stepId: string) => void;
  onSelectTool: (index: number, operation: string) => void;
  onParameterChange: (index: number, key: string, value: unknown) => void;
  onChangeTool: (index: number) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, delta: -1 | 1) => void;
  onAdd: () => void;
}

/** The builder's step list: numbered cards, settings inline, actions per step. */
export default function ToolList({
  steps,
  toolRegistry,
  expandedStepId,
  pickerStepId = null,
  isStepReady,
  onToggleSettings,
  onSelectTool,
  onParameterChange,
  onChangeTool,
  onRemove,
  onMove,
  onAdd,
}: ToolListProps) {
  const { t } = useTranslation();

  const renderStep = (step: AutomationTool, index: number) => {
    if (!step.operation) {
      return (
        <AutomationStepCard
          index={index}
          title={
            <span style={{ color: "var(--c-text-muted)", fontWeight: 400 }}>
              {t("automate.steps.chooseTool", "Choose a tool")}
            </span>
          }
          actions={
            <ActionIcon
              variant="tertiary"
              accent="neutral"
              size="sm"
              onClick={() => onRemove(index)}
              aria-label={t("automate.steps.remove", "Remove step")}
              title={t("automate.steps.remove", "Remove step")}
            >
              <Icon name="x" size={16} />
            </ActionIcon>
          }
        >
          <div
            className={classes.stepPicker}
            ref={step.id === pickerStepId ? scrollIntoViewOnMount : undefined}
          >
            <ToolSelector
              onSelect={(operation) => onSelectTool(index, operation)}
              excludeTools={["automate"]}
              toolRegistry={toolRegistry}
              placeholder={t("automate.steps.searchTools", "Search tools…")}
              defaultOpen={step.id === pickerStepId}
            />
          </div>
        </AutomationStepCard>
      );
    }

    const entry = toolRegistry[step.operation as ToolId];
    const SettingsComponent = entry?.automationSettings;
    const expanded = expandedStepId === step.id && Boolean(SettingsComponent);
    const ready = isStepReady(step);
    const summary = summariseStepParameters(
      t,
      step.parameters,
      defaultParametersFor(toolRegistry, step.operation),
    );
    const settingsLabel = t("automate.steps.settings", "Step settings");
    const moveUpLabel = t("automate.steps.moveUp", "Move up");
    const moveDownLabel = t("automate.steps.moveDown", "Move down");

    const meta = !ready ? (
      <button
        type="button"
        className={classes.warningChip}
        onClick={() => {
          if (!expanded) onToggleSettings(step.id);
        }}
      >
        <Icon name="triangle-alert" size={12} />
        {t("automate.steps.needsSettings", "Needs settings")}
      </button>
    ) : (
      (summary ?? t("automate.steps.defaultSettings", "Default settings"))
    );

    return (
      <AutomationStepCard
        index={index}
        title={toolDisplayName(t, toolRegistry, step.operation)}
        meta={meta}
        expanded={expanded}
        needsSettings={!ready}
        actions={
          <>
            {steps.length > 1 && (
              <>
                <ActionIcon
                  variant="tertiary"
                  accent="neutral"
                  size="sm"
                  className={classes.stepMove}
                  disabled={index === 0}
                  onClick={() => onMove(index, -1)}
                  aria-label={moveUpLabel}
                  title={moveUpLabel}
                >
                  <Icon name="arrow-up" size={16} />
                </ActionIcon>
                <ActionIcon
                  variant="tertiary"
                  accent="neutral"
                  size="sm"
                  className={classes.stepMove}
                  disabled={index === steps.length - 1}
                  onClick={() => onMove(index, 1)}
                  aria-label={moveDownLabel}
                  title={moveDownLabel}
                >
                  <Icon name="arrow-down" size={16} />
                </ActionIcon>
              </>
            )}
            {SettingsComponent && (
              <ActionIcon
                variant="tertiary"
                accent="neutral"
                size="sm"
                onClick={() => onToggleSettings(step.id)}
                aria-label={settingsLabel}
                aria-expanded={expanded}
                title={settingsLabel}
              >
                <Icon name="sliders-horizontal" size={16} />
              </ActionIcon>
            )}
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon
                  variant="tertiary"
                  accent="neutral"
                  size="sm"
                  aria-label={t("automate.steps.menu", "More for step {{n}}", {
                    n: index + 1,
                  })}
                >
                  <Icon name="ellipsis-vertical" size={16} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item
                  leftSection={<Icon name="arrow-up" size={16} />}
                  disabled={index === 0}
                  onClick={() => onMove(index, -1)}
                >
                  {t("automate.steps.moveUp", "Move up")}
                </Menu.Item>
                <Menu.Item
                  leftSection={<Icon name="arrow-down" size={16} />}
                  disabled={index === steps.length - 1}
                  onClick={() => onMove(index, 1)}
                >
                  {t("automate.steps.moveDown", "Move down")}
                </Menu.Item>
                <Menu.Item
                  leftSection={<Icon name="replace" size={16} />}
                  onClick={() => onChangeTool(index)}
                >
                  {t("automate.steps.changeTool", "Change tool")}
                </Menu.Item>
                <Menu.Divider />
                <Menu.Item
                  leftSection={<Icon name="trash" size={16} />}
                  style={{ color: "var(--c-danger)" }}
                  onClick={() => onRemove(index)}
                >
                  {t("automate.steps.remove", "Remove step")}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </>
        }
      >
        {expanded && SettingsComponent && (
          <div className={classes.stepSettings}>
            <Suspense fallback={<Loader size="sm" />}>
              <SettingsComponent
                parameters={{
                  ...defaultParametersFor(toolRegistry, step.operation),
                  ...(step.parameters ?? {}),
                }}
                onParameterChange={(key, value) =>
                  onParameterChange(index, String(key), value)
                }
                disabled={false}
              />
            </Suspense>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onToggleSettings(step.id)}
              style={{ alignSelf: "flex-end" }}
            >
              {t("automate.steps.done", "Done")}
            </Button>
          </div>
        )}
      </AutomationStepCard>
    );
  };

  return (
    <div className={classes.section}>
      <span className={classes.fieldLabel}>
        {t("automate.steps.label", "Steps")}
      </span>
      <p className={classes.hint}>
        {t("automate.steps.hint", "Steps run in order, top to bottom.")}
      </p>
      <div className={classes.stepList} style={{ marginTop: "0.375rem" }}>
        {steps.map((step, index) => (
          <Fragment key={step.id}>
            {index > 0 && <StepConnector />}
            {renderStep(step, index)}
          </Fragment>
        ))}
      </div>
      <button type="button" className={classes.addStep} onClick={onAdd}>
        <Icon name="plus" size={16} />
        {t("automate.steps.add", "Add step")}
      </button>
    </div>
  );
}
