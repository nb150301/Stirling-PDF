import type { Meta, StoryObj } from "@storybook/react-vite";
import ToolList from "@editor/components/tools/automate/ToolList";
import type { AutomationTool } from "@editor/types/automation";
import type { ToolRegistry } from "@editor/data/toolsTaxonomy";

// Kept empty: ToolButton (rendered when the picker opens) needs Hotkey and
// ToolWorkflow context this story doesn't mount, and an unknown operation falls
// back to its id as the step name.
const emptyToolRegistry: Partial<ToolRegistry> = {};

const steps: AutomationTool[] = [
  { id: "step-1", operation: "compress", parameters: { compressionLevel: 7 } },
  { id: "step-2", operation: "flatten", parameters: {} },
  { id: "step-3", operation: "", parameters: {} },
];

const meta = {
  title: "Tools/Automate/ToolList",
  component: ToolList,
  args: {
    toolRegistry: emptyToolRegistry,
    expandedStepId: null,
    isStepReady: (step: AutomationTool) => step.operation !== "",
    onToggleSettings: () => {},
    onSelectTool: () => {},
    onParameterChange: () => {},
    onChangeTool: () => {},
    onRemove: () => {},
    onMove: () => {},
    onAdd: () => {},
  },
} satisfies Meta<typeof ToolList>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    steps,
  },
};

export const Empty: Story = {
  args: {
    steps: [],
  },
};
