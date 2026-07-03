import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
let port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";

const hasOpenAIKey = Boolean(process.env.OPENAI_API_KEY);
const hasGroqKey = Boolean(process.env.GROQ_API_KEY);
const aiProvider = process.env.AI_PROVIDER || (hasGroqKey ? "groq" : hasOpenAIKey ? "openai" : "ollama");

const defaultModels = {
  openai: "gpt-5.5",
  groq: "llama-3.3-70b-versatile",
  ollama: "qwen2.5:7b",
  "openai-compatible": "llama-3.3-70b-versatile"
};

const defaultBaseUrls = {
  openai: "https://api.openai.com/v1",
  groq: "https://api.groq.com/openai/v1",
  ollama: "http://127.0.0.1:11434/v1"
};

const aiModel = process.env.AI_MODEL || process.env.OPENAI_MODEL || defaultModels[aiProvider] || defaultModels.ollama;
const aiBaseUrl = (process.env.AI_BASE_URL || defaultBaseUrls[aiProvider] || defaultBaseUrls.ollama).replace(/\/$/, "");
const dataPatchUrl = process.env.DATA_PATCH_URL || "";
const allowLocalFallback = process.env.AI_LOCAL_FALLBACK !== "false";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

function resolveAiApiKey(provider) {
  if (provider === "groq") return process.env.GROQ_API_KEY || process.env.AI_API_KEY || "";
  if (provider === "openai") return process.env.OPENAI_API_KEY || process.env.AI_API_KEY || "";
  if (provider === "openai-compatible") return process.env.AI_API_KEY || process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY || "";
  return process.env.AI_API_KEY || "";
}

const aiApiKey = resolveAiApiKey(aiProvider);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg"
};

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...corsHeaders
  });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function extractResponseText(result) {
  if (typeof result.output_text === "string") return result.output_text;
  const parts = [];
  for (const item of result.output || []) {
    for (const content of item.content || []) {
      if (content.type === "output_text" && content.text) parts.push(content.text);
      if (content.type === "text" && content.text) parts.push(content.text);
    }
  }
  return parts.join("\n").trim();
}

function extractChatText(result) {
  return result.choices?.[0]?.message?.content?.trim() || "";
}

function uniqueValues(values) {
  return [...new Set(values.filter(Boolean))];
}

function modelCandidates() {
  if (aiProvider !== "groq") return [aiModel];
  return uniqueValues([
    aiModel,
    "llama-3.3-70b-versatile",
    "llama-3.1-8b-instant",
    "gemma2-9b-it"
  ]);
}

async function readResponsePayload(response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { message: text.trim() };
  }
}

function tradeMessages(body) {
  return [
    {
      role: "system",
      content: "你是一个严谨的 NBA 交易分析师。请用中文评估交易可行性、薪资和税务影响、球队动机、风险以及需要补充的资产。不要编造未提供的数据。"
    },
    {
      role: "user",
      content: `请评价以下交易模拟 JSON，并给出简洁但专业的结论：\n${JSON.stringify(body.payload || body, null, 2)}`
    }
  ];
}

