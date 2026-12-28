"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AdminNav } from "@/components/AdminNav";
import {
  ALL_CATEGORY_VALUES,
  PRIMARY_CATEGORIES,
  getCategoryLabel,
  isLegacyCategory,
  toPrimaryCategory,
} from "@/lib/ticket-allotment";

type FaqStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

type Faq = {
  id: string;
  question: string;
  answer: string;
  category: string;
  status: FaqStatus;
  keywords: string[];
  isPinned: boolean;
  helpfulCount: number;
  unhelpfulCount: number;
  createdAt: string;
  updatedAt: string;
};

type Ticket = {
  id: string;
  title: string;
  description: string;
  category: string;
};

type FieldErrors = Record<string, string[] | undefined>;

const STATUS_FILTERS = ["ALL", "PUBLISHED", "DRAFT", "ARCHIVED"] as const;
const DEFAULT_CATEGORY = PRIMARY_CATEGORIES[0].value;

const STATUS_BADGE_STYLES: Record<FaqStatus, string> = {
  PUBLISHED: "bg-emerald-100 text-emerald-800",
  DRAFT: "bg-amber-100 text-amber-800",
  ARCHIVED: "bg-zinc-200 text-zinc-700",
};

function parseKeywords(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of raw.split(",")) {
    const clean = part.trim().toLowerCase();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }

  return result;
}

function toEditableCategory(value: string): string {
  return (ALL_CATEGORY_VALUES as readonly string[]).includes(value)
    ? value
    : DEFAULT_CATEGORY;
}

