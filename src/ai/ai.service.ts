import { BadGatewayException, GatewayTimeoutException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AiService {
  constructor(private readonly config: ConfigService) {}

  async generateEventDescription(prompt: string): Promise<{ description: string }> {
    const apiKey = this.config.get<string>('AI_API_KEY');
    if (!apiKey) throw new ServiceUnavailableException('AI description service is not configured');

    const endpoint = this.config.get<string>('AI_API_URL') || 'https://api.openai.com/v1/chat/completions';
    const model = this.config.get<string>('AI_MODEL') || 'gpt-4o-mini';
    let response: globalThis.Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: 'Write a concise, welcoming description for a campus event. Do not invent dates, locations, or speakers.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.6,
        }),
        signal: AbortSignal.timeout(10000),
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new GatewayTimeoutException('AI description service timed out');
      }
      throw new ServiceUnavailableException('AI description service is unavailable');
    }

    if (!response.ok) throw new BadGatewayException('AI description service returned an error');
    let result: { choices?: Array<{ message?: { content?: string } }> };
    try {
      result = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    } catch {
      throw new BadGatewayException('AI description service returned an invalid response');
    }
    const description = result.choices?.[0]?.message?.content?.trim();
    if (!description) throw new BadGatewayException('AI description service returned an empty response');
    return { description };
  }
}
