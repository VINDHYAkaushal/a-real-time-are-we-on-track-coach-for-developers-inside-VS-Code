import { NextResponse } from "next/server";

export const runtime = "nodejs";

const COOKIE_NAME = "sploink_gate";
const PASSWORD = "helloworld";

export async function POST(req: Request) {
  let password = "";
  const ct = req.headers.get("content-type") ?? "";
  try {
    if (ct.includes("application/json")) {
      const json = (await req.json().catch(() => null)) as any;
      password = typeof json?.password === "string" ? json.password : "";
    } else if (ct.includes("application/x-www-form-urlencoded") || ct.includes("multipart/form-data")) {
      const fd = await req.formData();
      password = typeof fd.get("password") === "string" ? String(fd.get("password")) : "";
    }
  } catch {
    password = "";
  }

  if (password !== PASSWORD) {
    return NextResponse.json({ ok: false, error: "Incorrect password" }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true }, { status: 200 });
  res.cookies.set({
    name: COOKIE_NAME,
    value: "1",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true }, { status: 200 });
  res.cookies.set({
    name: COOKIE_NAME,
    value: "0",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}

