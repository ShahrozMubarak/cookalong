"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Select,
  Skeleton,
  useToast,
} from "@cookalong/ui";
import { recipeKeys } from "@/lib/query-keys";
import { useSession } from "@/lib/session";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";

export interface CommentReplyRecord {
  id?: string;
  body?: string;
  is_creator_answer?: boolean;
  author?: { id?: string; display_name?: string; handle?: string; role?: string };
}

export interface CommentThreadRecord {
  id: string;
  step_id: string | null;
  kind?: "comment" | "question" | "answer" | "tip";
  body: string;
  pinned: boolean;
  helpful_count: number;
  viewer_voted_helpful?: boolean;
  is_creator_answer?: boolean;
  has_creator_answer?: boolean;
  has_pinned_answer?: boolean;
  author: { id?: string; display_name: string; handle: string; role?: string };
  replies: CommentReplyRecord[];
}

interface FaqStepGroup {
  step_id: string;
  step_position: number;
  step_title: string;
  items: Array<{
    question: CommentThreadRecord;
    answers: CommentReplyRecord[];
  }>;
}

export function RecipeCommentsSection({
  recipe,
  initialComments,
}: {
  recipe: MockRecipeDetail;
  initialComments?: CommentThreadRecord[];
}) {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { user, status: sessionStatus } = useSession();

  const [stepFilter, setStepFilter] = useState("all");
  const [composerBody, setComposerBody] = useState("");
  const [composerKind, setComposerKind] = useState<"question" | "comment" | "tip">("question");
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");

  const isCreatorOrMod = Boolean(
    user && (user.id === recipe.creator.id || user.role === "creator" || user.role === "admin"),
  );

  const commentsQuery = useQuery({
    queryKey: recipeKeys.comments(recipe.id, stepFilter),
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (stepFilter !== "all") qs.set("step_id", stepFilter);
      const res = await fetch(
        `/api/v1/recipes/${encodeURIComponent(recipe.id)}/comments?${qs.toString()}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("Failed to load comments.");
      return (await res.json()) as { data: CommentThreadRecord[] };
    },
    ...(initialComments && stepFilter === "all" && initialComments.length > 0
      ? { initialData: { data: initialComments } }
      : {}),
  });

  const faqQuery = useQuery({
    queryKey: recipeKeys.faq(recipe.id),
    queryFn: async () => {
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/faq`, {
        credentials: "include",
      });
      if (!res.ok) return { total_faqs: 0, steps: [] as FaqStepGroup[] };
      return (await res.json()) as { total_faqs: number; steps: FaqStepGroup[] };
    },
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["recipes", "detail", recipe.id] });
    void queryClient.invalidateQueries({ queryKey: ["recipes", "comments", recipe.id] });
    void queryClient.invalidateQueries({ queryKey: recipeKeys.faq(recipe.id) });
  };

  const postMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          step_id: stepFilter === "all" ? null : stepFilter,
          kind: composerKind,
          body: composerBody.trim(),
        }),
      });
      if (!res.ok) throw new Error("Could not post comment.");
    },
    onSuccess: () => {
      setComposerBody("");
      notify({ title: copy.comments.postedToast, tone: "success" });
      invalidateAll();
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const replyMutation = useMutation({
    mutationFn: async (parentId: string) => {
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          parent_id: parentId,
          step_id: stepFilter === "all" ? null : stepFilter,
          kind: "comment",
          body: replyText.trim(),
        }),
      });
      if (!res.ok) throw new Error("Could not post reply.");
    },
    onSuccess: () => {
      setReplyTargetId(null);
      setReplyText("");
      invalidateAll();
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const voteMutation = useMutation({
    mutationFn: async ({ id, nextVoted }: { id: string; nextVoted: boolean }) => {
      const res = await fetch(`/api/v1/comments/${encodeURIComponent(id)}/helpful`, {
        method: nextVoted ? "POST" : "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Vote failed.");
    },
    onSuccess: invalidateAll,
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const pinMutation = useMutation({
    mutationFn: async ({ id, nextPinned }: { id: string; nextPinned: boolean }) => {
      const res = await fetch(`/api/v1/comments/${encodeURIComponent(id)}/pin`, {
        method: nextPinned ? "POST" : "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Pin failed.");
    },
    onSuccess: invalidateAll,
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const editMutation = useMutation({
    mutationFn: async ({ id, body }: { id: string; body: string }) => {
      const res = await fetch(`/api/v1/comments/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ body: body.trim() }),
      });
      if (!res.ok) throw new Error("Edit failed.");
    },
    onSuccess: () => {
      setEditingId(null);
      setEditText("");
      invalidateAll();
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/v1/comments/${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Delete failed.");
    },
    onSuccess: invalidateAll,
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTargetId) return;
    const res = await fetch("/api/v1/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        target_type: "comment",
        target_id: reportTargetId,
        reason: reportReason.trim() || "spam",
      }),
    });
    if (res.ok) {
      notify({ title: copy.comments.reportedToast, tone: "success" });
    }
    setReportTargetId(null);
    setReportReason("");
  };

  // Preserve exact backend ranking order (never re-sort client-side).
  const threads = commentsQuery.data?.data ?? [];

  const visibleFaqGroups = (faqQuery.data?.steps ?? []).filter(
    (g) => stepFilter === "all" || g.step_id === stepFilter,
  );

  return (
    <section aria-label={copy.recipe.tabs.qa} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select
          label="Filter by step"
          value={stepFilter}
          onValueChange={setStepFilter}
          options={[
            { value: "all", label: copy.comments.allSteps },
            ...recipe.steps.map((s) => ({
              value: s.id,
              label: `${copy.comments.stepPrefix} ${s.position}: ${s.title}`,
            })),
          ]}
        />
      </div>

      {/* Step FAQ */}
      <div className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4 space-y-2">
        <h3 className="text-sm font-semibold">{copy.comments.faqHeading}</h3>
        {visibleFaqGroups.length === 0 ? (
          <p className="text-xs text-[var(--ui-muted)]">{copy.comments.noFaq}</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {visibleFaqGroups.map((group) =>
              group.items.map((item) => (
                <li key={item.question.id} className="border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--ui-muted)]">
                    <span>{`${copy.comments.stepPrefix} ${group.step_position}: ${group.step_title}`}</span>
                    <Badge tone="info">{copy.comments.pinnedBadge}</Badge>
                  </div>
                  <p className="font-medium">{item.question.body}</p>
                  {item.answers[0] ? (
                    <p className="text-xs text-[var(--ui-muted)]">{item.answers[0].body}</p>
                  ) : null}
                </li>
              )),
            )}
          </ul>
        )}
      </div>

      {/* Composer */}
      {sessionStatus === "authed" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!composerBody.trim() || postMutation.isPending) return;
            postMutation.mutate();
          }}
          className="border border-[var(--ui-border)] p-4 space-y-3 text-sm"
        >
          <div className="flex flex-wrap gap-2 items-center" role="group" aria-label={copy.comments.kindLabel}>
            {(["question", "comment", "tip"] as const).map((k) => (
              <Button
                key={k}
                type="button"
                variant={composerKind === k ? "primary" : "secondary"}
                aria-pressed={composerKind === k}
                onClick={() => setComposerKind(k)}
              >
                {copy.comments.kinds[k]}
              </Button>
            ))}
          </div>
          <textarea
            rows={2}
            value={composerBody}
            onChange={(e) => setComposerBody(e.target.value)}
            placeholder={copy.comments.composerPlaceholder}
            className="w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2"
          />
          <Button type="submit" disabled={!composerBody.trim() || postMutation.isPending}>
            {copy.comments.postButton}
          </Button>
        </form>
      ) : (
        <div className="border border-[var(--ui-border)] p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-[var(--ui-muted)]">{copy.recipe.askQuestionHint}</p>
          <Link
            href={`${ROUTES.login}?returnTo=${encodeURIComponent(`/r/${recipe.slug}`)}`}
            className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3 text-sm font-medium"
          >
            {copy.nav.login}
          </Link>
        </div>
      )}

      {/* Comments List */}
      {commentsQuery.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : commentsQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void commentsQuery.refetch()} />
      ) : threads.length === 0 ? (
        <EmptyState title={copy.common.empty} />
      ) : (
        <ul className="space-y-3" data-testid="comments-list">
          {threads.map((comment) => {
            const isAuthor = Boolean(user && comment.author.id && comment.author.id === user.id);
            const stepPos = comment.step_id
              ? recipe.steps.find((s) => s.id === comment.step_id)?.position
              : undefined;

            return (
              <li
                key={comment.id}
                data-testid="comment-thread"
                className="border border-[var(--ui-border)] p-3 space-y-2 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{comment.author.display_name}</span>
                    {comment.author.role === "creator" ? (
                      <Badge tone="info">{copy.comments.creatorBadge}</Badge>
                    ) : null}
                    {stepPos ? <Badge>{`${copy.comments.stepPrefix} ${stepPos}`}</Badge> : null}
                    {comment.kind ? <Badge>{comment.kind}</Badge> : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {comment.pinned ? <Badge tone="info">{copy.comments.pinnedBadge}</Badge> : null}
                    {comment.has_creator_answer || comment.is_creator_answer ? (
                      <Badge tone="info">{copy.comments.acceptedBadge}</Badge>
                    ) : null}
                  </div>
                </div>

                {editingId === comment.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!editText.trim()) return;
                      editMutation.mutate({ id: comment.id, body: editText });
                    }}
                    className="space-y-2"
                  >
                    <textarea
                      rows={2}
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      className="w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2"
                    />
                    <div className="flex gap-2">
                      <Button type="submit">{copy.comments.saveEdit}</Button>
                      <Button type="button" variant="ghost" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <p>{comment.body}</p>
                )}

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Button
                    type="button"
                    variant={comment.viewer_voted_helpful ? "primary" : "secondary"}
                    aria-pressed={Boolean(comment.viewer_voted_helpful)}
                    onClick={() => {
                      if (sessionStatus !== "authed") return;
                      voteMutation.mutate({
                        id: comment.id,
                        nextVoted: !comment.viewer_voted_helpful,
                      });
                    }}
                  >
                    {`${copy.comments.helpfulButton} (${comment.helpful_count})`}
                  </Button>
                  {sessionStatus === "authed" ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() =>
                        setReplyTargetId((cur) => (cur === comment.id ? null : comment.id))
                      }
                    >
                      {copy.comments.replyButton}
                    </Button>
                  ) : null}
                  {isCreatorOrMod ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() =>
                        pinMutation.mutate({ id: comment.id, nextPinned: !comment.pinned })
                      }
                    >
                      {comment.pinned ? copy.comments.unpinButton : copy.comments.pinButton}
                    </Button>
                  ) : null}
                  {isAuthor ? (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          setEditingId(comment.id);
                          setEditText(comment.body);
                        }}
                      >
                        {copy.comments.editButton}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => deleteMutation.mutate(comment.id)}
                      >
                        {copy.comments.deleteButton}
                      </Button>
                    </>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setReportTargetId(comment.id)}
                  >
                    {copy.comments.reportButton}
                  </Button>
                </div>

                {replyTargetId === comment.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!replyText.trim()) return;
                      replyMutation.mutate(comment.id);
                    }}
                    className="flex gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={copy.comments.replyPlaceholder}
                      className="ui-touch-target flex-1 border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
                    />
                    <Button type="submit" disabled={!replyText.trim() || replyMutation.isPending}>
                      {copy.comments.sendReply}
                    </Button>
                  </form>
                ) : null}

                {comment.replies.length > 0 ? (
                  <ul className="border-l-2 border-[var(--ui-border)] pl-3 space-y-1 text-xs">
                    {comment.replies.map((reply, rIdx) => (
                      <li key={reply.id ?? `${comment.id}-r-${rIdx}`}>
                        <span className="font-medium">
                          {reply.author?.display_name ?? "Creator"}:{" "}
                        </span>
                        <span>{reply.body}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <Dialog
        open={Boolean(reportTargetId)}
        onOpenChange={(open) => {
          if (!open) setReportTargetId(null);
        }}
        title={copy.comments.reportDialogTitle}
      >
        <form onSubmit={(e) => void handleReport(e)} className="space-y-3 text-sm">
          <textarea
            rows={3}
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder={copy.comments.reportReasonPlaceholder}
            className="w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2"
          />
          <Button type="submit">{copy.comments.submitReport}</Button>
        </form>
      </Dialog>
    </section>
  );
}
