import { NextResponse } from "next/server";
import { prometheusExport } from "@/lib/metrics";

export async function GET() {
  const body = prometheusExport();
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/plain; version=0.0.4",
      "Cache-Control": "no-store",
    },
  });
}