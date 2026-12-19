import { isClerkKeyConfigured } from "../clerkConfig";

describe("Clerk publishable key guard", () => {
  it("rejects empty, placeholder, and non-publishable keys", () => {
    expect(isClerkKeyConfigured("")).toBe(false);
    expect(isClerkKeyConfigured("   ")).toBe(false);
    expect(isClerkKeyConfigured("pk_test_replace_me")).toBe(false);
    expect(isClerkKeyConfigured("sk_test_123")).toBe(false);
  });

  it("accepts valid publishable keys", () => {
    expect(isClerkKeyConfigured("pk_test_livekey123")).toBe(true);
    expect(isClerkKeyConfigured("  pk_live_abc123  ")).toBe(true);
  });
});
