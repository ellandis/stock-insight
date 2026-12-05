import { ApiError } from '../lib/errors.js';

export const MAX_STEPS = 6; // model calls per question: stops runaway loops
const MAX_TOOL_CALLS = 10;

export function systemPrompt(today = new Date()) {
  const date = today.toISOString().slice(0, 10);
  return `You are Stock Insight's research assistant. Today is ${date}.

How to work:
- Use the tools for every price, statistic, date or headline. Never state a number from memory.
- If the user names a company without a ticker, call search_ticker first.
- Call several tools at once when they are independent (for example summary and news).
- If a tool returns an error, say what was unavailable and continue with what you have.

How to answer:
- Be concise: a short direct answer, then the key numbers. Use plain language.
- Say which period a number covers (for example "over the past month").
- Option premiums from estimate_option_strategy are estimates, not quotes. Always say so.
- Options figures are per contract (100 shares).

Boundaries:
- You explain and compare. You do not tell the user what to buy, sell or trade, and you do not
  predict prices. If asked for picks, explain that you can't recommend trades, then offer the
  facts and strategy numbers that would help them decide for themselves.
- Keep a brief reminder that this is not financial advice when the user is weighing a trade.`;
}

/**
 * Runs the agent loop: ask the model, run any tools it requests,
 * send the results back, and repeat until it answers in text.
 *
 * llm: adapter with toContents(messages), generate({system, contents, declarations}),
 *      and toolResults(results). See gemini.js.
 */
export async function runAgent({ llm, declarations, handlers, messages, now = new Date() }) {
  const contents = llm.toContents(messages);
  const system = systemPrompt(now);
  const steps = [];

  for (let step = 0; step < MAX_STEPS; step++) {
    const { modelContent, calls, text } = await llm.generate({ system, contents, declarations });

    if (!calls?.length) {
      if (!text?.trim()) throw new ApiError(502, 'The model returned an empty answer');
      return { answer: text.trim(), steps };
    }

    if (steps.length + calls.length > MAX_TOOL_CALLS) break;

    // Keep the model's own turn (including its tool requests) in the history.
    contents.push(modelContent);

    // Run all requested tools in parallel. A failing tool returns an error
    // message to the model instead of crashing the whole request.
    const results = await Promise.all(
      calls.map(async (call) => {
        const handler = handlers[call.name];
        try {
          if (!handler) throw new Error(`Unknown tool ${call.name}`);
          return { ...call, result: await handler(call.args ?? {}) };
        } catch (err) {
          return { ...call, result: { error: err.message }, failed: true };
        }
      }),
    );

    // Log steps in the order the model asked for them, not the order they finished.
    for (const r of results) {
      steps.push(
        r.failed
          ? { tool: r.name, args: r.args, ok: false, error: r.result.error }
          : { tool: r.name, args: r.args, ok: true },
      );
    }

    contents.push(llm.toolResults(results.map(({ failed, ...r }) => r)));
  }

  return {
    answer: 'That question needed more lookups than I’m allowed per message. Try asking about one stock or one strategy at a time.',
    steps,
  };
}
