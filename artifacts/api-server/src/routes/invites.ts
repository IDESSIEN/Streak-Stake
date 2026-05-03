import { Router, type IRouter } from "express";
import { db, pactInvitesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router: IRouter = Router();

router.post("/invites", async (req, res) => {
  try {
    const { id, fromAddress, fromName, toName, habit, stakePerDay, durationDays } = req.body;
    if (!id || !fromAddress || !fromName || !toName || !habit || stakePerDay == null || durationDays == null) {
      res.status(400).json({ error: "Missing required fields" });
      return;
    }
    const normalizedToName = String(toName).trim().toLowerCase();
    await db.insert(pactInvitesTable).values({
      id,
      fromAddress,
      fromName,
      toName: normalizedToName,
      habit,
      stakePerDay: Number(stakePerDay),
      durationDays: Number(durationDays),
      status: "pending",
    }).onConflictDoNothing();
    res.status(201).json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "POST /invites failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/invites", async (req, res) => {
  try {
    const toName = (req.query.toName as string)?.trim().toLowerCase();
    if (!toName) {
      res.status(400).json({ error: "toName query param required" });
      return;
    }
    const rows = await db
      .select()
      .from(pactInvitesTable)
      .where(and(eq(pactInvitesTable.toName, toName), eq(pactInvitesTable.status, "pending")));
    res.json(rows);
  } catch (err) {
    req.log.error({ err }, "GET /invites failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/invites/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (status !== "accepted" && status !== "rejected") {
      res.status(400).json({ error: "status must be accepted or rejected" });
      return;
    }
    await db
      .update(pactInvitesTable)
      .set({ status, respondedAt: new Date() })
      .where(eq(pactInvitesTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "PATCH /invites/:id failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
