import { test, expect } from "@playwright/test";

// 하네스 동작 확인용 (REQ 없음) — e2e 서버가 떠서 응답하는지
test("@S-00 e2e 서버 health", async ({ request }) => {
  const r = await request.get("/api/health");
  expect(r.status()).toBe(200);
});
