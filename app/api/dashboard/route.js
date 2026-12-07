import { dashboardResponse } from "../../../lib/api.mjs";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function GET(request) {
  return dashboardResponse(request);
}