export function AdminFaqsClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromTicketId = searchParams.get("fromTicketId");
  const handledTicketIdRef = useRef<string | null>(null);

  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] =
    useState<(typeof STATUS_FILTERS)[number]>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState<Faq | null>(null);
  const [isPromoted, setIsPromoted] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [category, setCategory] = useState<string>(DEFAULT_CATEGORY);
  const [status, setStatus] = useState<FaqStatus>("DRAFT");
  const [keywordsInput, setKeywordsInput] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const loadFaqs = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/faqs?includeAll=true", {
        cache: "no-store",
      });
      if (!response.ok) {
        let message = "Failed to load FAQs.";
        try {
          const data = await response.json();
          if (typeof data?.error === "string") {
            message = data.error;
          }
        } catch {
          // keep fallback
        }
        setError(message);
        return;
      }
      const data: Faq[] = await response.json();
      setFaqs(data);
    } catch {
      setError("Network error while loading FAQs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFaqs();
  }, [loadFaqs]);

  // Handle "Promote to FAQ" flow via ?fromTicketId=...
  useEffect(() => {
    if (!fromTicketId || handledTicketIdRef.current === fromTicketId) {
      return;
    }
    handledTicketIdRef.current = fromTicketId;

    async function loadSourceTicket(ticketId: string) {
      try {
        const response = await fetch("/api/tickets", { cache: "no-store" });
        if (!response.ok) {
          setError("Could not load ticket details to promote to FAQ.");
          return;
        }
        const tickets: Ticket[] = await response.json();
        const match = tickets.find((t) => t.id === ticketId);
        if (!match) {
          setError("Ticket not found for promotion to FAQ.");
          return;
        }

        setEditingFaq(null);
        setIsPromoted(true);
        setQuestion(match.title);
        setAnswer(match.description);
        setCategory(toPrimaryCategory(match.category));
        setStatus("DRAFT");
        setKeywordsInput("");
        setIsPinned(false);
        setModalError(null);
        setFieldErrors({});
        setModalOpen(true);
      } catch {
        setError("Network error while loading ticket details.");
      } finally {
        router.replace("/admin/faqs", { scroll: false });
      }
    }

    void loadSourceTicket(fromTicketId);
  }, [fromTicketId, router]);

  const closeModal = useCallback(() => {
    if (saving) return;
    setModalOpen(false);
    setEditingFaq(null);
    setIsPromoted(false);
    setModalError(null);
    setFieldErrors({});
  }, [saving]);

  useEffect(() => {
    if (!modalOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeModal();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalOpen, closeModal]);

  function openCreateModal() {
    setEditingFaq(null);
    setIsPromoted(false);
    setQuestion("");
    setAnswer("");
    setCategory(DEFAULT_CATEGORY);
    setStatus("DRAFT");
    setKeywordsInput("");
    setIsPinned(false);
    setModalError(null);
    setFieldErrors({});
    setModalOpen(true);
  }

  function openEditModal(faq: Faq) {
    setEditingFaq(faq);
    setIsPromoted(false);
    setQuestion(faq.question);
    setAnswer(faq.answer);
    setCategory(toEditableCategory(faq.category));
    setStatus(faq.status);
    setKeywordsInput(faq.keywords.join(", "));
    setIsPinned(faq.isPinned);
    setModalError(null);
    setFieldErrors({});
    setModalOpen(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setModalError(null);
    setFieldErrors({});

    const payload = {
      question,
      answer,
      category,
      status,
      keywords: parseKeywords(keywordsInput),
      isPinned,
    };

    try {
      const response = await fetch(
        editingFaq ? `/api/faqs/${editingFaq.id}` : "/api/faqs",
        {
          method: editingFaq ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        if (data?.details && Object.keys(data.details).length > 0) {
          setFieldErrors(data.details);
        } else {
          setModalError(data?.error ?? "Failed to save FAQ.");
        }
        return;
      }

      setModalOpen(false);
      setEditingFaq(null);
      setIsPromoted(false);
      setError(null);
      await loadFaqs();
    } catch {
      setModalError("Network error while saving FAQ.");
    } finally {
      setSaving(false);
    }
  }

  async function runRowAction(
    id: string,
    url: string,
    method: "PATCH" | "DELETE",
    body?: Record<string, unknown>
  ) {
    setPendingId(id);
    setError(null);

    try {
      const response = await fetch(url, {
        method,
        ...(body
          ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
          : {}),
      });

      if (!response.ok) {
        let message = "Action failed. Please try again.";
        try {
          const data = await response.json();
          if (typeof data?.error === "string") {
            message = data.error;
          }
        } catch {
          // keep fallback
        }
        setError(message);
        return;
      }

      await loadFaqs();
    } catch {
      setError("Network error while updating FAQ.");
    } finally {
      setPendingId(null);
    }
  }

  const statusCounts = useMemo(() => {
    const counts: Record<(typeof STATUS_FILTERS)[number], number> = {
      ALL: faqs.length,
      PUBLISHED: 0,
      DRAFT: 0,
      ARCHIVED: 0,
    };
    for (const faq of faqs) {
      counts[faq.status] += 1;
    }
    return counts;
  }, [faqs]);

  const legacyCategoriesInUse = useMemo(() => {
    const seen = new Set<string>();
    for (const faq of faqs) {
      if (isLegacyCategory(faq.category)) {
        seen.add(faq.category);
      }
    }
    if (isLegacyCategory(categoryFilter)) {
      seen.add(categoryFilter);
    }
    return Array.from(seen);
  }, [faqs, categoryFilter]);

  const filteredFaqs = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return faqs.filter((faq) => {
      if (statusFilter !== "ALL" && faq.status !== statusFilter) return false;
      if (categoryFilter !== "ALL" && faq.category !== categoryFilter) {
        return false;
      }
      if (!needle) return true;
      return (
        faq.question.toLowerCase().includes(needle) ||
        faq.answer.toLowerCase().includes(needle) ||
        faq.keywords.some((kw) => kw.toLowerCase().includes(needle))
      );
    });
  }, [faqs, statusFilter, categoryFilter, searchQuery]);

  return (
    <main className="flex flex-1 justify-center bg-zinc-50 px-4 py-12 text-zinc-900">
      <div className="w-full max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/"
              className="text-sm text-zinc-600 transition hover:text-zinc-900"
            >
              &larr; Back to Home
            </Link>
            <h1 className="mt-2 text-2xl font-semibold">Manage FAQs</h1>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-700"
          >
            + New FAQ
          </button>
        </div>

        <AdminNav />

        {error && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="shrink-0 text-xs font-medium text-red-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <section className="mt-5 space-y-3 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${statusFilter === st
                    ? "bg-zinc-900 text-white"
                    : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                  }`}
              >
                {st} ({statusCounts[st]})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCategoryFilter("ALL")}
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition ${categoryFilter === "ALL"
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
                  }`}
              >
                All
              </button>
              {PRIMARY_CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategoryFilter(cat.value)}
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition ${categoryFilter === cat.value
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
                    }`}
                >
                  {cat.label}
                </button>
              ))}
              {legacyCategoriesInUse.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition ${categoryFilter === cat
                      ? "border-amber-700 bg-amber-700 text-white"
                      : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                    }`}
                >
                  {getCategoryLabel(cat)}
                </button>
              ))}
            </div>

            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search question, answer, keywords..."
              aria-label="Search FAQs"
              className="w-full rounded-md border border-zinc-300 px-3 py-1.5 text-sm focus:border-zinc-900 focus:outline-none sm:w-64"
            />
          </div>
        </section>

        <div className="mt-5 space-y-3">
          {loading ? (
            <div className="rounded-lg border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
              Loading FAQs...
            </div>
          ) : filteredFaqs.length === 0 ? (
            <div className="rounded-lg border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
              {faqs.length === 0
                ? "No FAQs yet. Create your first FAQ above."
                : "No FAQs match the current filters."}
            </div>
          ) : (
            filteredFaqs.map((faq) => {
              const isBusy = pendingId === faq.id;
              return (
                <div
                  key={faq.id}
                  className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-zinc-900">
                          {faq.question}
                        </h2>
                        {faq.isPinned && (
                          <span className="rounded border border-zinc-300 bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">
                            Pinned
                          </span>
                        )}
                      </div>
                      <p className="line-clamp-2 text-sm text-zinc-600">
                        {faq.answer}
                      </p>
                      {faq.keywords.length > 0 && (
                        <p className="text-xs text-zinc-500">
                          Keywords: {faq.keywords.join(", ")}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditModal(faq)}
                        className="rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void runRowAction(
                            faq.id,
                            `/api/faqs/${faq.id}`,
                            "PATCH",
                            { isPinned: !faq.isPinned }
                          )
                        }
                        className="rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50"
                      >
                        {faq.isPinned ? "Unpin" : "Pin"}
                      </button>

                      {(faq.status === "DRAFT" ||
                        faq.status === "ARCHIVED") && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void runRowAction(
                                faq.id,
                                `/api/faqs/${faq.id}`,
                                "PATCH",
                                { status: "PUBLISHED" }
                              )
                            }
                            className="rounded bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-zinc-700 disabled:opacity-50"
                          >
                            Publish
                          </button>
                        )}

                      {(faq.status === "PUBLISHED" ||
                        faq.status === "DRAFT") && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void runRowAction(
                                faq.id,
                                `/api/faqs/${faq.id}`,
                                "DELETE"
                              )
                            }
                            className="rounded border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:bg-zinc-200 disabled:opacity-50"
                          >
                            Archive
                          </button>
                        )}

                      {faq.status === "ARCHIVED" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void runRowAction(
                              faq.id,
                              `/api/faqs/${faq.id}`,
                              "PATCH",
                              { status: "DRAFT" }
                            )
                          }
                          className="rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50"
                        >
                          Restore to Draft
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`rounded px-2 py-0.5 font-medium ${isLegacyCategory(faq.category)
                          ? "border border-amber-200 bg-amber-50 text-amber-800"
                          : "bg-zinc-100 text-zinc-700"
                        }`}
                    >
                      {getCategoryLabel(faq.category)}
                    </span>

                    <span
                      className={`rounded px-2 py-0.5 font-medium ${STATUS_BADGE_STYLES[faq.status]
                        }`}
                    >
                      {faq.status}
                    </span>

                    <span className="text-zinc-500">
                      {faq.helpfulCount} helpful &middot; {faq.unhelpfulCount}{" "}
                      unhelpful
                    </span>

                    <span className="ml-auto text-zinc-500">
                      Updated {new Date(faq.updatedAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {modalOpen && (
        <div
          onClick={closeModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/50 p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="faq-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-lg border border-zinc-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="faq-modal-title" className="text-lg font-semibold">
                {editingFaq ? "Edit FAQ" : "Create FAQ"}
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={closeModal}
                className="text-sm text-zinc-500 transition hover:text-zinc-900 disabled:opacity-50"
              >
                Cancel
              </button>
            </div>

            {isPromoted && (
              <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                Review and remove any personal or user-specific details before
                publishing.
              </div>
            )}

            {modalError && (
              <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSave} noValidate className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="faq-question"
                  className="block text-sm font-medium text-zinc-700"
                >
                  Question
                </label>
                <input
                  id="faq-question"
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="How do I..."
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
                />
                {fieldErrors.question?.[0] && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.question[0]}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="faq-answer"
                  className="block text-sm font-medium text-zinc-700"
                >
                  Answer
                </label>
                <textarea
                  id="faq-answer"
                  rows={4}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Provide a clear, reusable answer..."
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
                />
                {fieldErrors.answer?.[0] && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.answer[0]}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="faq-category"
                    className="block text-sm font-medium text-zinc-700"
                  >
                    Category
                  </label>
                  <select
                    id="faq-category"
                    value={category}
                    onChange={(e) =>
                      setCategory(toEditableCategory(e.target.value))
                    }
                    className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
                  >
                    {PRIMARY_CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                    {isLegacyCategory(category) && (
                      <option value={category}>
                        {getCategoryLabel(category)}
                      </option>
                    )}
                  </select>
                  {fieldErrors.category?.[0] && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.category[0]}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="faq-status"
                    className="block text-sm font-medium text-zinc-700"
                  >
                    Status
                  </label>
                  <select
                    id="faq-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as FaqStatus)}
                    className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
                  >
                    <option value="DRAFT">DRAFT</option>
                    <option value="PUBLISHED">PUBLISHED</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </select>
                  {fieldErrors.status?.[0] && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.status[0]}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="faq-keywords"
                  className="block text-sm font-medium text-zinc-700"
                >
                  Keywords{" "}
                  <span className="font-normal text-zinc-500">
                    (comma-separated)
                  </span>
                </label>
                <input
                  id="faq-keywords"
                  type="text"
                  value={keywordsInput}
                  onChange={(e) => setKeywordsInput(e.target.value)}
                  placeholder="vpn, sso, login"
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
                />
                {fieldErrors.keywords?.[0] && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.keywords[0]}
                  </p>
                )}
              </div>

              <label className="flex items-center gap-2 text-sm text-zinc-700">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
                />
                Pin to top of /help
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={closeModal}
                  className="rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingFaq
                      ? "Save Changes"
                      : "Create FAQ"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}