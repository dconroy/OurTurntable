import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { processAvailableJobs } from "../src/server/jobs";
import { logEvent } from "../src/server/log";

const POLL_MS = 1500;

async function loop() {
  logEvent("worker_started");
  for (;;) {
    await processAvailableJobs();
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

void loop();
