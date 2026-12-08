"use client";

import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { copy } from "@cookalong/config";
import { SPRING, usePressable, useReducedMotionPolicy } from "@/lib/motion";
import { moveItem } from "./usePersistedOrder";

export interface ReorderMoveLabels {
  upLabel: string;
  downLabel: string;
  upText?: string;
  downText?: string;
}

export interface ReorderItemRenderControls {
  dragHandle: ReactNode;
  moveUpButton: ReactNode;
  moveDownButton: ReactNode;
  isGrabbed: boolean;
  isDragging: boolean;
  moveUp: () => void;
  moveDown: () => void;
}

export interface ReorderListProps<T> {
  items: readonly T[];
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  onReorder: (nextItems: T[]) => void;
  renderItem: (item: T, index: number, controls: ReorderItemRenderControls) => ReactNode;
  getMoveLabels?: (item: T, index: number) => ReorderMoveLabels;
  as?: "ul" | "ol";
  className?: string;
  itemClassName?:
    | string
    | ((item: T, index: number, state: { isGrabbed: boolean; isDragging: boolean }) => string);
  listLabel?: string;
  disabled?: boolean;
  dataTestId?: string;
  longPressMs?: number;
}

interface ReorderRowProps<T> {
  item: T;
  id: string;
  index: number;
  total: number;
  label: string;
  isGrabbed: boolean;
  disabled: boolean;
  reduced: boolean;
  longPressMs: number;
  itemClassName?:
    | string
    | ((item: T, index: number, state: { isGrabbed: boolean; isDragging: boolean }) => string);
  moveLabels: ReorderMoveLabels;
  onToggleGrab: (id: string, label: string, index: number) => void;
  onCancelGrab: (id: string, label: string, index: number) => void;
  onStepMove: (fromIdx: number, toIdx: number, label: string, viaKeyboard: boolean) => void;
  onPointerReorderStart: (id: string, index: number) => void;
  onPointerReorderEnd: (id: string, label: string, index: number) => void;
  onHaptic: () => void;
  registerHandleRef: (id: string, el: HTMLButtonElement | null) => void;
  renderItem: (item: T, index: number, controls: ReorderItemRenderControls) => ReactNode;
}

