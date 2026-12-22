import {
  BadGatewayException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

export const hash = (text: string) =>
  createHash('sha256').update(text).digest('hex');

function loadRubric() {
  try {
    const path = resolve(
      process.cwd(),
      process.cwd() === '/app' ? '.' : '../../docs/specs',
      '070-application-match-rubric.md',
    );
    const text = readFileSync(path, 'utf8');
    const version = text.match(
      /^# .*application match rubric (v\d+\.\d+)\s*$/m,
    )?.[1];
    if (
      version &&
      text.includes('## Weighted score') &&
      text.includes('## Output') &&
      text.includes('scoreNotesMd')
    )
      return { text, version, hash: hash(text) };
  } catch {
    /* CRUD stays available without the bundled rubric. */
  }
}
export const rubric = loadRubric();

export type Inputs = {
  resume: string;
  jobDescriptionMd: string;
  otherNotesMd: string;
  jobProfileMd: string;
};
export abstract class MatchProvider {
  abstract readonly model: string | undefined;
  abstract generate(system: string, inputs: Inputs): Promise<unknown>;
}

const list = { type: 'array', maxItems: 10, items: { type: 'string' } };
const properties = {
  score: { type: 'integer', minimum: 0, maximum: 100 },
  scoreNotesMd: { type: 'string', description: '1 to 2000 characters' },
  matched: list,
  missing: list,
  tip: { type: 'string', description: '1 to 500 characters' },
};
const required = Object.keys(properties);

export function validateResult(raw: unknown) {
  const text = (v: unknown, max: number): v is string =>
    typeof v === 'string' &&
    !!v.trim() &&
    v.length <= max &&
    !v.includes('\0') &&
    Buffer.from(v).toString() === v;
  const items = (v: unknown): v is string[] =>
    Array.isArray(v) && v.length <= 10 && v.every((i) => text(i, 300));
  if (
    raw &&
    typeof raw === 'object' &&
    Object.keys(raw).length === required.length
  ) {
    const { score, scoreNotesMd, matched, missing, tip } = raw as Record<
      string,
      unknown
    >;
    if (
      typeof score === 'number' &&
      Number.isInteger(score) &&
      score >= 0 &&
      score <= 100 &&
      text(scoreNotesMd, 2000) &&
      items(matched) &&
      items(missing) &&
      text(tip, 500)
    )
      return { score, scoreNotesMd, matched, missing, tip };
  }
  throw new BadGatewayException(
    'Invalid match result. Review the inputs and try again.',
  );
}

@Injectable()
export class GeminiProvider extends MatchProvider {
  private readonly key = process.env.LLM_API_KEY?.trim();
  readonly model =
    process.env.LLM_PROVIDER === 'gemini' &&
    this.key &&
    /^gemini-[a-z0-9.-]{1,80}$/.test(process.env.LLM_MODEL ?? '')
      ? process.env.LLM_MODEL
      : undefined;

  async generate(system: string, inputs: Inputs): Promise<unknown> {
    const signal = AbortSignal.timeout(30000);
    try {
      const res = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' +
          this.model +
          ':generateContent',
        {
          method: 'POST',
          redirect: 'error',
          signal,
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this.key!,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [
              { role: 'user', parts: [{ text: JSON.stringify(inputs) }] },
            ],
            generationConfig: {
              maxOutputTokens: 4096,
              responseMimeType: 'application/json',
              responseJsonSchema: {
                type: 'object',
                properties,
                required,
                additionalProperties: false,
              },
            },
          }),
        },
      );
      if (res.status === 429)
        throw new HttpException('Gemini quota reached. Try later.', 429);
      if (!res.ok || !res.body) throw new Error();
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 65536) {
          await reader.cancel();
          throw new Error();
        }
        chunks.push(value);
      }
      const response = JSON.parse(Buffer.concat(chunks).toString()) as {
        promptFeedback?: { blockReason?: string };
        candidates?: {
          finishReason: string;
          content?: { parts?: { text?: string; thought?: boolean }[] };
        }[];
      };
      const candidate = response.candidates?.[0];
      const parts = candidate?.content?.parts;
      if (
        response.promptFeedback?.blockReason ||
        candidate?.finishReason !== 'STOP' ||
        parts?.length !== 1 ||
        parts[0].thought ||
        !parts[0].text
      )
        throw new Error();
      return JSON.parse(parts[0].text) as unknown;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException(
        signal.aborted
          ? 'Gemini timed out. Try later.'
          : 'No usable Gemini response. Check configuration or try later.',
      );
    }
  }
}