function localTradeEvaluation(body, upstreamReason = "") {
  const payload = body.payload || body;
  const teams = Array.isArray(payload.teams) ? payload.teams : [];
  const failedTeams = teams.filter((team) => String(team.ruleStatus || "").includes("失败") || String(team.ruleStatus || "").includes("不"));
  const costLines = teams.map((team) => {
    const before = Number(team.totalCostBefore || 0);
    const after = Number(team.totalCostAfter || 0);
    const delta = after - before;
    const direction = delta > 0 ? "增加" : delta < 0 ? "减少" : "基本不变";
    return `${team.code || team.name} 总开销${direction} ${Math.abs(delta).toFixed(1)}M`;
  });
  const assetLines = teams.map((team) => {
    const outgoingPlayers = Array.isArray(team.outgoingPlayers) ? team.outgoingPlayers.length : 0;
    const incomingPlayers = Array.isArray(team.incomingPlayers) ? team.incomingPlayers.length : 0;
    const outgoingPicks = Array.isArray(team.outgoingPicks) ? team.outgoingPicks.length : 0;
    const incomingPicks = Array.isArray(team.incomingPicks) ? team.incomingPicks.length : 0;
    return `${team.code || team.name}：送出 ${outgoingPlayers} 名球员/${outgoingPicks} 个签，得到 ${incomingPlayers} 名球员/${incomingPicks} 个签`;
  });
  const ruleNotes = teams.flatMap((team) => Array.isArray(team.ruleNotes) ? team.ruleNotes.map((note) => `${team.code || team.name}：${note}`) : []);
  const verdict = failedTeams.length
    ? `本地规则兜底评价：这笔交易目前不建议提交，${failedTeams.map((team) => team.code || team.name).join("、")} 的规则校验存在问题。`
    : "本地规则兜底评价：这笔交易的客观规则预检没有发现硬性失败点，可以继续从价值平衡、球队动机和税务压力角度评估。";
  const reason = upstreamReason ? `\n\n云端模型未完成：${upstreamReason}` : "";

  return [
    verdict,
    "",
    "规则关注：",
    ...(ruleNotes.length ? ruleNotes.slice(0, 6) : ["暂无明确规则警告。"]),
    "",
    "资产流向：",
    ...(assetLines.length ? assetLines : ["当前交易包未提供球队资产明细。"]),
    "",
    "财务影响：",
    ...(costLines.length ? costLines : ["当前交易包未提供薪资/税务快照。"]),
    "",
    "建议：若要接近真实谈判，请优先让净得明星或明显降税的一方补充选秀权、年轻球员或现金/特例价值；若有球队触发土豪线限制，应先调整薪资配平。"
  ].join("\n") + reason;
}

