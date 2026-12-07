"use client";

import { copy } from "@cookalong/config";
import { Badge, Button, Sheet } from "@cookalong/ui";
import { useUploadStore } from "@/stores/uploadStore";

export function UploadManagerSheet() {
  const items = useUploadStore((s) => s.items);
  const drawerOpen = useUploadStore((s) => s.drawerOpen);
  const setDrawerOpen = useUploadStore((s) => s.setDrawerOpen);
  const pause = useUploadStore((s) => s.pause);
  const resume = useUploadStore((s) => s.resume);
  const retry = useUploadStore((s) => s.retry);
  const cancel = useUploadStore((s) => s.cancel);
  const clearCompleted = useUploadStore((s) => s.clearCompleted);

  if (items.length === 0) return null;

  const activeCount = items.filter((i) => i.status === "uploading" || i.status === "queued").length;

  return (
    <>
      <div className="fixed bottom-16 right-4 z-40 md:bottom-4">
        <Button type="button" variant="primary" onClick={() => setDrawerOpen(!drawerOpen)}>
          {`${copy.uploads.queueHeading} (${activeCount > 0 ? `${activeCount} active` : items.length})`}
        </Button>
      </div>

      <Sheet
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={copy.uploads.queueHeading}
      >
        <div className="space-y-3 text-sm">
          <div className="flex justify-end">
            <Button type="button" variant="secondary" onClick={clearCompleted}>
              {copy.uploads.clearCompleted}
            </Button>
          </div>
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.id} className="border border-[var(--ui-border)] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium truncate max-w-[200px]">{item.fileName}</span>
                  <Badge tone={item.status === "failed" ? "warn" : item.status === "done" ? "info" : "neutral"}>
                    {item.status}
                  </Badge>
                </div>
                <div
                  role="progressbar"
                  aria-label={`Upload progress for ${item.fileName}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={item.progressPct}
                  className="h-2 w-full border border-[var(--ui-border)] bg-[var(--ui-surface)]"
                >
                  <div
                    className="h-full bg-[var(--ui-fg)]"
                    style={{ width: `${item.progressPct}%` }}
                  />
                </div>
                {item.error ? <p role="alert" className="text-xs text-red-600">{item.error}</p> : null}
                <div className="flex flex-wrap gap-1">
                  {item.status === "uploading" ? (
                    <Button type="button" variant="secondary" onClick={() => pause(item.id)}>
                      {copy.uploads.pause}
                    </Button>
                  ) : null}
                  {item.status === "paused" ? (
                    <Button type="button" variant="secondary" onClick={() => resume(item.id)}>
                      {copy.uploads.resume}
                    </Button>
                  ) : null}
                  {item.status === "failed" ? (
                    <Button type="button" variant="secondary" onClick={() => retry(item.id)}>
                      {copy.uploads.retry}
                    </Button>
                  ) : null}
                  {item.status === "uploading" || item.status === "queued" || item.status === "paused" ? (
                    <Button type="button" variant="ghost" onClick={() => cancel(item.id)}>
                      {copy.uploads.cancel}
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Sheet>
    </>
  );
}
