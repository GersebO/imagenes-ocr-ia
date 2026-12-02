import { NextFunction, Request, Response } from "express";
import * as OcrService from "../services/ocr";
import { sendResponse } from "../utils/sendResponse";

export async function convert(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await OcrService.convert(req.file?.buffer);
    sendResponse(req, res, result);
  } catch (err) {
    next(err);
  }
}
