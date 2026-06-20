import { Router } from "express";
import { logger } from "../lib/logger";

const router = Router();

const VALID_USER = {
  username: "RATHI",
  password: "12334",
  displayName: "Rathi Admin",
};

router.post("/auth/login", (req, res) => {
  const { username, password } = req.body as { username?: string; password?: string };

  if (username === VALID_USER.username && password === VALID_USER.password) {
    req.session.user = { username: VALID_USER.username, displayName: VALID_USER.displayName };
    logger.info({ username }, "User logged in");
    res.json({ username: VALID_USER.username, displayName: VALID_USER.displayName });
  } else {
    logger.warn({ username }, "Failed login attempt");
    res.status(401).json({ error: "Invalid credentials" });
  }
});

router.post("/auth/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

router.get("/auth/me", (req, res) => {
  if (!req.session.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.json(req.session.user);
});

export default router;
