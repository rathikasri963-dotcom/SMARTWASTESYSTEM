import { Request, Response, NextFunction } from "express";

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const unprotected = [
    "/api/healthz",
    "/api/auth/login",
    "/api/auth/logout",
    "/api/auth/me",
  ];

  if (unprotected.some((path) => req.path === path || req.path.startsWith(path + "/"))) {
    return next();
  }

  if (!req.session.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  next();
}
