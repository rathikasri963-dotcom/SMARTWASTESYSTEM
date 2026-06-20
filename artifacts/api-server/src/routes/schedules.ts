import { Router } from "express";
import { db, schedulesTable, binsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/schedules", async (_req, res) => {
  const rows = await db
    .select({
      id: schedulesTable.id,
      binId: schedulesTable.binId,
      binName: binsTable.name,
      scheduledDate: schedulesTable.scheduledDate,
      status: schedulesTable.status,
      collectorName: schedulesTable.collectorName,
      notes: schedulesTable.notes,
    })
    .from(schedulesTable)
    .leftJoin(binsTable, eq(schedulesTable.binId, binsTable.id))
    .orderBy(schedulesTable.id);

  res.json(rows.map(formatSchedule));
});

router.post("/schedules", async (req, res) => {
  const { binId, scheduledDate, status, collectorName, notes } = req.body;
  const [row] = await db.insert(schedulesTable).values({ binId, scheduledDate, status, collectorName, notes }).returning();
  const [bin] = await db.select({ name: binsTable.name }).from(binsTable).where(eq(binsTable.id, row.binId!));
  res.status(201).json(formatSchedule({ ...row, binName: bin?.name ?? null }));
});

router.put("/schedules/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { binId, scheduledDate, status, collectorName, notes } = req.body;
  const updates: Record<string, unknown> = {};
  if (binId !== undefined) updates.binId = binId;
  if (scheduledDate !== undefined) updates.scheduledDate = scheduledDate;
  if (status !== undefined) updates.status = status;
  if (collectorName !== undefined) updates.collectorName = collectorName;
  if (notes !== undefined) updates.notes = notes;

  const [row] = await db.update(schedulesTable).set(updates).where(eq(schedulesTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Schedule not found" }); return; }
  const [bin] = await db.select({ name: binsTable.name }).from(binsTable).where(eq(binsTable.id, row.binId!));
  res.json(formatSchedule({ ...row, binName: bin?.name ?? null }));
});

router.delete("/schedules/:id", async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(schedulesTable).where(eq(schedulesTable.id, id));
  res.status(204).send();
});

function formatSchedule(s: { id: number; binId: number | null; binName: string | null; scheduledDate: string; status: string; collectorName: string; notes: string | null }) {
  return {
    id: s.id,
    binId: s.binId,
    binName: s.binName,
    scheduledDate: s.scheduledDate,
    status: s.status,
    collectorName: s.collectorName,
    notes: s.notes ?? null,
  };
}

export default router;
