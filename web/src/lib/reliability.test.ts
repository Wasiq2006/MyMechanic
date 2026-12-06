import { describe, expect, it } from "vitest";
import { computeTargetSize } from "@/lib/image-resize";
import { mapDamagesToPhotos, validateSelection } from "@/lib/inspection-flow";
import { isNetworkError, isRetryableStatus, withRetry } from "@/lib/retry";
import type { DamageItem } from "@/lib/types";

describe("inspection reliability helpers", () => {
  it("bounds resized dimensions and preserves aspect ratio", () => {
    const result = computeTargetSize(4000, 2000);
    expect(result).toEqual({ width: 1600, height: 800 });
    expect(computeTargetSize(600, 400)).toEqual({ width: 600, height: 400 });
  });

  it("validates all selected files before flow starts", () => {
    expect(validateSelection([])).toContain("at least one");
    expect(validateSelection(Array.from({ length: 11 }, () => new File(["a"], "a.jpg")))).toContain("10");
    expect(validateSelection([new File([new Uint8Array(15 * 1024 * 1024 + 1)], "large.jpg")])).toContain("15 MB");
    expect(validateSelection([new File(["ok"], "ok.jpg")])).toBeNull();
  });

  it("retries network errors at most three times", async () => {
    let calls = 0;
    const value = await withRetry(async () => {
      calls += 1;
      if (calls < 3) throw new TypeError("Failed to fetch");
      return "done";
    }, { sleep: async () => undefined });
    expect(value).toBe("done");
    expect(calls).toBe(3);
  });

  it("classifies retryable failures and leaves ordinary 4xx alone", () => {
    expect(isNetworkError(new TypeError("NetworkError"))).toBe(true);
    expect([429, 502, 503, 504].every(isRetryableStatus)).toBe(true);
    expect(isRetryableStatus(400)).toBe(false);
  });

  it("maps damages to matching photos while tolerating legacy missing sources", () => {
    const item: DamageItem = {
      type: "dent", location: "left", severity: "minor", cost_min: 1,
      cost_max: 2, bbox: null, confidence: 0.8, source_url: "image-a",
    };
    const result = mapDamagesToPhotos([item, { ...item, source_url: null }], [
      { id: "photo-a", publicUrl: "image-a" },
    ]);
    expect(result.map((damage) => damage.photo_id)).toEqual(["photo-a", null]);
  });
});
