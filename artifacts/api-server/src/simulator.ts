import { db, binsTable, notificationsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "./lib/logger";

export function startSimulator() {
  let tickCount = 0;

  setInterval(async () => {
    tickCount++;
    try {
      const bins = await db.select().from(binsTable).where(eq(binsTable.status, "active"));
      if (bins.length === 0) return;

      const fraction = 0.4 + Math.random() * 0.4; // 40–80%
      const count = Math.max(1, Math.round(bins.length * fraction));
      const shuffled = [...bins].sort(() => Math.random() - 0.5).slice(0, count);

      let notified = 0;
      for (const bin of shuffled) {
        const increase = Math.floor(Math.random() * 7) + 3; // 3–9
        const newLevel = Math.min(100, bin.fillLevel + increase);
        const wasFull = bin.fillLevel >= 90;
        const isNowFull = newLevel >= 90;

        await db
          .update(binsTable)
          .set({ fillLevel: newLevel, status: isNowFull ? "full" : "active" })
          .where(eq(binsTable.id, bin.id));

        if (!wasFull && isNowFull) {
          await db.insert(notificationsTable).values({
            binId: bin.id,
            type: "bin_full",
            message: `Bin "${bin.name}" crossed 90% capacity (${newLevel}%). Immediate collection required.`,
            isRead: false,
          });
          notified++;
        }
      }

      logger.info({ tick: tickCount, updated: shuffled.length, total: bins.length, alerts: notified }, "IoT simulator tick");
    } catch (err) {
      logger.error({ err }, "Simulator tick error");
    }
  }, 20_000); // every 20 seconds — fast enough to see live changes without hardware

  // Also reset full bins that have been "collected" every 3 minutes
  setInterval(async () => {
    try {
      const fullBins = await db.select().from(binsTable).where(eq(binsTable.status, "full"));
      if (fullBins.length === 0) return;

      // Reset ~30% of full bins to simulate collection
      const toReset = fullBins
        .sort(() => Math.random() - 0.5)
        .slice(0, Math.max(1, Math.round(fullBins.length * 0.3)));

      for (const bin of toReset) {
        const resetLevel = Math.floor(Math.random() * 20) + 5; // 5–25%
        await db
          .update(binsTable)
          .set({ fillLevel: resetLevel, status: "active" })
          .where(eq(binsTable.id, bin.id));

        await db.insert(notificationsTable).values({
          binId: bin.id,
          type: "collection",
          message: `Bin "${bin.name}" has been collected and reset to ${resetLevel}% capacity.`,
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
