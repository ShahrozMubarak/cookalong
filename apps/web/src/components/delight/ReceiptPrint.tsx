"use client";

import { copy } from "@cookalong/config";
import { island } from "@/lib/island";
import { useReducedMotionPolicy } from "@/lib/motion";
import { delightBudget } from "./budget";

export interface ReceiptLineItem {
  id: string;
  quantity?: string;
  unit?: string;
  name: string;
}

const WAVEFORM_BARCODE_HEIGHTS = [
  10, 18, 8, 22, 14, 24, 10, 16, 24, 12, 20, 8, 22, 16, 24, 12, 18, 10,
];

export interface ReceiptPrintProps {
  listId: string;
  listTitle: string;
  items: ReceiptLineItem[];
  onOpenList?: (listId: string) => void;
  playKey?: number;
  className?: string;
}

export function ReceiptPrint({
  listId,
  listTitle,
  items,
  onOpenList,
  playKey = 0,
  className = "",
}: ReceiptPrintProps) {
  const reducedMotion = useReducedMotionPolicy();
  const visibleItems = items.slice(0, 8);
  const extraCount = Math.max(0, items.length - 8);

  return (
    <button
      key={playKey}
      type="button"
      data-testid="receipt-print"
      data-delight-state={reducedMotion ? "final" : "animated"}
      onClick={() => onOpenList?.(listId)}
      aria-label={`${listTitle}: ${items.length} ${copy.delight.receiptItemsSuffix}. ${copy.delight.receiptOpenList}`}
      style={{
        clipPath:
          "polygon(0 0, 100% 0, 100% calc(100% - 8px), 95% 100%, 90% calc(100% - 8px), 85% 100%, 80% calc(100% - 8px), 75% 100%, 70% calc(100% - 8px), 65% 100%, 60% calc(100% - 8px), 55% 100%, 50% calc(100% - 8px), 45% 100%, 40% calc(100% - 8px), 35% 100%, 30% calc(100% - 8px), 25% 100%, 20% calc(100% - 8px), 15% 100%, 10% calc(100% - 8px), 5% 100%, 0 calc(100% - 8px))",
      }}
      className={`block w-full bg-[#FFFFFF] px-4 pt-3 pb-5 text-left text-[#000000] shadow-sm transition-opacity focus-visible:outline-2 focus-visible:outline-[#000000] ${
        reducedMotion ? "delight-fade-in" : "receipt-step-print"
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-dashed border-[#000000]/30 pb-1.5">
        <span className="truncate text-xs font-extrabold uppercase tracking-wider text-[#000000]">
          {listTitle}
        </span>
        <span className="shrink-0 text-[11px] font-bold tabular-nums text-[#000000]">
          {`${items.length} ${copy.delight.receiptItemsSuffix}`}
        </span>
      </div>

      <ul className="mt-2 space-y-1 text-[11px] font-semibold tabular-nums text-[#000000]">
        {visibleItems.map((item) => {
          const qtyPrefix = [item.quantity, item.unit].filter(Boolean).join(" ");
          return (
            <li key={item.id} className="flex items-baseline gap-1.5">
              <span className="max-w-[65%] truncate text-[#000000]">{item.name}</span>
              <span
                aria-hidden="true"
                className="min-w-[12px] flex-1 border-b border-dotted border-[#000000]/40"
              />
              {qtyPrefix ? <span className="shrink-0 text-[#000000]">{qtyPrefix}</span> : null}
            </li>
          );
        })}
      </ul>

      {extraCount > 0 ? (
        <div className="mt-1.5 text-[11px] font-bold tabular-nums text-[#000000]">
          {`+${extraCount} ${copy.delight.receiptMoreSuffix}`}
        </div>
      ) : null}

      <div
        aria-hidden="true"
        data-testid="receipt-waveform-barcode"
        className="mt-3 flex items-end justify-center gap-[3px] border-t border-dashed border-[#000000]/30 pt-2"
      >
        {WAVEFORM_BARCODE_HEIGHTS.map((h, idx) => (
          <span
            key={idx}
            className="w-[2px] rounded-full bg-[#000000]"
            style={{ height: `${h}px` }}
          />
        ))}
      </div>
    </button>
  );
}

export function triggerReceiptPrint(input: {
  listId: string;
  listTitle: string;
  items: ReceiptLineItem[];
  onOpenList?: (listId: string) => void;
  screenKey?: string;
}): boolean {
  if (input.screenKey) {
    const allowed = delightBudget.claim(input.screenKey, "receipt", { allowSameKind: true });
    if (!allowed) return false;
  }

  island.show({
    id: `delight:receipt:${input.listId}`,
    kind: "toast",
    data: {
      title: input.listTitle,
      subtitle: `${input.items.length} ${copy.delight.receiptItemsSuffix}`,
      preferredSize: "large",
      autoDismissMs: 4000,
      customContent: (
        <ReceiptPrint
          listId={input.listId}
          listTitle={input.listTitle}
          items={input.items}
          onOpenList={(id) => {
            island.end(`delight:receipt:${input.listId}`);
            input.onOpenList?.(id);
          }}
        />
      ),
    },
  });
  return true;
}
