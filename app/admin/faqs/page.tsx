import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AdminFaqsClient } from "./AdminFaqsClient";

async function AdminFaqsGuard() {
  const user = await getCurrentUser();
  if (user.role !== "ADMIN") {
    redirect("/help");
  }
  return <AdminFaqsClient />;
}

export default function AdminFaqsPage() {
  return (
    <Suspense fallback={null}>
      <AdminFaqsGuard />
    </Suspense>
  );
}
