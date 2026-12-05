import { GoogleGenAI } from '@google/genai';
import { ApiError } from '../lib/errors.js';

// Adapter between the provider-neutral agent loop and the Gemini API.
// To switch providers later, write another file with the same three methods.
export function createGeminiLlm({ apiKey, model }) {
  const ai = new GoogleGenAI({ apiKey });

  return {
    // Chat history from the browser -> Gemini's format.
    toContents(messages) {
      return messages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));
    },

    async generate({ system, contents, declarations }) {
      let res;
      try {
        res = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction: system,
            tools: [{ functionDeclarations: declarations }],
            // We run the tool loop ourselves, so turn off the SDK's automatic one.
            automaticFunctionCalling: { disable: true },
          },
        });
      } catch (err) {
        const status = err?.status ?? err?.code;
        if (status === 429) throw new ApiError(429, 'Gemini rate limit reached, try again in a minute');
        if (status === 400 || status === 401 || status === 403) {
          throw new ApiError(502, `Gemini rejected the request: ${err.message}`);
        }
        if (status === 404) throw new ApiError(502, `Gemini model "${model}" not found. Check GEMINI_MODEL in .env`);
        throw new ApiError(502, 'Gemini is unreachable');
      }

      const calls = (res.functionCalls ?? []).map((fc) => ({ id: fc.id, name: fc.name, args: fc.args }))
      return {
        // The model's full turn. Sending it back unchanged keeps any hidden
        // "thought signatures" Gemini needs to continue its reasoning.
        modelContent: res.candidates?.[0]?.content ?? { role: 'model', parts: [] },
        calls,
        // Only read .text when there are no tool calls (the SDK warns otherwise).
        text: calls.length ? '' : (res.text ?? ''),
      };
    },

    // Tool results -> one message the model reads on its next turn.
    toolResults(results) {
      return {
        role: 'user',
        parts: results.map((r) => ({
          functionResponse: { id: r.id, name: r.name, response: { result: r.result } },
        })),
      };
    },
  };
}