function ReorderRow<T>({
  item,
  id,
  index,
  total,
  label,
  isGrabbed,
  disabled,
  reduced,
  longPressMs,
  itemClassName,
  moveLabels,
  onToggleGrab,
  onCancelGrab,
  onStepMove,
  onPointerReorderStart,
  onPointerReorderEnd,
  onHaptic,
  registerHandleRef,
  renderItem,
}: ReorderRowProps<T>) {
  const dragControls = useDragControls();
  const [isDragging, setIsDragging] = useState(false);
  const [touchDragArmed, setTouchDragArmed] = useState(false);
  const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const clearTouchTimer = useCallback(() => {
    if (pressTimerRef.current !== null) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    touchStartRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      if (pressTimerRef.current !== null) {
        clearTimeout(pressTimerRef.current);
      }
    };
  }, []);

  const canReorder = !disabled && total > 1;
  const moveUp = useCallback(() => {
    if (!canReorder || index <= 0) return;
    onStepMove(index, index - 1, label, false);
  }, [canReorder, index, label, onStepMove]);

  const moveDown = useCallback(() => {
    if (!canReorder || index >= total - 1) return;
    onStepMove(index, index + 1, label, false);
  }, [canReorder, index, label, onStepMove, total]);

  const resolvedItemClass =
    typeof itemClassName === "function"
      ? itemClassName(item, index, { isGrabbed, isDragging })
      : (itemClassName ?? "");

  const dragHandle = (
    <button
      ref={(el) => registerHandleRef(id, el)}
      type="button"
      data-reorder-handle={id}
      disabled={!canReorder}
      aria-label={`${copy.reorder.handleLabelPrefix} ${label}. ${copy.reorder.handleHint}`}
      aria-pressed={isGrabbed}
      style={{ touchAction: touchDragArmed ? "none" : "pan-y" }}
      className={`group/handle ui-touch-target inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] text-[color:var(--text)] transition-opacity ${
        isGrabbed || isDragging
          ? "opacity-100 ring-2 ring-[var(--ink)]"
          : "opacity-80 hover:opacity-100 focus-visible:opacity-100"
      } ${!canReorder ? "cursor-default opacity-40" : "cursor-grab active:cursor-grabbing"}`}
      onPointerDown={(e) => {
        if (!canReorder) return;
        if (e.pointerType === "touch") {
          const nativeEvent = e.nativeEvent;
          clearTouchTimer();
          touchStartRef.current = { x: e.clientX, y: e.clientY };
          pressTimerRef.current = setTimeout(() => {
            pressTimerRef.current = null;
            setTouchDragArmed(true);
            onHaptic();
            dragControls.start(nativeEvent);
          }, longPressMs);
          return;
        }
        dragControls.start(e);
      }}
      onPointerMove={(e) => {
        if (!touchStartRef.current || pressTimerRef.current === null) return;
        const dx = e.clientX - touchStartRef.current.x;
        const dy = e.clientY - touchStartRef.current.y;
        if (Math.hypot(dx, dy) > 8) {
          clearTouchTimer();
        }
      }}
      onPointerUp={() => {
        clearTouchTimer();
        setTouchDragArmed(false);
      }}
      onPointerCancel={() => {
        clearTouchTimer();
        setTouchDragArmed(false);
      }}
      onKeyDown={(e) => {
        if (!canReorder) return;
        if (e.key === " " || e.code === "Space") {
          e.preventDefault();
          onToggleGrab(id, label, index);
          return;
        }
        if (e.key === "Escape" && isGrabbed) {
          e.preventDefault();
          onCancelGrab(id, label, index);
          return;
        }
        if (e.key === "ArrowUp" && isGrabbed) {
          e.preventDefault();
          if (index > 0) {
            onStepMove(index, index - 1, label, true);
          }
          return;
        }
        if (e.key === "ArrowDown" && isGrabbed) {
          e.preventDefault();
          if (index < total - 1) {
            onStepMove(index, index + 1, label, true);
          }
        }
      }}
    >
      <GripVertical className="size-4" aria-hidden="true" />
    </button>
  );

  const moveUpButton = (
    <button
      type="button"
      data-reorder-up={id}
      aria-label={moveLabels.upLabel}
      disabled={!canReorder || index === 0}
      onClick={moveUp}
      className="ui-touch-target inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[color:var(--text)] disabled:opacity-40"
    >
      <ArrowUp className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{moveLabels.upText ?? copy.reorder.moveUp}</span>
    </button>
  );

  const moveDownButton = (
    <button
      type="button"
      data-reorder-down={id}
      aria-label={moveLabels.downLabel}
      disabled={!canReorder || index === total - 1}
      onClick={moveDown}
      className="ui-touch-target inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[color:var(--text)] disabled:opacity-40"
    >
      <ArrowDown className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{moveLabels.downText ?? copy.reorder.moveDown}</span>
    </button>
  );

  return (
    <Reorder.Item
      value={id}
      layout="position"
      dragListener={false}
      dragControls={dragControls}
      data-reorder-item={id}
      whileDrag={
        reduced
          ? undefined
          : {
              scale: 1.02,
              boxShadow: "var(--shadow-float)",
              zIndex: 20,
            }
      }
      transition={reduced ? { duration: 0 } : SPRING.soft}
      style={{
        position: "relative",
        touchAction: touchDragArmed ? "none" : "pan-y",
      }}
      className={resolvedItemClass}
      onDragStart={() => {
        setIsDragging(true);
        onPointerReorderStart(id, index);
      }}
      onDragEnd={() => {
        setIsDragging(false);
        setTouchDragArmed(false);
        onPointerReorderEnd(id, label, index);
      }}
    >
      {renderItem(item, index, {
        dragHandle,
        moveUpButton,
        moveDownButton,
        isGrabbed,
        isDragging,
        moveUp,
        moveDown,
      })}
    </Reorder.Item>
  );
}

