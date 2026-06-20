import { Router } from "express";
import { db, binsTable, classificationsTable, schedulesTable, notificationsTable } from "@workspace/db";
import { eq, count, desc } from "drizzle-orm";

const router = Router();

router.get("/dashboard/stats", async (_req, res) => {
  const bins = await db.select().from(binsTable);
  const totalBins = bins.length;
  const fullBins = bins.filter((b) => b.status === "full").length;
  const activeBins = bins.filter((b) => b.status === "active").length;

  const pendingCount = await db
    .select({ count: count() })
    .from(schedulesTable)
    .where(eq(schedulesTable.status, "pending"));
  const pendingCollections = pendingCount[0]?.count ?? 0;

  const classifications = await db.select().from(classificationsTable);
  const recyclableTypes = classifications.filter((c) => c.recyclable).map((c) => c.wasteType.toLowerCase());
  const recyclableBins = bins.filter((b) => recyclableTypes.includes(b.type));
  const recyclableRate = totalBins > 0 ? Math.round((recyclableBins.length / totalBins) * 100) : 0;

  const wasteTypeCounts: Record<string, number> = {};
  for (const bin of bins) {
    wasteTypeCounts[bin.type] = (wasteTypeCounts[bin.type] ?? 0) + 1;
  }
  const wasteByType = Object.entries(wasteTypeCounts).map(([type, count]) => ({ type, count }));

  const recentRows = await db
    .select({
      id: notificationsTable.id,
      binId: notificationsTable.binId,
      binName: binsTable.name,
      type: notificationsTable.type,
      message: notificationsTable.message,
      isRead: notificationsTable.isRead,
      createdAt: notificationsTable.createdAt,
    })
    .from(notificationsTable)
    .leftJoin(binsTable, eq(notificationsTable.binId, binsTable.id))
    .orderBy(desc(notificationsTable.createdAt))
    .limit(5);

  const recentNotifications = recentRows.map((n) => ({
    id: n.id,
    binId: n.binId,
    binName: n.binName ?? null,
    type: n.type,
    message: n.message,
    isRead: n.isRead,
    createdAt: n.createdAt.toISOString(),
  }));

  res.json({
    totalBins,
    fullBins,
    activeBins,
    pendingCollections: Number(pendingCollections),
    recyclableRate,
    wasteByType,
    recentNotifications,
  });
});

export default router;
