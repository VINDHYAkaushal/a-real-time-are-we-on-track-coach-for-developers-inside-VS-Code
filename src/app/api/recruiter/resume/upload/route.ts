import { NextRequest, NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getToken } from "next-auth/jwt";

import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = (await request.json()) as HandleUploadBody;

  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return NextResponse.json(
        {
          error:
            "Missing BLOB_READ_WRITE_TOKEN. Create a Vercel Blob read-write token and set it in your environment variables.",
        },
        { status: 500 },
      );
    }

    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const token = await getToken({ req: request });
        const userId = token?.sub;
        if (!userId) throw new Error("Not authenticated");

        const payload =
          typeof clientPayload === "string" && clientPayload.length
            ? (JSON.parse(clientPayload) as { jobId?: unknown; mode?: unknown })
            : null;
        const mode = typeof payload?.mode === "string" ? payload.mode : null;
        const jobId = typeof payload?.jobId === "string" ? payload.jobId : "";

        const membership = await prisma.companyMember.findFirst({
          where: { userId },
          orderBy: { createdAt: "asc" },
        });
        if (!membership) throw new Error("No company workspace");

        if (mode === "inbox") {
          const okPrefix = `resumes/inbox/${membership.companyId}/`;
          if (!pathname.startsWith(okPrefix)) throw new Error("Invalid upload path");
          return {
            allowedContentTypes: ["application/pdf"],
            addRandomSuffix: true,
            tokenPayload: JSON.stringify({
              userId,
              companyId: membership.companyId,
              mode: "inbox",
            }),
          };
        }

        if (!jobId) throw new Error("Missing jobId");

        const job = await prisma.job.findUnique({
          where: { id: jobId },
          select: { id: true, companyId: true },
        });
        if (!job || job.companyId !== membership.companyId) throw new Error("Not found");

        const okPrefix = `resumes/${jobId}/`;
        if (!pathname.startsWith(okPrefix)) throw new Error("Invalid upload path");

        return {
          allowedContentTypes: ["application/pdf"],
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({
            userId,
            companyId: membership.companyId,
            jobId,
          }),
        };
      },
      onUploadCompleted: async () => {
        // We persist the blob metadata when the recruiter clicks "Add to job"
        // (at that point we have an Application id to attach to).
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}

