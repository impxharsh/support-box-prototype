import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

async function AdminGuard({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (user.role !== "ADMIN") {
    redirect("/help");
  }
  return <>{children}</>;
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={null}>
      <AdminGuard>{children}</AdminGuard>
    </Suspense>
  );
}
