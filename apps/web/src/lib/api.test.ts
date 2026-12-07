import { describe, expect, it } from "vitest";
import { createCookalongClient } from "@cookalong/client";
import { setMockScenario } from "@/mocks/handlers";

describe("Cookalong OpenAPI Client + MSW Mock Mode", () => {
  const client = createCookalongClient({ baseUrl: "http://127.0.0.1:3001/api" });

  it("fetches typed recipe list in mock mode", async () => {
    const res = await client.GET("/v1/recipes", {
      params: { query: { limit: 12 } },
    });
    expect(res.error).toBeUndefined();
    expect(res.data?.data.length).toBeGreaterThanOrEqual(8);
    expect(res.data?.data[0]?.slug).toBe("lahori-chicken-karahi");
  });

  it("returns structured 404 problem+json for private or missing recipes", async () => {
    const res = await client.GET("/v1/recipes/{idOrSlug}", {
      params: { path: { idOrSlug: "private-draft-haleem" } },
    });
    expect(res.data).toBeUndefined();
    expect(res.response.status).toBe(404);
    expect((res.error as unknown as { code?: string })?.code).toBe("RECIPE_NOT_FOUND");
  });

  it("propagates 429 Retry-After header cleanly under error scenario", async () => {
    setMockScenario("errors");
    try {
      const res = await client.GET("/v1/recipes/{idOrSlug}", {
        params: { path: { idOrSlug: "lahori-chicken-karahi" } },
      });
      expect(res.response.status).toBe(429);
      expect(res.response.headers.get("retry-after")).toBe("5");
    } finally {
      setMockScenario("normal");
    }
  });
});
