import { dashboard } from "./dashboard.mjs";
import { loadSnapshot } from "./source.mjs";

export async function dashboardResponse(request, load = loadSnapshot) {
  try {
    return Response.json(
      dashboard(await load(), new URL(request.url).searchParams),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof RangeError)
      return Response.json({ error: error.message }, { status: 400 });
    console.error("Usage data load failed:", error.message);
    return Response.json(
      { error: "Usage data is unavailable. Check the source file and retry." },
      { status: 503 },
    );
  }
}
