import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { useUiStore } from "@/stores/uiStore";
import { ReorderList, reconcileOrder, usePersistedOrder } from "./index";

interface DemoItem {
  id: string;
  label: string;
}

const INITIAL_ITEMS: DemoItem[] = [
  { id: "a", label: "Slice onions" },
  { id: "b", label: "Toast spices" },
  { id: "c", label: "Simmer tomatoes" },
];

function ReorderHarness({
  storageKey = "cookalong.test.reorder.v1",
  longPressMs = 350,
}: {
  storageKey?: string;
  longPressMs?: number;
}) {
  const { orderedIds, setOrder } = usePersistedOrder(
    storageKey,
    INITIAL_ITEMS.map((i) => i.id),
  );
  const [items] = useState<DemoItem[]>(INITIAL_ITEMS);
  const ordered = orderedIds
    .map((id) => items.find((item) => item.id === id))
    .filter((item): item is DemoItem => item !== undefined);

  return (
    <ReorderList
      dataTestId="test-reorder"
      listLabel="Test list"
      longPressMs={longPressMs}
      items={ordered}
      getId={(i) => i.id}
      getLabel={(i) => i.label}
      onReorder={(next) => setOrder(next.map((i) => i.id))}
      renderItem={(item, idx, controls) => (
        <div data-item-id={item.id}>
          {controls.dragHandle}
          <span>{`${idx + 1}. ${item.label}`}</span>
          {controls.moveUpButton}
          {controls.moveDownButton}
        </div>
      )}
    />
  );
}

describe("Stage 10: ReorderList & usePersistedOrder", () => {
  const originalVibrate = navigator.vibrate;

  beforeEach(() => {
    window.localStorage.clear();
    useUiStore.setState({ hapticsEnabled: true, reducedMotionOverride: null });
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: vi.fn(() => true),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: originalVibrate,
    });
  });

  it("reconciles added and removed IDs while preserving saved order", () => {
    expect(reconcileOrder(["a", "b", "c", "d"], ["c", "gone", "a", "a"])).toEqual([
      "c",
      "a",
      "b",
      "d",
    ]);
  });

  it("reorders with Move up / Move down buttons, announces live region, fires haptic, and persists", () => {
    const { unmount } = render(<ReorderHarness />);

    const getOrder = () =>
      screen.getAllByRole("listitem").map((el) => el.textContent ?? "");

    expect(getOrder()[0]).toContain("Slice onions");

    const moveDownFirst = screen.getByRole("button", { name: "Move down Slice onions" });
    const moveUpFirst = screen.getByRole("button", { name: "Move up Slice onions" });
    expect(moveUpFirst).toBeDisabled();

    fireEvent.click(moveDownFirst);

    expect(getOrder()[0]).toContain("Toast spices");
    expect(getOrder()[1]).toContain("Slice onions");
    expect(screen.getByTestId("test-reorder-live")).toHaveTextContent(
      "Moved Slice onions to position 2 of 3.",
    );
    expect(navigator.vibrate).toHaveBeenCalledWith(10);

    // Remount and confirm persisted order restores
    unmount();
    render(<ReorderHarness />);
    expect(getOrder()[0]).toContain("Toast spices");
    expect(getOrder()[1]).toContain("Slice onions");
  });

  it("supports keyboard Space + ArrowDown + Space reordering on the drag handle", () => {
    render(<ReorderHarness />);

    const handleA = screen.getByRole("button", { name: /Reorder Slice onions/i });
    fireEvent.keyDown(handleA, { key: " ", code: "Space" });
    expect(handleA).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("test-reorder-live")).toHaveTextContent(
      /Picked up Slice onions, position 1 of 3\./,
    );

    fireEvent.keyDown(handleA, { key: "ArrowDown" });
    expect(screen.getByTestId("test-reorder-live")).toHaveTextContent(
      "Moved Slice onions to position 2 of 3.",
    );

    const updatedHandleA = screen.getByRole("button", { name: /Reorder Slice onions/i });
    fireEvent.keyDown(updatedHandleA, { key: " ", code: "Space" });
    expect(updatedHandleA).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("test-reorder-live")).toHaveTextContent(
      "Dropped Slice onions at position 2 of 3.",
    );
  });

  it("cancels touch long-press if user scrolls (>8px) before 350ms, and arms after 350ms hold", () => {
    vi.useFakeTimers();
    render(<ReorderHarness longPressMs={350} />);

    const handleA = screen.getByRole("button", { name: /Reorder Slice onions/i });
    const vibrateMock = navigator.vibrate as ReturnType<typeof vi.fn>;
    vibrateMock.mockClear();

    const dispatchTouchPointer = (type: string, clientX: number, clientY: number) => {
      const ev = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY });
      Object.defineProperty(ev, "pointerType", { value: "touch" });
      fireEvent(handleA, ev);
    };

    // Touch move > 8px cancels drag timer
    dispatchTouchPointer("pointerdown", 50, 100);
    dispatchTouchPointer("pointermove", 50, 120);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(vibrateMock).not.toHaveBeenCalled();

    // Touch hold >= 350ms arms drag and fires haptic
    dispatchTouchPointer("pointerdown", 50, 100);
    act(() => {
      vi.advanceTimersByTime(355);
    });
    expect(vibrateMock).toHaveBeenCalledWith(10);
    dispatchTouchPointer("pointerup", 50, 100);
  });

  it("remains functional under reduced-motion mode without haptic vibration", () => {
    useUiStore.setState({ reducedMotionOverride: true });
    render(<ReorderHarness />);

    const moveDown = screen.getByRole("button", { name: "Move down Slice onions" });
    fireEvent.click(moveDown);

    const items = screen.getAllByRole("listitem");
    expect(items[0]?.textContent).toContain("Toast spices");
    expect(navigator.vibrate).not.toHaveBeenCalled();
  });
});
