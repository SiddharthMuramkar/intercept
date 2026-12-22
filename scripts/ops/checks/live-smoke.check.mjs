import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import http from "node:http";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../..");
const SMOKE_SCRIPT = path.join(ROOT, "scripts/ops/live-contract-smoke.ts");

function listenServer(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({
        server,
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

test("CLI refuses to run live smoke without INTERCEPT_RUN_LIVE_SMOKE=1 safety guard", () => {
  const res = spawnSync("node", [SMOKE_SCRIPT], {
    cwd: ROOT,
    env: { ...process.env, INTERCEPT_RUN_LIVE_SMOKE: "" },
    encoding: "utf8",
  });
  assert.notEqual(res.status, 0, "must exit non-zero when INTERCEPT_RUN_LIVE_SMOKE is unset");
  assert.match(res.stderr + res.stdout, /INTERCEPT_RUN_LIVE_SMOKE=1/);
});

test("LithosAI live smoke verifies model ID, forbidden-field hygiene, empty-choices usage frame, verbatim reasoning_content replay, 5-number echo, and micro-USD cost math", async () => {
  const mod = await import(SMOKE_SCRIPT);

  const capturedRequests = [];
  const fakeLithos = await listenServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/v1/models/moonshotai/Kimi-K3.1-Pro-ultra") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ id: "moonshotai/Kimi-K3.1-Pro-ultra", object: "model" }));
      return;
    }

    if (req.method === "POST" && req.url === "/v1/chat/completions") {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      capturedRequests.push(body);

      res.writeHead(200, {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache",
      });

      const isTurn2 = body.messages.some((m) => m.role === "assistant");
      if (!isTurn2) {
        const frames = [
          { choices: [{ index: 0, delta: { role: "assistant" }, finish_reason: null }] },
          {
            choices: [
              {
                index: 0,
                delta: { reasoning_content: "Let me pick 5 distinct integers: 12, 25, " },
                finish_reason: null,
              },
            ],
          },
          {
            choices: [
              {
                index: 0,
                delta: { reasoning_content: "37, 44, 82. Sum = 12+25+37+44+82 = 200." },
                finish_reason: null,
              },
            ],
          },
          { choices: [{ index: 0, delta: { content: "SUM=200" }, finish_reason: null }] },
          { choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
          // Critical ADR-0007 contract: empty-choices final usage frame
          {
            choices: [],
            usage: {
              prompt_tokens: 100,
              completion_tokens: 60,
              total_tokens: 160,
              prompt_tokens_details: { cached_tokens: 0 },
              completion_tokens_details: { reasoning_tokens: 50 },
            },
          },
        ];
        for (const f of frames) {
          res.write(`data: ${JSON.stringify(f)}\n\n`);
        }
        res.end("data: [DONE]\n\n");
        return;
      }

      // Turn 2: assert verbatim reasoning_content replay arrived from Turn 1
      const assistantMsg = body.messages.find((m) => m.role === "assistant");
      assert.equal(
        assistantMsg.reasoning_content,
        "Let me pick 5 distinct integers: 12, 25, 37, 44, 82. Sum = 12+25+37+44+82 = 200.",
      );
      const frames = [
        { choices: [{ index: 0, delta: { role: "assistant" }, finish_reason: null }] },
        {
          choices: [
            {
              index: 0,
              delta: {
                reasoning_content: "Recalling the exact five numbers from my prior reasoning.",
              },
              finish_reason: null,
            },
          ],
        },
        {
          choices: [
            {
              index: 0,
              delta: { content: '{"numbers":[12,25,37,44,82]}' },
              finish_reason: null,
            },
          ],
        },
        { choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
        {
          choices: [],
          usage: {
            prompt_tokens: 200,
            completion_tokens: 40,
            total_tokens: 240,
            prompt_tokens_details: { cached_tokens: 100 },
            completion_tokens_details: { reasoning_tokens: 20 },
          },
        },
      ];
      for (const f of frames) {
        res.write(`data: ${JSON.stringify(f)}\n\n`);
      }
      res.end("data: [DONE]\n\n");
      return;
    }

    res.writeHead(404);
    res.end("not found");
  });

  try {
    const result = await mod.runLithosaiContractSmoke({
      baseUrl: `${fakeLithos.url}/v1`,
      apiKey: "test-lithos-key-not-logged",
      model: "moonshotai/Kimi-K3.1-Pro-ultra",
    });

    assert.equal(capturedRequests.length, 2, "must execute Turn 1 and Turn 2");

    // Verify strict ADR-0007 request payload hygiene (zero forbidden params)
    const forbidden = [
      "temperature",
      "top_p",
      "top_k",
      "presence_penalty",
      "frequency_penalty",
      "thinking",
      "stop",
      "n",
      "logprobs",
      "top_logprobs",
      "logit_bias",
      "promptCacheKey",
      "prompt_cache_options",
      "cache_control",
      "chat_template_kwargs",
      "client_metadata",
    ];
    for (const reqBody of capturedRequests) {
      assert.equal(reqBody.model, "moonshotai/Kimi-K3.1-Pro-ultra");
      assert.equal(reqBody.reasoning_effort, "max");
      assert.equal(reqBody.max_completion_tokens, 32_768);
      assert.equal(reqBody.stream, true);
      assert.deepEqual(reqBody.stream_options, { include_usage: true });
      for (const key of forbidden) {
        assert.equal(reqBody[key], undefined, `must NEVER send forbidden param '${key}'`);
      }
    }

    assert.equal(result.turn1.sawEmptyChoicesUsageFrame, true);
    assert.equal(result.turn2.sawEmptyChoicesUsageFrame, true);
    assert.deepEqual(result.echo.numbers, [12, 25, 37, 44, 82]);
    assert.equal(result.echo.sum, 200);
    assert.equal(result.turn2.usage.prompt_tokens_details.cached_tokens, 100);

    // Verify exact ADR-0010 cost math (no double-counting reasoning_tokens):
    // Turn 1: uncached 100*6 + cached 0*0.3 + completion 60*30 = 600 + 1800 = 2400 micro-USD
    // Turn 2: uncached 100*6 + cached 100*0.3 + completion 40*30 = 600 + 30 + 1200 = 1830 micro-USD
    assert.equal(result.turn1CostMicroUsd, 2400n);
    assert.equal(result.turn2CostMicroUsd, 1830n);
  } finally {
    await fakeLithos.close();
  }
});

test("LithosAI smoke fails if server omits empty-choices usage frame or fails 5-number reasoning echo", async () => {
  const mod = await import(SMOKE_SCRIPT);

  // Verify cost formula directly
  assert.equal(
    mod.computeLithosaiCostMicroUsd({
      prompt_tokens: 1000,
      completion_tokens: 500,
      prompt_tokens_details: { cached_tokens: 800 },
      completion_tokens_details: { reasoning_tokens: 450 },
    }),
    // uncached 200*6 = 1200 + cached 800*0.3 = 240 + completion 500*30 = 15000 => 16440
    16440n,
  );

  // Verify echo checker rejects hallucinated numbers absent from Turn 1 reasoning_content
  assert.throws(
    () =>
      mod.verifyFiveNumberEcho(
        { content: "SUM=200", reasoningContent: "I picked 10, 20, 30, 40, 100." },
        { content: '{"numbers":[12,25,37,44,82]}', reasoningContent: "guessing" },
      ),
    /absent from Turn 1 reasoning_content/,
  );

  // Verify all 3 documented LithosAI HTTP 400 error wire formats parse cleanly
  assert.match(
    mod.parseLithosaiErrorBody(
      JSON.stringify({
        error: { message: "bad param", type: "invalid_request_error", code: "unknown_parameter" },
      }),
    ),
    /\[envelope\].*unknown_parameter/,
  );
  assert.match(
    mod.parseLithosaiErrorBody(
      JSON.stringify({
        object: "error",
        message: "invalid schema",
        type: "BadRequestError",
        code: 400,
      }),
    ),
    /\[flat\].*invalid schema/,
  );
  assert.match(
    mod.parseLithosaiErrorBody("inference error: BadRequest - unsupported_n"),
    /\[text\].*unsupported_n/,
  );

  // Verify missing empty-choices usage frame fails loudly
  const fakeNoUsage = await listenServer((req, res) => {
    if (req.method === "GET" && req.url === "/v1/models/moonshotai/Kimi-K3.1-Pro-ultra") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ id: "moonshotai/Kimi-K3.1-Pro-ultra" }));
      return;
    }
    res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8" });
    res.write(
      `data: ${JSON.stringify({ choices: [{ index: 0, delta: { reasoning_content: "12 25 37 44 82", content: "SUM=200" }, finish_reason: "stop" }] })}\n\n`,
    );
    res.end("data: [DONE]\n\n");
  });
  try {
    await assert.rejects(
      () =>
        mod.runLithosaiContractSmoke({
          baseUrl: `${fakeNoUsage.url}/v1`,
          apiKey: "test-key",
        }),
      /empty-choices final `usage` frame/,
    );
  } finally {
    await fakeNoUsage.close();
  }
});

