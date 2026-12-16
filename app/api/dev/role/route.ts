import { NextResponse } from "next/server";
import { z } from "zod";

const roleSchema = z.object({
  role: z.enum(["USER", "ADMIN"]),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = roleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Role must be USER or ADMIN" },
      { status: 400 }
    );
  }

  const response = NextResponse.json({ role: parsed.data.role }, { status: 200 });
  response.cookies.set("role", parsed.data.role, {
    httpOnly: true,
    path: "/",
  });

  return response;
}
