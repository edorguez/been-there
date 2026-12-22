import * as SecureStore from "expo-secure-store";
import { loadPreferences, writeItem } from "../preferences";
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
}));
it("ignores unknown device preferences and retains both valid choices offline", async () => {
  const read = jest.mocked(SecureStore.getItemAsync);
  read.mockResolvedValueOnce("invalid").mockResolvedValueOnce("invalid");
  expect(await loadPreferences()).toEqual({
    mode: undefined,
    language: undefined,
  });
  read.mockResolvedValueOnce("dark").mockResolvedValueOnce("es-419");
  expect(await loadPreferences()).toEqual({ mode: "dark", language: "es-419" });
  jest
    .mocked(SecureStore.setItemAsync)
    .mockRejectedValue(new Error("unavailable"));
  await writeItem("beenthere.mode", "light");
  await writeItem("beenthere.language", "en-US");
  expect(await loadPreferences()).toEqual({ mode: "light", language: "en-US" });
});
