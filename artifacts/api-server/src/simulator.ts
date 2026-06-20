import { db, binsTable, notificationsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./lib/logger";

export function startSimulator() {
  let tickCount = 0;

  // Every 20 seconds: fill each compartment independently
  setInterval(async () => {
    tickCount++;
    try {
      const bins = await db.select().from(binsTable).where(eq(binsTable.status, "active"));
      if (bins.length === 0) return;

      const fraction = 0.4 + Math.random() * 0.4;
      const count = Math.max(1, Math.round(bins.length * fraction));
      const shuffled = [...bins].sort(() => Math.random() - 0.5).slice(0, count);

      let alerts = 0;
      for (const bin of shuffled) {
        // Each compartment fills at a different rate reflecting real waste generation patterns
        const rInc = Math.floor(Math.random() * 7) + 2;   // recyclable: 2–8%
        const bInc = Math.floor(Math.random() * 5) + 1;   // biodegradable: 1–5%
        const nInc = Math.floor(Math.random() * 4) + 1;   // non-biodegradable: 1–4%

        const rf = Math.min(100, bin.recyclableFill + rInc);
        const bf = Math.min(100, bin.biodegradableFill + bInc);
        const nf = Math.min(100, bin.nonBiodegradableFill + nInc);
        const overall = Math.max(rf, bf, nf);
        const wasFull = bin.fillLevel >= 90;
        const isNowFull = overall >= 90;

        await db.update(binsTable)
          .set({ recyclableFill: rf, biodegradableFill: bf, nonBiodegradableFill: nf, fillLevel: overall, status: isNowFull ? "full" : "active" })
          .where(eq(binsTable.id, bin.id));

        if (!wasFull && isNowFull) {
          await db.insert(notificationsTable).values({
            binId: bin.id, type: "bin_full",
            message: `Bin "${bin.name}" crossed 90% capacity (R:${rf}% B:${bf}% N:${nf}%). Immediate collection required.`,
            isRead: false,
          });
          alerts++;
        }
      }
      logger.info({ tick: tickCount, updated: shuffled.length, total: bins.length, alerts }, "IoT simulator tick");
    } catch (err) {
      logger.error({ err }, "Simulator tick error");
    }
  }, 20_000);

  // Every 3 minutes: reset ~30% of full bins (simulates collection trucks)
  setInterval(async () => {
    try {
      const fullBins = await db.select().from(binsTable).where(eq(binsTable.status, "full"));
      if (fullBins.length === 0) return;
      const toReset = fullBins.sort(() => Math.random() - 0.5).slice(0, Math.max(1, Math.round(fullBins.length * 0.3)));
      for (const bin of toReset) {
        const resetLevel = Math.floor(Math.random() * 15) + 3;
        await db.update(binsTable)
          .set({ recyclableFill: resetLevel, biodegradableFill: Math.floor(resetLevel * 0.6), nonBiodegradableFill: Math.floor(resetLevel * 0.4), fillLevel: resetLevel, status: "active" })
          .where(eq(binsTable.id, bin.id));
        await db.insert(notificationsTable).values({
          binId: bin.id, type: "collection",
          message: `Bin "${bin.name}" collected and reset to ${resetLevel}% capacity.`,
          isRead: false,
        });
      }
      logger.info({ reset: toReset.length }, "Collection simulator: bins reset");
    } catch (err) {
      logger.error({ err }, "Collection reset error");
    }
  }, 3 * 60_000);

  logger.info("IoT simulator started — fill tick: 20s, collection reset: 3min");
}
