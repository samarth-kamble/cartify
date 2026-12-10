import { z } from 'zod';

/**
 * Validates raw environment variables against a Zod schema at service startup.
 * Throws a descriptive error listing every invalid or missing key.
 */
export function validateEnv<T extends z.ZodTypeAny>(
  schema: T,
  env: Record<string, unknown> = process.env,
): z.infer<T> {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Environment validation failed: ${details}`);
  }
  return parsed.data;
}
