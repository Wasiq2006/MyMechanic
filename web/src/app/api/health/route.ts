import { type NextResponse } from "next/server";
import { forwardToApi } from "@/lib/api-binding";

export async function GET(): Promise<NextResponse> {
  return forwardToApi("health", { method: "GET" });
}
