import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Island, island } from "@/lib/island";
import { useUiStore } from "@/stores/uiStore";
import {
  delightBudget,
  PolaroidDevelop,
  ReceiptPrint,
  SpiceJar,
  StickerPeel,
  triggerReceiptPrint,
} from "./index";

describe("UI Stage 9 — Delight Components & Budget", () => {
  beforeEach(() => {
    cleanup();
    delightBudget.resetAll();
    island.clearAll();
    useUiStore.setState({ reducedMotionOverride: false });
  });

  afterEach(() => {
    delightBudget.resetAll();
    island.clearAll();
    vi.restoreAllMocks();
  });

  it("enforces at most one delight trigger per screen via delightBudget", () => {
    expect(delightBudget.claim("screen-1", "receipt")).toBe(true);
    expect(delightBudget.claim("screen-1", "polaroid")).toBe(false);
    expect(delightBudget.claim("screen-2", "spice-jar")).toBe(true);
  });

  it("renders ReceiptPrint with <=8 visible items, +N more, waveform barcode, and triggers Island large", () => {
    const onOpenList = vi.fn();
    const items = Array.from({ length: 10 }, (_, idx) => ({
      id: `i-${idx}`,
      quantity: String(idx + 1),
      unit: "g",
      name: `Ingredient ${idx + 1}`,
    }));

    render(<Island />);
    act(() => {
      const ok = triggerReceiptPrint({
        listId: "l-1",
        listTitle: "Weekly Groceries",
        items,
        onOpenList,
        screenKey: "recipe:r-1",
      });
      expect(ok).toBe(true);
    });

    const region = screen.getByTestId("cookalong-island");
    expect(region).toHaveAttribute("data-island-size", "large");
    const receipt = within(region).getByTestId("receipt-print");
    expect(receipt).toHaveTextContent("+2 more");
    expect(receipt).toHaveTextContent("Ingredient 8");
    expect(receipt).not.toHaveTextContent("Ingredient 9");
    expect(within(receipt).getByTestId("receipt-waveform-barcode").children.length).toBe(18);

    fireEvent.click(receipt);
    expect(onOpenList).toHaveBeenCalledWith("l-1");
  });

  it("renders PolaroidDevelop, SpiceJar (<=24 grains), and StickerPeel with drag peel", () => {
    const onPeel = vi.fn();
    render(
      <div>
        <PolaroidDevelop src="/favicon.ico" alt="Karahi" caption="Smoky Karahi" />
        <SpiceJar totalCooks={11} playPinch />
        <StickerPeel id="s1" title="First Cook" subtitle="Unlocked" onPeel={onPeel} />
      </div>,
    );

    expect(screen.getByTestId("polaroid-develop")).toHaveTextContent("Smoky Karahi");

    const jar = screen.getByTestId("spice-jar");
    expect(jar).toHaveTextContent("Cumin · 11 cooks");
    const grains = jar.querySelectorAll(".spice-grain-drop");
    expect(grains.length).toBeGreaterThan(0);
    expect(grains.length).toBeLessThanOrEqual(24);

    const stickerWrap = screen.getByTestId("sticker-peel-s1");
    const stickerBtn = within(stickerWrap).getByRole("button");
    expect(stickerBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent(
      stickerBtn,
      new MouseEvent("pointerdown", { bubbles: true, clientX: 0, clientY: 0 }),
    );
    fireEvent(
      stickerBtn,
      new MouseEvent("pointermove", { bubbles: true, clientX: 24, clientY: 18 }),
    );
    expect(onPeel).toHaveBeenCalledWith("s1");
    expect(stickerBtn).toHaveAttribute("aria-pressed", "true");
  });

  it("shows immediate final state for all 4 components under reduced motion", () => {
    useUiStore.setState({ reducedMotionOverride: true });
    render(
      <div>
        <ReceiptPrint listId="l1" listTitle="Shop" items={[{ id: "1", name: "Salt" }]} />
        <PolaroidDevelop src="/favicon.ico" alt="Dish" />
        <SpiceJar totalCooks={5} playPinch />
        <StickerPeel id="rm" title="Milestone" subtitle="Done" />
      </div>,
    );

    expect(screen.getByTestId("receipt-print")).toHaveAttribute("data-delight-state", "final");
    expect(screen.getByTestId("polaroid-develop")).toHaveAttribute("data-delight-state", "final");
    expect(screen.getByTestId("spice-jar")).toHaveAttribute("data-delight-state", "final");
    expect(screen.getByTestId("spice-jar").querySelectorAll(".spice-grain-drop")).toHaveLength(0);
    expect(screen.getByTestId("sticker-peel-rm")).toHaveAttribute("data-delight-state", "final");
  });
});
