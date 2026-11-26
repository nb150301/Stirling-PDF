import { Fragment, useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Text } from "@mantine/core";
import { Button } from "@editor/ui/Button";
import { Icon, type IconName } from "@editor/ui/Icon";
import { useFilesModalContext } from "@editor/contexts/FilesModalContext";
import { useConnectedServer } from "@editor/hooks/useConnectedServer";
import { useViewScopedFiles } from "@editor/hooks/tools/shared/useViewScopedFiles";
import { useToolRegistry } from "@editor/contexts/ToolRegistryContext";
import { AutomationConfig, ExecutionStep } from "@editor/types/automation";
import { EXECUTION_STATUS } from "@editor/constants/automation";
import { useResourceCleanup } from "@editor/utils/resourceManager";
import type { useAutomateOperation } from "@editor/hooks/tools/automate/useAutomateOperation";
import { createFilesToolStep } from "@editor/components/tools/shared/FilesToolStep";
import { createReviewToolStep } from "@editor/components/tools/shared/ReviewToolStep";
import AutomatePanelHeader from "@editor/components/tools/automate/AutomatePanelHeader";
import AutomationActionsMenu, {
  type AutomationAction,
} from "@editor/components/tools/automate/AutomationActionsMenu";
import AutomationStepCard, {
  StepConnector,
} from "@editor/components/tools/automate/AutomationStepCard";
import {
  defaultParametersFor,
  summariseStepParameters,
  toolDisplayName,
} from "@editor/components/tools/automate/stepSummary";
import classes from "@editor/components/tools/automate/Automate.module.css";

interface AutomationRunProps {
  automation: AutomationConfig;
  automateOperation: ReturnType<typeof useAutomateOperation>;
  /** The header menu: the same actions the automation's library row offers. */
  actions: AutomationAction[];
  /** The visible edit entry point: Edit for a saved automation, Customize for a suggestion. */
  editAction: { label: string; icon: IconName; onClick: () => void };
  /** Saves an automation that is not in the library yet; omitted once it is. */
  onSave?: () => Promise<void>;
  /** Offered after a successful run; omitted where the Processor cannot take this automation. */
  onRunOnFolder?: () => void;
  onBack: () => void;
  onDone: () => void;
  /** Opens the builder on a step, offered when that step fails. */
  onEditStep: (index: number) => void;
  onFileClick: (file: File) => void;
  onUndo: () => void;
}

function initialSteps(automation: AutomationConfig): ExecutionStep[] {
  return automation.operations.map((op, index) => ({
    id: `${op.operation}-${index}`,
    operation: op.operation,
    name: op.operation,
    status: EXECUTION_STATUS.PENDING,
  }));
}

const asContent = (_title: string, _props: unknown, content?: ReactNode) => (
  <>{content}</>
);

/**
 * The working area for one automation: what it will do, the files it will run
 * on, the run itself, and the results, all in place. Reuses the shared Files
 * and Review step bodies so selection and result handling match every other
 * tool; only their accordion chrome is dropped.
 */
