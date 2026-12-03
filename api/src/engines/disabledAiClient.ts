// Implementación de AiClient cuando la IA está deshabilitada (RQ-14).
import { AiClient, AiCompletion, AiDisabledError, ImageMimeType } from "../interfaces/engines";

export class DisabledAiClient implements AiClient {
  public readonly mode = "disabled" as const;

  public isEnabled(): boolean {
    return false;
  }

  public async improveText(_text: string): Promise<AiCompletion> {
    throw new AiDisabledError();
  }

  public async describeImage(_image: Buffer, _mediaType: ImageMimeType): Promise<AiCompletion> {
    throw new AiDisabledError();
  }
}