test("WorkOS Staging smoke rejects 302 HTML on /api/*, baked 0.0.0.0 redirect_uri, AuthKit 400 rejection, and insecure callback cookies", async () => {
  const mod = await import(SMOKE_SCRIPT);

  // Case 1: /api/me returns 302 HTML instead of 401 JSON
  const fakeWorkos = await listenServer((req, res) => {
    if (req.url === "/user_management/users?limit=1") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ data: [] }));
      return;
    }
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "invalid_redirect_uri" }));
  });

  let mode = "api-302";
  const fakeApp = await listenServer((req, res) => {
    if (req.url === "/api/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "ok" }));
      return;
    }
    if (req.url === "/api/me") {
      if (mode === "api-302") {
        res.writeHead(302, { location: "/login", "content-type": "text/html" });
        res.end("<html>redirect</html>");
        return;
      }
      res.writeHead(401, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "unauthorized" }));
      return;
    }
    if (req.url === "/") {
      const loc = new URL("/user_management/authorize", fakeWorkos.url);
      loc.searchParams.set("client_id", "client_staging_123");
      loc.searchParams.set(
        "redirect_uri",
        mode === "leaked-bind" ? "http://0.0.0.0:3000/callback" : `${fakeApp.url}/callback`,
      );
      loc.searchParams.set("response_type", "code");
      res.writeHead(307, { location: loc.toString() });
      res.end();
      return;
    }
    res.writeHead(404);
    res.end();
  });

  try {
    await assert.rejects(
      () =>
        mod.runWorkosStagingSmoke({
          workosApiBaseUrl: fakeWorkos.url,
          workosApiKey: "sk_test_staging_ok",
          workosClientId: "client_staging_123",
          workosRedirectUri: `${fakeApp.url}/callback`,
          appUrl: fakeApp.url,
        }),
      /expected 401 JSON/,
    );

    mode = "leaked-bind";
    await assert.rejects(
      () =>
        mod.runWorkosStagingSmoke({
          workosApiBaseUrl: fakeWorkos.url,
          workosApiKey: "sk_test_staging_ok",
          workosClientId: "client_staging_123",
          workosRedirectUri: `${fakeApp.url}/callback`,
          appUrl: fakeApp.url,
        }),
      /0\.0\.0\.0/,
    );

    mode = "authkit-400";
    await assert.rejects(
      () =>
        mod.runWorkosStagingSmoke({
          workosApiBaseUrl: fakeWorkos.url,
          workosApiKey: "sk_test_staging_ok",
          workosClientId: "client_staging_123",
          workosRedirectUri: `${fakeApp.url}/callback`,
          appUrl: fakeApp.url,
        }),
      /rejected authorize URL with HTTP 400/,
    );
  } finally {
    await fakeApp.close();
    await fakeWorkos.close();
  }
});

