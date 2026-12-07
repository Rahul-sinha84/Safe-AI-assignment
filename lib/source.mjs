import { readFile } from "node:fs/promises";
import path from "node:path";
import { prepareData } from "./data.mjs";

export async function loadSnapshot() {
  try {
    return prepareData(
      JSON.parse(
        await readFile(path.join(process.cwd(), "service-usage.json"), "utf8"),
      ),
    );
  } catch (cause) {
    throw new Error(
      "Usage data could not be read. Check that the source file is a JSON array of daily observations.",
      { cause },
    );
  }
}
