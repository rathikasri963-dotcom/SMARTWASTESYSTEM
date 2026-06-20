import { Router } from "express";
import { db, classificationsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/classifications", async (_req, res) => {
  const list = await db.select().from(classificationsTable).orderBy(classificationsTable.id);
  res.json(list.map(formatClassification));
});

router.post("/classifications", async (req, res) => {
  const { wasteType, description, recyclable, disposalMethod, colorCode } = req.body;
  const [item] = await db.insert(classificationsTable).values({ wasteType, description, recyclable, disposalMethod, colorCode }).returning();
  res.status(201).json(formatClassification(item));
});

router.delete("/classifications/:id", async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(classificationsTable).where(eq(classificationsTable.id, id));
  res.status(204).send();
});

function formatClassification(c: typeof classificationsTable.$inferSelect) {
  return {
    id: c.id,
    wasteType: c.wasteType,
    description: c.description,
    recyclable: c.recyclable,
    disposalMethod: c.disposalMethod,
    colorCode: c.colorCode,
  };
}

export default router;