async function requestModel(messages, model) {
  const headers = { "Content-Type": "application/json" };
  if (aiApiKey) headers.Authorization = `Bearer ${aiApiKey}`;

  const response = aiProvider === "openai"
    ? await fetch(`${aiBaseUrl}/responses`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        input: messages
      })
    })
    : await fetch(`${aiBaseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.3
      })
    });

  return {
    response,
    result: await readResponsePayload(response),
    model
  };
}

function requiresApiKey() {
  return aiProvider !== "ollama";
}

function missingKeyName() {
  if (aiProvider === "groq") return "GROQ_API_KEY";
  if (aiProvider === "openai") return "OPENAI_API_KEY";
  return "AI_API_KEY";
}

async function evaluateTrade(req, res) {
  if (requiresApiKey() && !aiApiKey) {
    const missing = missingKeyName();
    sendJson(res, 503, {
      summary: `未配置 ${missing}。Groq 请设置 GROQ_API_KEY，其他兼容平台请设置 AI_API_KEY。`,
      missing
    });
    return;
  }

  const body = await readJsonBody(req);
  const messages = tradeMessages(body);
  const attempts = [];
  for (const candidate of modelCandidates()) {
    let attempt;
    try {
      attempt = await requestModel(messages, candidate);
    } catch (error) {
      if (allowLocalFallback) {
        sendJson(res, 200, {
          summary: localTradeEvaluation(body, `${aiProvider} 网络请求失败：${error.message || String(error)}`),
          model: "local-rule-fallback",
          provider: "local",
          upstream: {
            provider: aiProvider,
            status: "network-error",
            message: error.message || String(error),
            attemptedModels: [...attempts.map((item) => item.model), candidate]
          }
        });
        return;
      }
      throw error;
    }
    attempts.push(attempt);
    if (attempt.response.ok) {
      sendJson(res, 200, {
        summary: (aiProvider === "openai" ? extractResponseText(attempt.result) : extractChatText(attempt.result)) || "模型已返回结果，但没有检测到文本输出。",
        model: attempt.model,
        provider: aiProvider,
        raw: attempt.result
      });
      return;
    }
    if (aiProvider !== "groq" || ![400, 403, 404].includes(attempt.response.status)) break;
  }

  const lastAttempt = attempts.at(-1);
  const response = lastAttempt.response;
  const result = lastAttempt.result;
  const upstreamMessage = result.error?.message || result.message || `${aiProvider} 模型请求失败。`;
  if (allowLocalFallback && [401, 403, 404].includes(response.status)) {
    sendJson(res, 200, {
      summary: localTradeEvaluation(body, `${aiProvider} 返回 HTTP ${response.status}：${upstreamMessage}`),
      model: "local-rule-fallback",
      provider: "local",
      upstream: {
        provider: aiProvider,
        status: response.status,
        message: upstreamMessage,
        attemptedModels: attempts.map((attempt) => attempt.model)
      }
    });
    return;
  }

  if (!response.ok) {
    sendJson(res, response.status, {
      summary: upstreamMessage,
      error: result.error || result,
      attemptedModels: attempts.map((attempt) => attempt.model)
    });
    return;
  }
}

async function latestData(_req, res) {
  if (!dataPatchUrl) {
    sendJson(res, 200, {
      metadata: {
        updatedAt: new Date().toISOString().slice(0, 10),
        mode: "local-snapshot",
        note: "未配置 DATA_PATCH_URL，当前仍使用本地快照数据。配置后端数据源后，此接口会转发最新 JSON patch。"
      }
    });
    return;
  }

  const response = await fetch(dataPatchUrl, { headers: { "Accept": "application/json" } });
  const text = await response.text();
  if (!response.ok) {
    sendJson(res, response.status, {
      metadata: {
        updatedAt: new Date().toISOString().slice(0, 10),
        mode: "data-source-error",
        note: `外部数据源请求失败：HTTP ${response.status}`
      },
      error: text.slice(0, 1000)
    });
    return;
  }
  res.writeHead(200, {
    "Content-Type": response.headers.get("content-type") || "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...corsHeaders
  });
  res.end(text);
}

async function serveStatic(req, res, pathname) {
  const cleanPath = pathname === "/" ? "/index.html" : pathname;
  const filePath = normalize(join(root, decodeURIComponent(cleanPath)));
  const absoluteRoot = resolve(root);
  const absoluteFile = resolve(filePath);
  if (!absoluteFile.startsWith(absoluteRoot)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const bytes = await readFile(absoluteFile);
    res.writeHead(200, {
      "Content-Type": mimeTypes[extname(absoluteFile)] || "application/octet-stream",
      ...corsHeaders
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    res.end(bytes);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${host}:${port}`);
    if (req.method === "OPTIONS") {
      res.writeHead(204, corsHeaders);
      res.end();
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/evaluate-trade") {
      await evaluateTrade(req, res);
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/latest-data") {
      await latestData(req, res);
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/health") {
      sendJson(res, 200, {
        ok: true,
        provider: aiProvider,
        model: aiModel,
        baseUrl: aiBaseUrl,
        hasAIKey: Boolean(aiApiKey),
        hasDataPatchUrl: Boolean(dataPatchUrl),
        localFallback: allowLocalFallback,
        hint: aiProvider === "groq" && aiApiKey
          ? "Groq 配置已识别。页面中的核定失败通常表示交易规则未通过，不代表 API 失败。"
          : "如果要使用 Groq，请设置 GROQ_API_KEY 后重新启动 node server.mjs。"
      });
      return;
    }
    if (url.pathname.startsWith("/api/")) {
      sendJson(res, 404, {
        error: "API route not found",
        summary: "后端已启动，但没有匹配到这个 API 路由。请确认请求路径和方法是否正确。"
      });
      return;
    }
    if (req.method === "GET" || req.method === "HEAD") {
      await serveStatic(req, res, url.pathname);
      return;
    }
    sendJson(res, 405, { error: "Method not allowed" });
  } catch (error) {
    sendJson(res, 500, { error: error.message || String(error) });
  }
});

function listenOnPort(nextPort, attemptsLeft = 10) {
  port = nextPort;
  server.once("error", (error) => {
    if (error.code === "EADDRINUSE" && attemptsLeft > 0) {
      console.log(`Port ${nextPort} is busy. Trying ${nextPort + 1}...`);
      listenOnPort(nextPort + 1, attemptsLeft - 1);
      return;
    }
    console.error(error);
    process.exitCode = 1;
  });

  server.listen(nextPort, host, () => {
    console.log(`NBA Trade Lab running at http://${host}:${nextPort}/`);
    console.log(`AI provider: ${aiProvider} | model: ${aiModel} | base: ${aiBaseUrl}`);
  });
}

listenOnPort(port);
