import { NextFunction, Request, Response } from "express";
import { ZodError, ZodSchema } from "zod";

type RequestLocation = "body" | "params" | "query";

export function validateRequest(schema: ZodSchema, location: RequestLocation = "body") {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req[location]);
      // En Express 5, req.query es un getter de solo lectura: defineProperty funciona en body, params y query
      Object.defineProperty(req, location, { value: parsed, writable: true, configurable: true });
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Datos de entrada inválidos",
          details: error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
        return;
      }
      next(error);
    }
  };
}
