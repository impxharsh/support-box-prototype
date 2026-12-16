"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Role } from "@/lib/auth";

export function DevRoleSwitcher({ currentRole }: { currentRole: Role }) {
  const router = useRouter();
  const [switching, setSwitching] = useState(false);

  const nextRole: Role = currentRole === "ADMIN" ? "USER" : "ADMIN";

  async function handleToggle() {
    setSwitching(true);
    try {
      const response = await fetch("/api/dev/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });

      if (response.ok) {
        router.refresh();
      }
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div className="border-b border-zinc-200 bg-white px-4 py-2 text-xs text-zinc-700">
      <div className="mx-auto flex max-w-3xl items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-medium text-zinc-500">Dev Role:</span>
          <span
            className={`rounded px-2 py-0.5 font-semibold ${
              currentRole === "ADMIN"
                ? "bg-amber-100 text-amber-800"
                : "bg-zinc-100 text-zinc-800"
            }`}
          >
            {currentRole}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void handleToggle()}
          disabled={switching}
          className="rounded border border-zinc-300 bg-zinc-50 px-2.5 py-1 font-medium text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50"
        >
          {switching ? "Switching..." : `Switch to ${nextRole}`}
        </button>
      </div>
    </div>
  );
}
