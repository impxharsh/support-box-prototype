"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AdminNav } from "@/components/AdminNav";

type Ticket = {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  createdAt: string;
};

const STATUS_STYLES: Record<string, string> = {
  OPEN: "bg-emerald-100 text-emerald-800",
  IN_PROGRESS: "bg-blue-100 text-blue-800",
  RESOLVED: "bg-purple-100 text-purple-800",
};

export default function AdminPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/tickets", { cache: "no-store" });
      if (!response.ok) {
        setError("Failed to load tickets.");
        return;
      }
      const data: Ticket[] = await response.json();
      setTickets(data);
    } catch {
      setError("Network error while loading tickets.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  async function updateTicketStatus(
    id: string,
    action: "claim" | "resolve",
    nextStatus: "IN_PROGRESS" | "RESOLVED"
  ) {
    setUpdatingId(id);
    setError(null);

    try {
      const response = await fetch(`/api/tickets/${id}/${action}`, {
        method: "PATCH",
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? `Failed to ${action} ticket.`);
        await loadTickets();
        return;
      }

      setTickets((prev) =>
        prev.map((ticket) =>
          ticket.id === id ? { ...ticket, status: nextStatus } : ticket
        )
      );
    } catch {
      setError(`Network error while trying to ${action} ticket.`);
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <main className="flex flex-1 justify-center bg-zinc-50 px-4 py-12 text-zinc-900">
      <div className="w-full max-w-3xl">
        <div className="flex items-center justify-between">
          <div>
            <Link
              href="/"
              className="text-sm text-zinc-600 transition hover:text-zinc-900"
            >
              &larr; Back to Home
            </Link>
            <h1 className="mt-2 text-2xl font-semibold">Admin Ticket Queue</h1>
          </div>

          <button
            type="button"
            onClick={() => {
              setError(null);
              void loadTickets();
            }}
            disabled={loading}
            className="rounded-md border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        <AdminNav />

        {error && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mt-6 space-y-3">
          {!loading && tickets.length === 0 ? (
            <div className="rounded-lg border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
              No tickets in the queue yet.
            </div>
          ) : (
            tickets.map((ticket) => (
              <div
                key={ticket.id}
                className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-zinc-900">
                      {ticket.title}
                    </h2>
                    <p className="text-sm text-zinc-600">
                      {ticket.description}
                    </p>
                  </div>

                  {ticket.status === "OPEN" && (
                    <button
                      type="button"
                      onClick={() =>
                        void updateTicketStatus(ticket.id, "claim", "IN_PROGRESS")
                      }
                      disabled={updatingId === ticket.id}
                      className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-700 disabled:opacity-50"
                    >
                      {updatingId === ticket.id ? "Claiming..." : "Claim"}
                    </button>
                  )}

                  {ticket.status === "IN_PROGRESS" && (
                    <button
                      type="button"
                      onClick={() =>
                        void updateTicketStatus(ticket.id, "resolve", "RESOLVED")
                      }
                      disabled={updatingId === ticket.id}
                      className="rounded-md bg-purple-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-purple-600 disabled:opacity-50"
                    >
                      {updatingId === ticket.id ? "Resolving..." : "Resolve"}
                    </button>
                  )}

                  {ticket.status === "RESOLVED" && (
                    <Link
                      href={`/admin/faqs?fromTicketId=${encodeURIComponent(ticket.id)}`}
                      className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition hover:bg-zinc-100"
                    >
                      Promote to FAQ
                    </Link>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700">
                    {ticket.category}
                  </span>

                  <span
                    className={`rounded px-2 py-0.5 font-medium ${
                      ticket.priority === "HIGH"
                        ? "bg-red-100 text-red-800"
                        : "bg-zinc-100 text-zinc-700"
                    }`}
                  >
                    {ticket.priority}
                  </span>

                  <span
                    className={`rounded px-2 py-0.5 font-medium ${
                      STATUS_STYLES[ticket.status] ?? "bg-zinc-100 text-zinc-700"
                    }`}
                  >
                    {ticket.status}
                  </span>

                  <span className="ml-auto text-zinc-500">
                    {new Date(ticket.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