export function ReorderList<T>({
  items,
  getId,
  getLabel,
  onReorder,
  renderItem,
  getMoveLabels,
  as = "ul",
  className = "space-y-3",
  itemClassName,
  listLabel,
  disabled = false,
  dataTestId,
  longPressMs = 350,
}: ReorderListProps<T>) {
  const reduced = useReducedMotionPolicy();
  const { triggerHaptic } = usePressable();
  const [grabbedId, setGrabbedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const handleRefs = useRef(new Map<string, HTMLButtonElement | null>());
  const dragStartIndexRef = useRef<{ id: string; index: number } | null>(null);

  const ids = useMemo(() => items.map((item) => getId(item)), [getId, items]);
  const itemById = useMemo(() => {
    const map = new Map<string, T>();
    for (const item of items) {
      map.set(getId(item), item);
    }
    return map;
  }, [getId, items]);

  const registerHandleRef = useCallback((id: string, el: HTMLButtonElement | null) => {
    if (el) {
      handleRefs.current.set(id, el);
    } else {
      handleRefs.current.delete(id);
    }
  }, []);

  const handleReorderIds = useCallback(
    (nextIds: string[]) => {
      if (disabled) return;
      const nextItems = nextIds
        .map((id) => itemById.get(id))
        .filter((entry): entry is T => entry !== undefined);
      if (nextItems.length !== items.length) return;
      onReorder(nextItems);
    },
    [disabled, itemById, items.length, onReorder],
  );

  const formatPosition = useCallback(
    (prefix: string, verbWord: string, label: string, index: number) =>
      `${prefix} ${label} ${verbWord} ${index + 1} ${copy.reorder.ofWord} ${items.length}.`,
    [items.length],
  );

  const handleToggleGrab = useCallback(
    (id: string, label: string, index: number) => {
      if (grabbedId === id) {
        setGrabbedId(null);
        triggerHaptic();
        setAnnouncement(formatPosition(copy.reorder.droppedPrefix, copy.reorder.atPositionWord, label, index));
      } else {
        setGrabbedId(id);
        triggerHaptic();
        setAnnouncement(
          `${copy.reorder.pickedUpPrefix} ${label}, position ${index + 1} ${copy.reorder.ofWord} ${items.length}. ${copy.reorder.keyboardHint}`,
        );
      }
    },
    [formatPosition, grabbedId, items.length, triggerHaptic],
  );

  const handleCancelGrab = useCallback(
    (_id: string, label: string, index: number) => {
      setGrabbedId(null);
      setAnnouncement(formatPosition(copy.reorder.droppedPrefix, copy.reorder.atPositionWord, label, index));
    },
    [formatPosition],
  );

  const handleStepMove = useCallback(
    (fromIdx: number, toIdx: number, label: string, viaKeyboard: boolean) => {
      if (disabled || toIdx < 0 || toIdx >= items.length || fromIdx === toIdx) return;
      const movedItem = items[fromIdx];
      const nextItems = moveItem(items, fromIdx, toIdx);
      onReorder(nextItems);
      triggerHaptic();
      setAnnouncement(
        formatPosition(copy.reorder.movedPrefix, copy.reorder.toPositionWord, label, toIdx),
      );
      if (viaKeyboard && movedItem !== undefined) {
        const movedId = getId(movedItem);
        requestAnimationFrame(() => {
          handleRefs.current.get(movedId)?.focus();
        });
      }
    },
    [disabled, formatPosition, getId, items, onReorder, triggerHaptic],
  );

  const handlePointerReorderStart = useCallback((id: string, index: number) => {
    dragStartIndexRef.current = { id, index };
  }, []);

  const handlePointerReorderEnd = useCallback(
    (id: string, label: string, index: number) => {
      triggerHaptic();
      const start = dragStartIndexRef.current;
      dragStartIndexRef.current = null;
      if (start && start.id === id && start.index !== index) {
        setAnnouncement(
          formatPosition(copy.reorder.movedPrefix, copy.reorder.toPositionWord, label, index),
        );
      }
    },
    [formatPosition, triggerHaptic],
  );

  return (
    <div className="relative">
      <div
        role="status"
        aria-live="assertive"
        aria-atomic="true"
        data-testid={dataTestId ? `${dataTestId}-live` : undefined}
        className="sr-only"
      >
        {announcement}
      </div>
      <Reorder.Group
        axis="y"
        as={as}
        values={ids}
        onReorder={handleReorderIds}
        aria-label={listLabel}
        data-testid={dataTestId}
        className={className}
      >
        {items.map((item, idx) => {
          const id = getId(item);
          const label = getLabel(item);
          const moveLabels = getMoveLabels
            ? getMoveLabels(item, idx)
            : {
                upLabel: `${copy.reorder.moveUp} ${label}`,
                downLabel: `${copy.reorder.moveDown} ${label}`,
              };
          return (
            <ReorderRow
              key={id}
              item={item}
              id={id}
              index={idx}
              total={items.length}
              label={label}
              isGrabbed={grabbedId === id}
              disabled={disabled}
              reduced={reduced}
              longPressMs={longPressMs}
              itemClassName={itemClassName}
              moveLabels={moveLabels}
              onToggleGrab={handleToggleGrab}
              onCancelGrab={handleCancelGrab}
              onStepMove={handleStepMove}
              onPointerReorderStart={handlePointerReorderStart}
              onPointerReorderEnd={handlePointerReorderEnd}
              onHaptic={triggerHaptic}
              registerHandleRef={registerHandleRef}
              renderItem={renderItem}
            />
          );
        })}
      </Reorder.Group>
    </div>
  );
}
