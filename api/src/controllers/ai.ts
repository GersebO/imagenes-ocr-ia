import { NextFunction, Request, Response } from "express";
import type { ImproveTextInput } from "../schemas/ai";
import * as AiService from "../services/ai";
import { sendResponse } from "../utils/sendResponse";

export function status(req: Request, res: Response, next: NextFunction): void {
  try {
    sendResponse(req, res, AiService.getStatus());
  } catch (err) {
    next(err);
  }
}

export async function improve(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { text, imageTokens } = req.body as ImproveTextInput;
    const result = await AiService.improve(text, imageTokens);
    sendResponse(req, res, result);
  } catch (err) {
    next(err);
  }
}

export async function describe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await AiService.describe(req.file?.buffer);
    sendResponse(req, res, result);
  } catch (err) {
    next(err);
  }
}
