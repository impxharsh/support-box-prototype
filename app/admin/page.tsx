"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminNav } from "@/components/AdminNav";
import { getCategoryLabel } from "@/lib/ticket-allotment";

type Agent = {
  id: string;
  name: string;
  email: string;
  lastAssignedAt: string | null;
};

type Ticket = {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  assignedToId: string | null;
  assignedTo: { id: string; name: string; email: string } | null;
  assignedAt: string | null;
  slaDueAt: string | null;
  escalatedAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  reopenCount: number;
  createdAt: string;
};

const STATUS_FILTERS = [
  "ALL",
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
] as const;

const STATUS_STYLES: Record<string, string> = {
  OPEN: "bg-emerald-100 text-emerald-800",
  IN_PROGRESS: "bg-blue-100 text-blue-800",
  RESOLVED: "bg-purple-100 text-purple-800",
  CLOSED: "bg-zinc-200 text-zinc-700",
};

const PRIORITY_STYLES: Record<string, string> = {
  URGENT: "bg-red-600 text-white",
  HIGH: "bg-red-100 text-red-800",
  MEDIUM: "bg-zinc-100 text-zinc-700",
  NORMAL: "bg-zinc-100 text-zinc-700",
  LOW: "bg-zinc-50 text-zinc-500 border border-zinc-200",
};

