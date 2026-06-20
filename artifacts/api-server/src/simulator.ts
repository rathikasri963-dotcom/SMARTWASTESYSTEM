import { db, binsTable, notificationsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./lib/logger";

export function startSimulator() {
  setInterval(async () => {
    try {
      const bins = await db.select().from(binsTable).where(eq(binsTable.status, "active"));
      if (bins.length === 0) return;

      const fraction = 0.4 + Math.random() * 0.4; // 40-80%
      const count = Math.max(1, Math.round(bins.length * fraction));
      const shuffled = [...bins].sort(() => Math.random() - 0.5).slice(0, count);

      for (const bin of shuffled) {
        const increase = Math.floor(Math.random() * 7) + 3; // 3-9
        const newLevel = Math.min(100, bin.fillLevel + increase);
        const wasFull = bin.fillLevel >= 90;
        const isNowFull = newLevel >= 90;

        await db.update(binsTable)
          .set({ fillLevel: newLevel, status: isNowFull ? "full" : "active" })
          .where(eq(binsTable.id, bin.id));

        if (!wasFull && isNowFull) {
          await db.insert(notificationsTable).values({
            binId: bin.id,
            type: "bin_full",
            message: `Bin "${bin.name}" has crossed 90% capacity (${newLevel}%). Immediate collection required.`,
            isRead: false,
          });
          logger.warn({ binId: bin.id, fillLevel: newLevel }, "Bin full notification created");
        }
      }

      logger.info({ updated: shuffled.length, total: bins.length }, "IoT simulator tick");
    } catch (err) {
      logger.error({ err }, "Simulator tick error");
    }
  }, 45_000);

  logger.info("IoT fill-level simulator started (45s interval)");
}
