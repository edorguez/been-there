import { AVATARS, getAvatar } from "../avatars/catalog";
it("offers 18 unique built-in pixel avatars and rejects arbitrary image URLs", () => {
  expect(AVATARS).toHaveLength(18);
  for (const avatar of AVATARS) {
    expect(avatar.id).toMatch(/^pixel-\d{2}$/);
    expect(getAvatar(avatar.id)).toBe(avatar);
  }
  expect(getAvatar("https://example.org/upload.jpg")).toBeUndefined();
});