export default function AutomationRun({
  automation,
  automateOperation,
  actions,
  editAction,
  onSave,
  onRunOnFolder,
  onBack,
  onDone,
  onEditStep,
  onFileClick,
  onUndo,
}: AutomationRunProps) {
  const { t } = useTranslation();
  const selectedFiles = useViewScopedFiles();
  const { regularTools: toolRegistry } = useToolRegistry();
  const cleanup = useResourceCleanup();
  const { openFilesModal } = useFilesModalContext();
  const [savedToLibrary, setSavedToLibrary] = useState(false);

  const [executionSteps, setExecutionSteps] = useState<ExecutionStep[]>(() =>
    initialSteps(automation),
  );

  const isExecuting = automateOperation.isLoading;
  const hasResults =
    automateOperation.files.length > 0 ||
    automateOperation.downloadUrl !== null;
  const hasFiles = selectedFiles.length > 0;

  // Automations execute on the connected server. True on web (server-backed); on desktop
  // it tracks the signed-in connection, so running waits until one exists.
  const connectedServer = useConnectedServer();
  const signInReason = connectedServer
    ? null
    : t("automate.sequence.signInToRun", "Sign in to run automations.");

  useEffect(() => {
    setExecutionSteps(initialSteps(automation));
  }, [automation]);

  useEffect(() => cleanup, [cleanup]);

  const setStepStatus = (
    stepIndex: number,
    status: ExecutionStep["status"],
    error?: string,
  ) =>
    setExecutionSteps((prev) =>
      prev.map((step, idx) =>
        idx === stepIndex ? { ...step, status, error } : step,
      ),
    );

  const executeAutomation = async () => {
    if (!hasFiles) return;
    setExecutionSteps(initialSteps(automation));
    automateOperation.clearError();
    try {
      await automateOperation.executeOperation(
        {
          automationConfig: automation,
          onStepStart: (stepIndex) =>
            setStepStatus(stepIndex, EXECUTION_STATUS.RUNNING),
          onStepComplete: (stepIndex) =>
            setStepStatus(stepIndex, EXECUTION_STATUS.COMPLETED),
          onStepError: (stepIndex, error) =>
            setStepStatus(stepIndex, EXECUTION_STATUS.ERROR, error),
        },
        selectedFiles,
      );
    } catch (error: unknown) {
      console.error("Automation execution failed:", error);
    }
  };

  const runningIndex = executionSteps.findIndex(
    (step) => step.status === EXECUTION_STATUS.RUNNING,
  );
  const failedStep = executionSteps.some(
    (step) => step.status === EXECUTION_STATUS.ERROR,
  );
  // A failure before any step started (signature check, no server) has no
  // step to sit on, so it is the one case shown under the list instead.
  const runError =
    !isExecuting && !failedStep ? automateOperation.errorMessage : null;

  const stepCount = automation.operations.length;

  const runLabel = isExecuting
    ? t("automate.run.progress", "Running step {{current}} of {{total}}…", {
        current: Math.max(runningIndex, 0) + 1,
        total: stepCount,
      })
    : hasFiles
      ? t("automate.run.runOn", "Run on {{count}} files", {
          count: selectedFiles.length,
        })
      : t("automate.sequence.run", "Run automation");

  const saveToLibrary = async () => {
    if (!onSave) return;
    await onSave();
    setSavedToLibrary(true);
  };

  return (
    <>
      <AutomatePanelHeader
        title={
          automation.name ||
          t("automate.sequence.unnamed", "Unnamed automation")
        }
        subtitle={t("automate.sequence.steps", "{{count}} steps", {
          count: stepCount,
        })}
        onBack={onBack}
        actions={
          <AutomationActionsMenu
            actions={actions}
            label={t("automate.entryMenu.label", "Open menu for {{title}}", {
              title: automation.name,
            })}
          />
        }
      />

      {automation.description && (
        <p className={classes.description}>{automation.description}</p>
      )}

      <div className={classes.stepsHeader}>
        <h3 className={classes.sectionLabel} style={{ paddingInline: 0 }}>
          {t("automate.steps.label", "Steps")}
        </h3>
        {!isExecuting && (
          <Button
            variant="tertiary"
            accent="neutral"
            size="sm"
            leftSection={<Icon name={editAction.icon} size={14} />}
            onClick={editAction.onClick}
          >
            {editAction.label}
          </Button>
        )}
      </div>

      <div
        className={classes.stepList}
        aria-label={t("automate.steps.label", "Steps")}
      >
        {automation.operations.map((op, index) => {
          const step = executionSteps[index];
          const summary = summariseStepParameters(
            t,
            op.parameters,
            defaultParametersFor(toolRegistry, op.operation),
          );
          return (
            <Fragment key={`${op.operation}-${index}`}>
              {index > 0 && <StepConnector />}
              <AutomationStepCard
                index={index}
                status={step?.status}
                title={toolDisplayName(t, toolRegistry, op.operation)}
                meta={
                  summary ??
                  t("automate.steps.defaultSettings", "Default settings")
                }
              >
                {step?.error && (
                  <div className={classes.stepError} role="alert">
                    <span>{step.error}</span>
                    <div className={classes.stepErrorActions}>
                      <Button
                        variant="secondary"
                        accent="neutral"
                        size="sm"
                        leftSection={<Icon name="rotate-ccw" size={14} />}
                        onClick={executeAutomation}
                        disabled={!hasFiles || Boolean(signInReason)}
                      >
                        {t("automate.run.retry", "Retry")}
                      </Button>
                      <Button
                        variant="secondary"
                        accent="neutral"
                        size="sm"
                        leftSection={<Icon name="pencil" size={14} />}
                        onClick={() => onEditStep(index)}
                      >
                        {t("automate.run.editStep", "Edit step")}
                      </Button>
                    </div>
                  </div>
                )}
              </AutomationStepCard>
            </Fragment>
          );
        })}
      </div>

      {runError && (
        <Text size="sm" role="alert" c="var(--c-danger)">
          {runError}
        </Text>
      )}

      {hasResults ? (
        <>
          <div className={classes.summary} role="status">
            <div className={classes.summaryTitle}>
              <Icon
                name="circle-check"
                size={16}
                className={classes.summaryIcon}
              />
              <span style={{ flex: 1 }}>
                {t("automate.run.allDone", "All {{count}} steps done", {
                  count: stepCount,
                })}
              </span>
              <Button
                variant="tertiary"
                accent="neutral"
                size="sm"
                onClick={onDone}
              >
                {t("automate.run.done", "Done")}
              </Button>
            </div>
            <div className={classes.summaryActions}>
              <Button
                variant="secondary"
                accent="neutral"
                size="sm"
                leftSection={<Icon name="rotate-ccw" size={14} />}
                onClick={executeAutomation}
                disabled={!hasFiles || Boolean(signInReason)}
              >
                {t("automate.run.runAgain", "Run again")}
              </Button>
              {onSave &&
                (savedToLibrary ? (
                  <span className={classes.savedNote}>
                    <Icon name="check" size={14} />
                    {t("automate.run.saved", "Saved to your automations")}
                  </span>
                ) : (
                  <Button
                    variant="secondary"
                    accent="neutral"
                    size="sm"
                    leftSection={<Icon name="bookmark-plus" size={14} />}
                    onClick={saveToLibrary}
                  >
                    {t("automate.run.save", "Save")}
                  </Button>
                ))}
            </div>
            {onRunOnFolder && (
              <button
                type="button"
                className={classes.runOnFolder}
                onClick={onRunOnFolder}
              >
                <Icon name="folder-input" size={16} />
                <span className={classes.runOnFolderText}>
                  <span className={classes.runOnFolderTitle}>
                    {t(
                      "automate.run.runOnFolderTitle",
                      "Run this on every new file",
                    )}
                  </span>
                  <span className={classes.runOnFolderHint}>
                    {t(
                      "automate.run.runOnFolderHint",
                      "Make it a pipeline in the PDF Processor",
                    )}
                  </span>
                </span>
                <Icon name="arrow-right" size={14} />
              </button>
            )}
          </div>
          <section className={classes.section}>
            <h3 className={classes.sectionLabel} style={{ paddingInline: 0 }}>
              {t("automate.run.results", "Results")}
            </h3>
            {createReviewToolStep(asContent, {
              isVisible: true,
              operation: automateOperation,
              onFileClick,
              onUndo,
            })}
          </section>
        </>
      ) : (
        <>
          <section className={classes.section}>
            <h3 className={classes.sectionLabel} style={{ paddingInline: 0 }}>
              {t("files.title", "Files")}
            </h3>
            {hasFiles ? (
              createFilesToolStep(asContent, { selectedFiles })
            ) : (
              <div className={classes.needsFiles}>
                <span className={classes.needsFilesTitle}>
                  <Icon name="file-up" size={16} />
                  {t("automate.run.needsFile", "Add a PDF to run this")}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  leftSection={<Icon name="upload" size={14} />}
                  onClick={() => openFilesModal({})}
                >
                  {t("automate.run.upload", "Upload")}
                </Button>
              </div>
            )}
          </section>

          <div className={classes.footer}>
            <Button
              fullWidth
              leftSection={<Icon name="play" size={16} />}
              onClick={executeAutomation}
              disabled={isExecuting || !hasFiles || Boolean(signInReason)}
              loading={isExecuting}
              aria-live="polite"
            >
              {runLabel}
            </Button>
            {signInReason && (
              <p className={classes.hint} role="status">
                {signInReason}
              </p>
            )}
          </div>
        </>
      )}
    </>
  );
}
