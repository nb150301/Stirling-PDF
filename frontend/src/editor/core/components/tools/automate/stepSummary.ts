import type { TFunction } from "i18next";
import type { ToolRegistry } from "@editor/data/toolsTaxonomy";
import type { ToolId } from "@editor/types/toolId";

const MAX_ARRAY_ITEMS = 3;
const MAX_STRING_LENGTH = 24;
// Values under these keys are never shown: the summary is on screen and in screenshots.
const SECRET_KEY = /password|secret|token|apikey|privatekey|passphrase/i;

function humaniseKey(key: string): string {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\s+/)
    // Acronyms (XMP, OCR) stay upper case; ordinary words go lower case.
    .map((word) => (/^[A-Z0-9]{2,}$/.test(word) ? word : word.toLowerCase()));
  const sentence = words.join(" ");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

function formatValue(value: unknown): string | null {
  if (typeof value === "string") {
    if (value.length === 0) return null;
    return value.length > MAX_STRING_LENGTH
      ? `${value.slice(0, MAX_STRING_LENGTH - 1)}…`
      : value;
  }
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    const items = value.filter(
      (item) => typeof item === "string" || typeof item === "number",
    );
    if (items.length === 0) return null;
    const shown = items.slice(0, MAX_ARRAY_ITEMS).join(", ");
    return items.length > MAX_ARRAY_ITEMS
      ? `${shown} +${items.length - MAX_ARRAY_ITEMS}`
      : shown;
  }
  return null;
}

function flatten(
  params: Record<string, unknown>,
  out: Array<[string, unknown]> = [],
): Array<[string, unknown]> {
  for (const [key, value] of Object.entries(params)) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      flatten(value as Record<string, unknown>, out);
    } else {
      out.push([key, value]);
    }
  }
  return out;
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * One-line description of how a step's parameters differ from its tool's
 * defaults, e.g. "Angle 90 · Grayscale". Secret values (passwords, tokens) are
 * reported as set, never printed. Returns null when nothing differs, so
 * the caller can say "Default settings". Keys are humanised from the parameter
 * names: tools do not publish translated labels for their parameters.
 */
export function summariseStepParameters(
  t: TFunction,
  parameters: Record<string, unknown> | undefined,
  defaults: Record<string, unknown>,
): string | null {
  if (!parameters) return null;
  const defaultEntries = new Map(flatten(defaults));
  const parts: string[] = [];
  for (const [key, value] of flatten(parameters)) {
    if (defaultEntries.has(key) && sameValue(defaultEntries.get(key), value)) {
      continue;
    }
    const label = humaniseKey(key);
    if (typeof value === "boolean") {
      parts.push(
        value
          ? label
          : t("automate.steps.settingOff", "{{label}} off", { label }),
      );
      continue;
    }
    const formatted = formatValue(value);
    if (formatted === null) continue;
    parts.push(
      SECRET_KEY.test(key)
        ? t("automate.steps.settingSet", "{{label}} set", { label })
        : `${label} ${formatted}`,
    );
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

export function defaultParametersFor(
  toolRegistry: Partial<ToolRegistry>,
  operation: string,
): Record<string, unknown> {
  const defaults =
    toolRegistry[operation as ToolId]?.operationConfig?.defaultParameters;
  return defaults ? { ...defaults } : {};
}

/**
 * Whether a step can run as configured. Registry defaults count as configured;
 * only a tool's own `validateParams` can reject them. An operation the registry
 * does not know is left for the executor to report, as it was saved that way.
 */
export function isStepReady(
  toolRegistry: Partial<ToolRegistry>,
  operation: string,
  parameters: Record<string, unknown> | undefined,
): boolean {
  if (!operation) return false;
  const config = toolRegistry[operation as ToolId]?.operationConfig;
  if (!config?.validateParams) return true;
  return config.validateParams({
    ...defaultParametersFor(toolRegistry, operation),
    ...(parameters ?? {}),
  });
}

export function toolDisplayName(
  t: TFunction,
  toolRegistry: Partial<ToolRegistry>,
  operation: string,
): string {
  return (
    toolRegistry[operation as ToolId]?.name ??
    t(`tools.${operation}.name`, operation)
  );
}
