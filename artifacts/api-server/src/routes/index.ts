import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import binsRouter from "./bins";
import classificationsRouter from "./classifications";
import schedulesRouter from "./schedules";
import notificationsRouter from "./notifications";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

// Auth guard — allows healthz and auth routes through
router.use((req: Request, res: Response, next: NextFunction) => {
  const unprotected = ["/healthz", "/auth/login", "/auth/logout", "/auth/me"];
  if (unprotected.some((p) => req.path === p || req.path.startsWith(p + "/"))) {
    return next();
  }
  if (!req.session?.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
});

router.use(healthRouter);
router.use(authRouter);
router.use(binsRouter);
router.use(classificationsRouter);
router.use(schedulesRouter);
router.use(notificationsRouter);
router.use(dashboardRouter);

export default router;