export default function AdminPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [sweeping, setSweeping] = useState(false);
  const [sweepSummary, setSweepSummary] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] =
    useState<(typeof STATUS_FILTERS)[number]>("ALL");
  const [nowMs, setNowMs] = useState<number>(0);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ticketsRes, agentsRes] = await Promise.all([
        fetch("/api/tickets", { cache: "no-store" }),
        fetch("/api/agents", { cache: "no-store" }),
      ]);

      if (!ticketsRes.ok) {
        setError("Failed to load tickets.");
        return;
      }

      const ticketsData: Ticket[] = await ticketsRes.json();
      setTickets(ticketsData);
      setNowMs(Date.now());

      if (agentsRes.ok) {
        const agentsData = await agentsRes.json();
        setAgents(Array.isArray(agentsData) ? agentsData : []);
      }
    } catch {
      setError("Network error while loading tickets.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function claimTicket(id: string) {
    setUpdatingId(id);
    setError(null);

    try {
      const response = await fetch(`/api/tickets/${id}/claim`, {
        method: "PATCH",
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data?.error ?? "Failed to claim ticket.");
        await loadData();
        return;
      }

      setTickets((prev) =>
        prev.map((ticket) =>
          ticket.id === id ? { ...ticket, status: "IN_PROGRESS" } : ticket
        )
      );
      setNowMs(Date.now());
    } catch {
      setError("Network error while trying to claim ticket.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function patchTicket(
    id: string,
    payload: { status?: string; assignedToId?: string | null },
    actionLabel: string
  ) {
    setUpdatingId(id);
    setError(null);

    try {
      const response = await fetch(`/api/tickets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data?.error ?? `Failed to ${actionLabel} ticket.`);
        await loadData();
        return;
      }

      setTickets((prev) =>
        prev.map((ticket) => (ticket.id === id ? (data as Ticket) : ticket))
      );
      setNowMs(Date.now());
    } catch {
      setError(`Network error while trying to ${actionLabel} ticket.`);
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleRunSweep() {
    setSweeping(true);
    setError(null);
    setSweepSummary(null);

    try {
      const response = await fetch("/api/cron/ticket-sweep", {
        method: "POST",
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data?.error ?? "Failed to run SLA sweep.");
        return;
      }

      setSweepSummary(
        `SLA sweep complete: ${data.escalatedCount ?? 0} escalated · ${data.closedCount ?? 0
        } auto-closed`
      );
      await loadData();
    } catch {
      setError("Network error while running SLA sweep.");
    } finally {
      setSweeping(false);
    }
  }

  const statusCounts = useMemo(() => {
    const counts: Record<(typeof STATUS_FILTERS)[number], number> = {
      ALL: tickets.length,
      OPEN: 0,
      IN_PROGRESS: 0,
      RESOLVED: 0,
      CLOSED: 0,
    };
    for (const ticket of tickets) {
      if (ticket.status !== "ALL" && ticket.status in counts) {
        counts[ticket.status as (typeof STATUS_FILTERS)[number]] += 1;
      }
    }
    return counts;
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    if (statusFilter === "ALL") return tickets;
    return tickets.filter((ticket) => ticket.status === statusFilter);
  }, [tickets, statusFilter]);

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
            <h1 className="mt-2 text-2xl font-semibold">Admin Ticket Queue</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRunSweep()}
              disabled={sweeping || loading}
              className="rounded-md border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50"
            >
              {sweeping ? "Running Sweep..." : "Run SLA Sweep"}
            </button>

            <button
              type="button"
              onClick={() => {
                setError(null);
                void loadData();
              }}
              disabled={loading}
              className="rounded-md border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50"
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>

        <AdminNav />

        {sweepSummary && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            <span>{sweepSummary}</span>
            <button
              type="button"
              onClick={() => setSweepSummary(null)}
              className="shrink-0 text-xs font-medium text-emerald-800 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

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

        <div className="mt-5 flex flex-wrap items-center gap-2">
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

        <div className="mt-5 space-y-3">
          {!loading && filteredTickets.length === 0 ? (
            <div className="rounded-lg border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
              {tickets.length === 0
                ? "No tickets in the queue yet."
                : "No tickets match the selected status filter."}
            </div>
          ) : (
            filteredTickets.map((ticket) => {
              const isBusy = updatingId === ticket.id;
              const isActive =
                ticket.status === "OPEN" || ticket.status === "IN_PROGRESS";
              const isOverdue =
                isActive &&
                !ticket.escalatedAt &&
                ticket.slaDueAt !== null &&
                nowMs > 0 &&
                new Date(ticket.slaDueAt).getTime() <= nowMs;
              const hasInactiveAssignee =
                ticket.assignedTo !== null &&
                !agents.some((agent) => agent.id === ticket.assignedTo?.id);

              return (
                <div
                  key={ticket.id}
                  className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h2 className="text-base font-semibold text-zinc-900">
                        {ticket.title}
                      </h2>
                      <p className="text-sm text-zinc-600">
                        {ticket.description}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {ticket.status === "OPEN" && (
                        <button
                          type="button"
                          onClick={() => void claimTicket(ticket.id)}
                          disabled={isBusy}
                          className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-700 disabled:opacity-50"
                        >
                          {isBusy ? "Claiming..." : "Claim"}
                        </button>
                      )}

                      {ticket.status === "IN_PROGRESS" && (
                        <button
                          type="button"
                          onClick={() =>
                            void patchTicket(
                              ticket.id,
                              { status: "RESOLVED" },
                              "resolve"
                            )
                          }
                          disabled={isBusy}
                          className="rounded-md bg-purple-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-purple-600 disabled:opacity-50"
                        >
                          {isBusy ? "Resolving..." : "Resolve"}
                        </button>
                      )}

                      {ticket.status === "RESOLVED" && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void patchTicket(
                                ticket.id,
                                { status: "CLOSED" },
                                "close"
                              )
                            }
                            disabled={isBusy}
                            className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-700 disabled:opacity-50"
                          >
                            Close
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void patchTicket(
                                ticket.id,
                                { status: "OPEN" },
                                "reopen"
                              )
                            }
                            disabled={isBusy}
                            className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50"
                          >
                            Reopen
                          </button>
                          <Link
                            href={`/admin/faqs?fromTicketId=${encodeURIComponent(
                              ticket.id
                            )}`}
                            className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition hover:bg-zinc-100"
                          >
                            Promote to FAQ
                          </Link>
                        </>
                      )}

                      {ticket.status === "CLOSED" && (
                        <button
                          type="button"
                          onClick={() =>
                            void patchTicket(
                              ticket.id,
                              { status: "OPEN" },
                              "reopen"
                            )
                          }
                          disabled={isBusy}
                          className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50"
                        >
                          Reopen
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700">
                      {getCategoryLabel(ticket.category)}
                    </span>

                    <span
                      className={`rounded px-2 py-0.5 font-medium ${PRIORITY_STYLES[ticket.priority] ??
                        "bg-zinc-100 text-zinc-700"
                        }`}
                    >
                      {ticket.priority}
                    </span>

                    <span
                      className={`rounded px-2 py-0.5 font-medium ${STATUS_STYLES[ticket.status] ??
                        "bg-zinc-100 text-zinc-700"
                        }`}
                    >
                      {ticket.status}
                    </span>

                    {ticket.escalatedAt && (
                      <span
                        title={`Escalated ${new Date(
                          ticket.escalatedAt
                        ).toLocaleString()}`}
                        className="rounded border border-red-200 bg-red-50 px-2 py-0.5 font-medium text-red-700"
                      >
                        Escalated
                      </span>
                    )}

                    {isOverdue && (
                      <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                        SLA Overdue
                      </span>
                    )}

                    {isActive &&
                      !ticket.escalatedAt &&
                      !isOverdue &&
                      ticket.slaDueAt && (
                        <span className="rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-zinc-600">
                          SLA due {new Date(ticket.slaDueAt).toLocaleString()}
                        </span>
                      )}

                    {ticket.reopenCount > 0 && (
                      <span className="rounded border border-zinc-300 bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700">
                        Reopened &times;{ticket.reopenCount}
                      </span>
                    )}

                    <label className="flex items-center gap-1.5 text-zinc-600">
                      <span>Assignee:</span>
                      <select
                        aria-label={`Assignee for ${ticket.title}`}
                        value={ticket.assignedToId ?? ""}
                        disabled={isBusy}
                        onChange={(e) =>
                          void patchTicket(
                            ticket.id,
                            { assignedToId: e.target.value || null },
                            "reassign"
                          )
                        }
                        className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-xs text-zinc-800 focus:border-zinc-900 focus:outline-none disabled:opacity-50"
                      >
                        <option value="">Unassigned</option>
                        {hasInactiveAssignee && ticket.assignedTo && (
                          <option value={ticket.assignedTo.id}>
                            {ticket.assignedTo.name} (inactive)
                          </option>
                        )}
                        {agents.map((agent) => (
                          <option key={agent.id} value={agent.id}>
                            {agent.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <span className="ml-auto text-zinc-500">
                      {new Date(ticket.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </main>
  );
}