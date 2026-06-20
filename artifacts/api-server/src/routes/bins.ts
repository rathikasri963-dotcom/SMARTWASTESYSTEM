import { Router } from "express";
import { db, binsTable, notificationsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

router.get("/bins", async (req, res) => {
  const { type, status, category } = req.query as { type?: string; status?: string; category?: string };
  const conditions = [];
  if (type) conditions.push(eq(binsTable.type, type as any));
  if (status) conditions.push(eq(binsTable.status, status as any));
  if (category) conditions.push(eq(binsTable.category, category as any));

  const bins = await db.select().from(binsTable).where(conditions.length > 0 ? and(...conditions) : undefined).orderBy(binsTable.id);
  res.json(bins.map(formatBin));
});

router.post("/bins", async (req, res) => {
  const { name, type, category, status, fillLevel, address, lat, lng } = req.body;
  const [bin] = await db.insert(binsTable).values({ name, type, category, status, fillLevel, address, lat, lng }).returning();
  res.status(201).json(formatBin(bin));
});

router.get("/bins/:id", async (req, res) => {
  const id = Number(req.params.id);
  const [bin] = await db.select().from(binsTable).where(eq(binsTable.id, id));
  if (!bin) { res.status(404).json({ error: "Bin not found" }); return; }
  res.json(formatBin(bin));
});

router.put("/bins/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { name, type, category, status, fillLevel, address, lat, lng } = req.body;
  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name;
  if (type !== undefined) updates.type = type;
  if (category !== undefined) updates.category = category;
  if (status !== undefined) updates.status = status;
  if (fillLevel !== undefined) updates.fillLevel = fillLevel;
  if (address !== undefined) updates.address = address;
  if (lat !== undefined) updates.lat = lat;
  if (lng !== undefined) updates.lng = lng;

  const [bin] = await db.update(binsTable).set(updates).where(eq(binsTable.id, id)).returning();
  if (!bin) { res.status(404).json({ error: "Bin not found" }); return; }
  res.json(formatBin(bin));
});

router.delete("/bins/:id", async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(binsTable).where(eq(binsTable.id, id));
  res.status(204).send();
});

router.post("/bins/:id/fill-level", async (req, res) => {
  const id = Number(req.params.id);
  const [bin] = await db.select().from(binsTable).where(eq(binsTable.id, id));
  if (!bin) { res.status(404).json({ error: "Bin not found" }); return; }

  const increase = Math.floor(Math.random() * 11) + 5;
  const newLevel = Math.min(100, bin.fillLevel + increase);
  const newStatus = newLevel >= 90 ? "full" : bin.status === "full" && newLevel < 90 ? "active" : bin.status;

  const [updated] = await db.update(binsTable).set({ fillLevel: newLevel, status: newStatus }).where(eq(binsTable.id, id)).returning();

  if (newLevel >= 90 && bin.fillLevel < 90) {
    await db.insert(notificationsTable).values({
      binId: id,
      type: "bin_full",
      message: `Bin "${bin.name}" is now full (${newLevel}% capacity). Immediate collection required.`,
      isRead: false,
    });
  }

  logger.info({ binId: id, fillLevel: newLevel }, "Fill level simulated");
  res.json(formatBin(updated));
});

function formatBin(bin: typeof binsTable.$inferSelect) {
  return {
    id: bin.id,
    name: bin.name,
    type: bin.type,
    category: bin.category,
    status: bin.status,
    fillLevel: bin.fillLevel,
    address: bin.address,
    lat: bin.lat,
    lng: bin.lng,
    createdAt: bin.createdAt.toISOString(),
  };
}

export default router;
