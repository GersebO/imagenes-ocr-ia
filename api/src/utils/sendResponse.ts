import { Request, Response } from "express";

export function sendResponse<T>(req: Request, res: Response, data: T, statusCode: number = 200): void {
  res.status(statusCode).json({
    success: true,
    data,
    error: null,
    requestId: req.headers["x-request-id"],
  });
}
