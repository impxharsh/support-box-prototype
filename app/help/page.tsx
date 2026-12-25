"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";

type FieldErrors = Record<string, string[] | undefined>;

type Faq = {
  id: string;
  question: string;
  answer: string;
  category: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  keywords: string[];
  isPinned: boolean;
  helpfulCount: number;
  unhelpfulCount: number;
  createdAt: string;
  updatedAt: string;
};

const FAQ_CATEGORIES = ["ALL", "TECH", "OPS", "GENERAL"] as const;
const DEFAULT_VISIBLE_FAQS = 6;
const MAX_PREFILL_TITLE_LENGTH = 120;

export default function HelpPage() {
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [faqLoading, setFaqLoading] = useState(true);
  const [faqError, setFaqError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [showAllFaqs, setShowAllFaqs] = useState(false);

  const [votedFaqs, setVotedFaqs] = useState<Record<string, "yes" | "no">>({});
  const [pendingFeedbackId, setPendingFeedbackId] = useState<string | null>(
    null
  );
  const [feedbackErrors, setFeedbackErrors] = useState<
    Record<string, string | null>
  >({});

  const formCardRef = useRef<HTMLDivElement | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("TECH");
  const [priority, setPriority] = useState("NORMAL");

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchFaqs() {
      setFaqLoading(true);
      setFaqError(null);
      try {
        const params = new URLSearchParams();
        if (selectedCategory !== "ALL") {
          params.set("category", selectedCategory);
        }
        if (searchQuery.trim()) {
          params.set("search", searchQuery.trim());
        }

        const query = params.toString();
        const url = query ? `/api/faqs?${query}` : "/api/faqs";
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          setFaqError("Failed to load FAQs.");
          return;
        }
        const data: Faq[] = await response.json();
        setFaqs(data);
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          setFaqError("Network error while loading FAQs.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setFaqLoading(false);
        }
      }
    }

    void fetchFaqs();
    return () => controller.abort();
  }, [selectedCategory, searchQuery]);

  async function handleFeedback(faq: Faq, helpful: boolean) {
    if (votedFaqs[faq.id] || pendingFeedbackId === faq.id) {
      return;
    }

    setFeedbackErrors((prev) => ({ ...prev, [faq.id]: null }));

    if (!helpful) {
      setShowForm(true);
      setCategory(faq.category);
      if (title.trim() === "") {
        const draftTitle =
          searchQuery.trim() !== ""
            ? searchQuery.trim()
            : `Need help with: ${faq.question}`;
        setTitle(draftTitle.slice(0, MAX_PREFILL_TITLE_LENGTH));
      }
      setTimeout(() => {
        formCardRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 50);
    }

    setPendingFeedbackId(faq.id);
    try {
      const response = await fetch(`/api/faqs/${faq.id}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ helpful }),
      });

      if (!response.ok) {
        let message = "Could not save feedback. Please try again.";
        try {
          const data = await response.json();
          if (typeof data?.error === "string") {
            message = data.error;
          }
        } catch {
          // Keep fallback error message
        }
        setFeedbackErrors((prev) => ({ ...prev, [faq.id]: message }));
        return;
      }

      setVotedFaqs((prev) => ({
        ...prev,
        [faq.id]: helpful ? "yes" : "no",
      }));
    } catch {
      setFeedbackErrors((prev) => ({
        ...prev,
        [faq.id]: "Network error while saving feedback.",
      }));
    } finally {
      setPendingFeedbackId(null);
    }
  }

  const isDefaultBrowseView =
    searchQuery.trim() === "" && selectedCategory === "ALL";
  const hasHiddenFaqs = isDefaultBrowseView && faqs.length > DEFAULT_VISIBLE_FAQS;
  const visibleFaqs =
    isDefaultBrowseView && !showAllFaqs
      ? faqs.slice(0, DEFAULT_VISIBLE_FAQS)
      : faqs;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setGeneralError(null);
    setCreatedId(null);

    try {
      const response = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, category, priority }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.details) {
          setFieldErrors(data.details);
        } else {
          setGeneralError(data.error ?? "Failed to submit ticket.");
        }
        return;
      }

      setCreatedId(data.id);
      setTitle("");
      setDescription("");
      setCategory("TECH");
      setPriority("NORMAL");
    } catch {
      setGeneralError("Network error while submitting ticket.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex flex-1 justify-center bg-zinc-50 px-4 py-12 text-zinc-900">
      <div className="w-full max-w-lg">
        <Link
          href="/"
          className="text-sm text-zinc-600 transition hover:text-zinc-900"
        >
          &larr; Back to Home
        </Link>

        <section className="mt-4 rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-semibold">Help Center & FAQs</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Search common answers before opening a support ticket.
          </p>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search FAQs..."
            aria-label="Search FAQs"
            className="mt-4 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
          />

          <div className="mt-3 flex flex-wrap gap-2">
            {FAQ_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${selectedCategory === cat
                    ? "bg-zinc-900 text-white"
                    : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                  }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-2">
            {faqError && (
              <p className="text-sm text-red-600">{faqError}</p>
            )}

            {faqLoading ? (
              <p className="py-3 text-sm text-zinc-500">Loading FAQs...</p>
            ) : faqs.length === 0 ? (
              <p className="py-3 text-sm text-zinc-500">
                No matching FAQs found.
              </p>
            ) : (
              <>
                {visibleFaqs.map((faq) => {
                  const isOpen = openFaqId === faq.id;
                  const vote = votedFaqs[faq.id];
                  const isPending = pendingFeedbackId === faq.id;
                  const itemFeedbackError = feedbackErrors[faq.id];

                  return (
                    <div
                      key={faq.id}
                      className="rounded-md border border-zinc-200"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setOpenFaqId(isOpen ? null : faq.id)
                        }
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm font-medium text-zinc-900 hover:bg-zinc-50"
                      >
                        <span className="flex flex-wrap items-center gap-2">
                          <span>{faq.question}</span>
                          {faq.isPinned && (
                            <span className="rounded border border-zinc-300 bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">
                              Pinned
                            </span>
                          )}
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          <span className="rounded bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                            {faq.category}
                          </span>
                          <span className="text-zinc-400">
                            {isOpen ? "−" : "+"}
                          </span>
                        </span>
                      </button>
                      {isOpen && (
                        <div className="border-t border-zinc-100 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-600">
                          <p>{faq.answer}</p>

                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-200/80 pt-2.5 text-xs"
                          >
                            {vote === "yes" ? (
                              <span className="font-medium text-zinc-700">
                                Thanks for the feedback!
                              </span>
                            ) : vote === "no" ? (
                              <span className="font-medium text-zinc-700">
                                Sorry that didn&apos;t help — we opened the
                                ticket form below.
                              </span>
                            ) : (
                              <>
                                <span className="text-zinc-500">
                                  Was this helpful?
                                </span>
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleFeedback(faq, true);
                                  }}
                                  className="rounded border border-zinc-300 bg-white px-2.5 py-1 font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50"
                                >
                                  Yes
                                </button>
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleFeedback(faq, false);
                                  }}
                                  className="rounded border border-zinc-300 bg-white px-2.5 py-1 font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50"
                                >
                                  No
                                </button>
                              </>
                            )}
                            {itemFeedbackError && (
                              <span className="w-full text-xs text-red-600">
                                {itemFeedbackError}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {hasHiddenFaqs && (
                  <button
                    type="button"
                    onClick={() => setShowAllFaqs((prev) => !prev)}
                    className="mt-2 w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100"
                  >
                    {showAllFaqs ? "Show fewer" : `Show all ${faqs.length} FAQs`}
                  </button>
                )}
              </>
            )}
          </div>
        </section>

        {!showForm ? (
          <div className="mt-6 rounded-lg border border-zinc-200 bg-white p-6 text-center shadow-sm">
            <p className="text-sm font-medium text-zinc-900">
              Still have any queries?
            </p>
            <p className="mt-1 text-xs text-zinc-600">
              Didn&apos;t find what you were looking for in the FAQs above?
            </p>
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="mt-4 rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-700"
            >
              Submit a Ticket
            </button>
          </div>
        ) : (
          <div
            ref={formCardRef}
            className="mt-6 rounded-lg border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">
                  Submit a Support Ticket
                </h2>
                <p className="mt-1 text-sm text-zinc-600">
                  Describe your issue and our team will pick it up from the
                  queue.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="shrink-0 text-xs font-medium text-zinc-500 transition hover:text-zinc-900"
              >
                Hide
              </button>
            </div>

            {createdId && (
              <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                Ticket submitted! Reference ID:{" "}
                <span className="font-mono font-medium">{createdId}</span>
              </div>
            )}

            {generalError && (
              <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {generalError}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="title"
                  className="block text-sm font-medium text-zinc-700"
                >
                  Title
                </label>
                <input
                  id="title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Short summary of the issue"
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
                />
                {fieldErrors.title?.[0] && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.title[0]}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="description"
                  className="block text-sm font-medium text-zinc-700"
                >
                  Description
                </label>
                <textarea
                  id="description"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share steps or context..."
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
                />
                {fieldErrors.description?.[0] && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.description[0]}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="category"
                    className="block text-sm font-medium text-zinc-700"
                  >
                    Category
                  </label>
                  <select
                    id="category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
                  >
                    <option value="TECH">TECH</option>
                    <option value="OPS">OPS</option>
                    <option value="GENERAL">GENERAL</option>
                  </select>
                  {fieldErrors.category?.[0] && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.category[0]}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="priority"
                    className="block text-sm font-medium text-zinc-700"
                  >
                    Priority
                  </label>
                  <select
                    id="priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
                  >
                    <option value="NORMAL">NORMAL</option>
                    <option value="HIGH">HIGH</option>
                  </select>
                  {fieldErrors.priority?.[0] && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.priority[0]}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-md bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit Ticket"}
              </button>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}