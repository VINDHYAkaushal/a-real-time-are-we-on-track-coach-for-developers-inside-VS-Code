import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

import { mintExtToken } from "@/lib/extToken";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = await getToken({ req });
  const userId = token?.sub ?? null;
  const accessToken = (token?.accessToken as string | undefined) ?? null;

  if (!userId || !accessToken) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  try {
    const minted = await mintExtToken({ userId, githubAccessToken: accessToken });
    return NextResponse.json({
      token: minted.token,
      expiresAt: new Date(minted.exp * 1000).toISOString(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to mint token";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

