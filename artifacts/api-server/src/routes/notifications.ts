import { Router } from "express";
import { db, notificationsTable, binsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router = Router();

router.get("/notifications", async (_req, res) => {
  const rows = await db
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
    .limit(100);

  res.json(rows.map(formatNotification));
});

// MUST be before /:id/read
router.post("/notifications/read-all", async (_req, res) => {
  await db.update(notificationsTable).set({ isRead: true });
  res.json({ ok: true });
});

router.post("/notifications/:id/read", async (req, res) => {
  const id = Number(req.params.id);
  const [row] = await db.update(notificationsTable).set({ isRead: true }).where(eq(notificationsTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Notification not found" }); return; }
  const [bin] = row.binId ? await db.select({ name: binsTable.name }).from(binsTable).where(eq(binsTable.id, row.binId)) : [null];
  res.json(formatNotification({ ...row, binName: bin?.name ?? null }));
});

function formatNotification(n: { id: number; binId: number | null; binName: string | null; type: string; message: string; isRead: boolean; createdAt: Date }) {
  return {
    id: n.id,
    binId: n.binId,
    binName: n.binName,
    type: n.type,
    message: n.message,
    isRead: n.isRead,
    createdAt: n.createdAt.toISOString(),
  };
}

export default router;