test("WorkOS Staging smoke verifies API auth, /api/health 200, /api/* 401 JSON, runtime redirect_uri (no 0.0.0.0), and rejects sk_live_ by default", async () => {
  const mod = await import(SMOKE_SCRIPT);

  // Guard against accidental live production WorkOS key
  await assert.rejects(
    () =>
      mod.runWorkosStagingSmoke({
        workosApiKey: "sk_live_should_be_blocked",
        workosClientId: "client_staging_123",
        workosRedirectUri: "http://127.0.0.1:3000/callback",
        appUrl: "http://127.0.0.1:3000",
      }),
    /sk_test_|Staging/,
  );

  let fakeAppUrl = "";
  const fakeWorkos = await listenServer((req, res) => {
    if (req.url === "/user_management/users?limit=1") {
      if (req.headers.authorization !== "Bearer sk_test_staging_ok") {
        res.writeHead(401);
        res.end("unauthorized");
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ data: [] }));
      return;
    }
    if (req.url?.startsWith("/user_management/authorize")) {
      const u = new URL(req.url, "http://127.0.0.1");
      if (
        u.searchParams.get("client_id") === "client_staging_123" &&
        u.searchParams.get("redirect_uri") === `${fakeAppUrl}/callback`
      ) {
        res.writeHead(200, { "content-type": "text/html" });
        res.end("<html>AuthKit Staging Sign-In</html>");
        return;
      }
      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "invalid_redirect_uri" }));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  const fakeApp = await listenServer((req, res) => {
    if (req.url === "/api/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "ok" }));
      return;
    }
    if (req.url === "/api/me") {
      res.writeHead(401, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "unauthorized" }));
      return;
    }
    if (req.url === "/") {
      const loc = new URL("/user_management/authorize", fakeWorkos.url);
      loc.searchParams.set("client_id", "client_staging_123");
      loc.searchParams.set("redirect_uri", `${fakeAppUrl}/callback`);
      loc.searchParams.set("response_type", "code");
      loc.searchParams.set("state", "test-state-abc");
      res.writeHead(307, { location: loc.toString() });
      res.end();
      return;
    }
    if (req.url?.startsWith("/callback?code=staging-code-ok")) {
      res.writeHead(307, {
        location: `${fakeAppUrl}/`,
        "set-cookie": "wos-session=sealed_value; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000",
      });
      res.end();
      return;
    }
    res.writeHead(404);
    res.end();
  });
  fakeAppUrl = fakeApp.url;

  try {
    const result = await mod.runWorkosStagingSmoke({
      workosApiBaseUrl: fakeWorkos.url,
      workosApiKey: "sk_test_staging_ok",
      workosClientId: "client_staging_123",
      workosRedirectUri: `${fakeApp.url}/callback`,
      appUrl: fakeApp.url,
      stagingAuthCode: "staging-code-ok",
    });

    assert.equal(result.workosApiStatus, 200);
    assert.equal(result.healthStatus, 200);
    assert.equal(result.unauthApiStatus, 401);
    assert.equal(result.authorizeRedirectStatus, 307);
    assert.equal(result.authorizeLandingStatus, 200);
    assert.equal(result.callbackCookieVerified, true);
  } finally {
    await fakeApp.close();
    await fakeWorkos.close();
  }
});
