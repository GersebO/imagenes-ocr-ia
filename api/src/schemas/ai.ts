import { z } from "zod";

// El tope máximo de caracteres (AI_MAX_TEXT_CHARS) se valida en services/ai.ts para responder HTTP 413 (CA-19, Q-1)
export const improveTextSchema = z.object({
  text: z.string({ message: "El texto es requerido" }).trim().min(1, "El texto no puede estar vacío"),
  imageTokens: z
    .number({ message: "Los tokens de la imagen deben ser un número" })
    .int("Los tokens de la imagen deben ser un número entero")
    .min(1, "Los tokens de la imagen deben ser al menos 1"),
});

export type ImproveTextInput = z.infer<typeof improveTextSchema>;
