import { cookies } from "next/headers";

export type Role = "USER" | "ADMIN";

export async function getCurrentUser(): Promise<{ role: Role }> {
  const cookieStore = await cookies();
  const roleCookie = cookieStore.get("role")?.value;

  if (roleCookie === "ADMIN") {
    return { role: "ADMIN" };
  }

  return { role: "USER" };
}
