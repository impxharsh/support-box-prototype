import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";

async function AdminQueueLink() {
  const user = await getCurrentUser();
  if (user.role !== "ADMIN") {
    return null;
  }

  return (
    <Link
      href="/admin"
      className="rounded-md border border-zinc-300 bg-white px-4 py-2.5 text-center text-sm font-medium text-zinc-900 transition hover:bg-zinc-100"
    >
      Admin Queue (/admin)
    </Link>
  );
}

export default async function HomePage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-12 text-zinc-900">
      <div className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight">Support Box</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Submit a support request or manage the incoming ticket queue.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <Link
            href="/help"
            className="rounded-md bg-zinc-900 px-4 py-2.5 text-center text-sm font-medium text-white transition hover:bg-zinc-700"
          >
            Submit a Ticket (/help)
          </Link>
          <Suspense fallback={null}>
            <AdminQueueLink />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
