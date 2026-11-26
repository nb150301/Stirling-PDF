import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import AutomationEntry from "@editor/components/tools/automate/AutomationEntry";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (_key: string, fallback: string, opts?: { title?: string }) =>
      opts?.title ? fallback.replace("{{title}}", opts.title) : fallback,
  }),
}));

describe("AutomationEntry", () => {
  test("shows the step chain inline, in order, without hovering", () => {
    render(
      <MantineProvider>
        <AutomationEntry
          title="Clean up"
          operations={["sanitize", "flatten", "compress"]}
          onClick={() => {}}
        />
      </MantineProvider>,
    );

    const steps = screen.getAllByTestId("automation-chain-step");
    expect(steps.map((step) => step.textContent)).toEqual([
      "sanitize",
      "→flatten",
      "→compress",
    ]);
  });

  test("shows the subtitle in place of the chain", () => {
    render(
      <MantineProvider>
        <AutomationEntry
          title="OCR → Compress → Add Password"
          subtitle="You ran this 38 times"
          operations={["ocr", "compress", "addPassword"]}
          onClick={() => {}}
        />
      </MantineProvider>,
    );

    expect(screen.getByText("You ran this 38 times")).toBeTruthy();
    expect(screen.queryByTestId("automation-chain-step")).toBeNull();
  });

  test("labels the actions menu with the automation's name", () => {
    render(
      <MantineProvider>
        <AutomationEntry
          title="Invoice cleanup"
          operations={["rotate"]}
          onClick={() => {}}
          actions={[
            { key: "edit", label: "Edit", icon: "pencil", onClick: () => {} },
          ]}
        />
      </MantineProvider>,
    );

    expect(
      screen.getByRole("button", { name: "Open menu for Invoice cleanup" }),
    ).toBeTruthy();
  });
});
