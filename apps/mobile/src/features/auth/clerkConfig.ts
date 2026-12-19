export function isClerkKeyConfigured(key: string): boolean {
  const trimmed = key.trim();
  return (
    trimmed.length > 0 &&
    trimmed.startsWith("pk_") &&
    !trimmed.includes("replace_me")
  );
}
