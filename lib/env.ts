// Read a secret from the environment, tolerating values saved with surrounding quotes.
export function env(name: string): string | undefined {
  const v = process.env[name]?.trim();
  if (!v) return undefined;
  return v.replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
}
