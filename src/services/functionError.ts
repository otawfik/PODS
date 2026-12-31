/** The server's own explanation, when a failed function call carries one. */
export async function functionErrorMessage(error: {
  message: string;
  context?: unknown;
}): Promise<string> {
  const context = error.context;
  if (context && typeof (context as Response).json === 'function') {
    try {
      const body: unknown = await (context as Response).json();
      const message = (body as { error?: unknown } | null)?.error;
      if (typeof message === 'string' && message) return message;
    } catch {
      // Not JSON: fall through to the generic message.
    }
  }
  return error.message;
}
