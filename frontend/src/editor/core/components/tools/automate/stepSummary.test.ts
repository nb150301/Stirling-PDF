import { describe, expect, test } from "vitest";
import type { TFunction } from "i18next";
import { summariseStepParameters } from "@editor/components/tools/automate/stepSummary";

const t = ((_key: string, fallback: string, opts?: { label?: string }) =>
  fallback.replace("{{label}}", opts?.label ?? "")) as unknown as TFunction;

describe("summariseStepParameters", () => {
  test("is null when every value is the default", () => {
    expect(
      summariseStepParameters(
        t,
        { compressionLevel: 5 },
        { compressionLevel: 5 },
      ),
    ).toBeNull();
  });

  test("lists only what differs, with readable labels", () => {
    expect(
      summariseStepParameters(
        t,
        { compressionLevel: 9, grayscale: true, linearize: false },
        { compressionLevel: 5, grayscale: false, linearize: false },
      ),
    ).toBe("Compression level 9 · Grayscale");
  });

  test("reads nested options and lists", () => {
    expect(
      summariseStepParameters(
        t,
        { pdfaOptions: { outputFormat: "pdfa-2b" }, languages: ["eng", "deu"] },
        {},
      ),
    ).toBe("Output format pdfa-2b · Languages eng, deu");
  });

  test("keeps acronyms readable", () => {
    expect(summariseStepParameters(t, { removeXMPMetadata: true }, {})).toBe(
      "Remove XMP metadata",
    );
  });

  test("marks a switched-off option", () => {
    expect(
      summariseStepParameters(t, { removeLinks: false }, { removeLinks: true }),
    ).toBe("Remove links off");
  });

  test("never prints a secret value", () => {
    const summary = summariseStepParameters(
      t,
      { password: "hunter2", ownerPassword: "s3cret", keyLength: 256 },
      {},
    );
    expect(summary).toBe("Password set · Owner password set · Key length 256");
    expect(summary).not.toContain("hunter2");
  });

  test("masks secret keys written with separators", () => {
    const summary = summariseStepParameters(
      t,
      { api_key: "abc123", "private-key": "def456" },
      {},
    );
    expect(summary).toBe("Api key set · Private key set");
  });

  test("masks values nested under a secret key", () => {
    const summary = summariseStepParameters(
      t,
      { privateKey: { value: "abc123" } },
      {},
    );
    expect(summary).toBe("Value set");
    expect(summary).not.toContain("abc123");
  });

  test("compares nested options with their defaults by full path", () => {
    expect(
      summariseStepParameters(
        t,
        { a: { enabled: true }, b: { enabled: true } },
        { a: { enabled: true }, b: { enabled: false } },
      ),
    ).toBe("Enabled");
  });
});
