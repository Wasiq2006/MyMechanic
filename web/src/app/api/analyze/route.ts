import { NextResponse, type NextRequest } from "next/server";
import { forwardToApi } from "@/lib/api-binding";

export async function POST(request: NextRequest): Promise<NextResponse> {
  let rawBody: string;
  try {
    const parsed = (await request.json()) as unknown;
    rawBody = JSON.stringify(parsed);
  } catch {
    return NextResponse.json(
      { detail: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  return forwardToApi("analyze", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: rawBody,
  });
}
