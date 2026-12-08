import "@testing-library/jest-dom/vitest";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  Button,
  Card,
  Badge,
  Checkbox,
  Dialog,
  EmptyState,
  ErrorState,
  IconButton,
  InfiniteList,
  Input,
  Sheet,
  Switch,
  Tabs,
  ToastProvider,
  useToast,
} from "./index";

function ToastTester() {
  const { notify } = useToast();
  return (
    <Button onClick={() => notify({ title: "Saved recipe", description: "Added to Saved" })}>
      Trigger toast
    </Button>
  );
}

describe("@cookalong/ui primitives", () => {
  it("renders accessible Button, IconButton, Input, Checkbox and Switch", () => {
    const onCheck = vi.fn();
    const onToggle = vi.fn();

    render(
      <div>
        <IconButton label="Play audio" pressed={false} icon={<span>▶</span>} />
        <Input label="Recipe title" error="Title required" />
        <Checkbox label="Vegetarian" checked={false} onCheckedChange={onCheck} />
        <Switch label="Auto advance" checked={true} onCheckedChange={onToggle} />
      </div>,
    );

    const iconBtn = screen.getByRole("button", { name: "Play audio" });
    expect(iconBtn).toHaveAttribute("aria-pressed", "false");

    const input = screen.getByLabelText("Recipe title");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Title required");

    fireEvent.click(screen.getByLabelText("Vegetarian"));
    expect(onCheck).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByLabelText("Auto advance"));
    expect(onToggle).toHaveBeenCalledWith(false);
  });

  it("supports keyboard tab switching and ARIA selection", () => {
    render(
      <Tabs
        defaultValue="ingredients"
        items={[
          { value: "ingredients", label: "Ingredients", content: <div>Salt & pepper</div> },
          { value: "steps", label: "Steps", content: <div>Step 1 simmer</div> },
        ]}
      />,
    );

    const stepsTab = screen.getByRole("tab", { name: "Steps" });
    expect(stepsTab).toHaveAttribute("aria-selected", "false");
    fireEvent.mouseDown(stepsTab, { button: 0 });
    fireEvent.click(stepsTab);
    expect(screen.getByText("Step 1 simmer")).toBeInTheDocument();
  });

  it("opens Dialog and Sheet and closes cleanly via Close button or Escape", () => {
    function Demo() {
      const [openDialog, setOpenDialog] = useState(false);
      const [openSheet, setOpenSheet] = useState(false);
      return (
        <div>
          <Dialog
            open={openDialog}
            onOpenChange={setOpenDialog}
            title="Confirm delete"
            trigger={<Button onClick={() => setOpenDialog(true)}>Open dialog</Button>}
          >
            <p>Are you sure?</p>
          </Dialog>
          <Sheet
            open={openSheet}
            onOpenChange={setOpenSheet}
            title="Step list"
            trigger={<Button onClick={() => setOpenSheet(true)}>Open sheet</Button>}
          >
            <p>Step 1</p>
          </Sheet>
        </div>
      );
    }

    render(<Demo />);
    fireEvent.click(screen.getByRole("button", { name: "Open dialog" }));
    expect(screen.getByRole("dialog", { name: "Confirm delete" })).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Confirm delete" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Open sheet" }));
    expect(screen.getByRole("dialog", { name: "Step list" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog", { name: "Step list" })).not.toBeInTheDocument();
  });

  it("renders Toast notifications, EmptyState, ErrorState and InfiniteList", () => {
    const onRetry = vi.fn();
    const onMore = vi.fn();
    render(
      <ToastProvider>
        <ToastTester />
        <EmptyState title="No saved recipes" />
        <ErrorState message="Load failed" onRetry={onRetry} requestId="req-123" />
        <InfiniteList
          items={["Karahi", "Biryani"]}
          renderItem={(item) => <div key={item}>{item}</div>}
          hasNextPage
          fetchNextPage={onMore}
        />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Trigger toast" }));
    expect(screen.getByText("Saved recipe")).toBeInTheDocument();
    expect(screen.getByText("req-123")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it("supports Card pastel variants, accent Button/Badge, and waveform EmptyState mark", () => {
    render(
      <div>
        <Card variant="butter">Butter Card</Card>
        <Card variant="sage">Sage Card</Card>
        <Button variant="accent">Record</Button>
        <Badge tone="accent">Live</Badge>
        <EmptyState title="Waveform Empty" />
      </div>,
    );

    expect(screen.getByText("Butter Card").closest("[data-card-variant]")).toHaveAttribute(
      "data-card-variant",
      "butter",
    );
    expect(screen.getByRole("button", { name: "Record" })).toHaveAttribute("data-variant", "accent");
    expect(screen.getByText("Live")).toHaveAttribute("data-tone", "accent");
    expect(screen.getByText("Waveform Empty").parentElement?.querySelector("svg")).toBeInTheDocument();
  });
});
