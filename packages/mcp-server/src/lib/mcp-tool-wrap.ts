export function toolErrorPayload(message: string): {
  content: { type: "text"; text: string }[];
  isError: true;
} {
  return {
    content: [{ type: "text", text: JSON.stringify({ ok: false, error: message }) }],
    isError: true,
  };
}

export function wrapToolJson<A, T extends Record<string, unknown>>(
  run: (args: A) => Promise<T> | T,
): (
  args: A,
) => Promise<
  { content: { type: "text"; text: string }[] } | ReturnType<typeof toolErrorPayload>
> {
  return async (args) => {
    try {
      const result = await run(args);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : typeof err === "string" ? err : "Tool failed";
      return toolErrorPayload(message);
    }
  };
}