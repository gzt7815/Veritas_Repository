# NBA 交易预测与模拟网站

这是一个本地运行的 NBA 交易模拟器原型，用于快速验证交易构建、薪资匹配、税款影响、选秀权资产和 AI 交易评价。

## 推荐启动方式：Groq 云端免费/低门槛模型

Groq 提供 OpenAI-compatible 接口，本项目已经内置支持。你不需要本地部署大模型，也不需要下载 Ollama 模型。

1. 到 Groq Console 创建 API Key。
2. 在项目目录打开 PowerShell。
3. 执行：

```powershell
$env:GROQ_API_KEY="你的 Groq API Key"
node server.mjs
```

然后打开：

```text
http://127.0.0.1:4173/
```

如果 4173 已经被旧服务占用，后端会自动切到 4174、4175 等端口。请以 PowerShell 窗口里显示的 `NBA Trade Lab running at ...` 地址为准。

也可以直接双击项目里的 `start-groq.cmd`，粘贴 Groq API Key 后按回车。

默认会使用：

```text
provider: groq
base url: https://api.groq.com/openai/v1
model: llama-3.1-8b-instant
```

如果你想换 Groq 的其他模型：

```powershell
$env:GROQ_API_KEY="你的 Groq API Key"
$env:AI_MODEL="Groq 支持的模型名"
node server.mjs
```

## 可选启动方式

本地 Ollama：

```powershell
ollama pull qwen2.5:7b
node server.mjs
```

OpenAI：

```powershell
$env:OPENAI_API_KEY="你的 OpenAI API Key"
$env:AI_PROVIDER="openai"
node server.mjs
```

其他 OpenAI-compatible 平台：

```powershell
$env:AI_PROVIDER="openai-compatible"
$env:AI_BASE_URL="https://xxx/v1"
$env:AI_API_KEY="平台给你的 key"
$env:AI_MODEL="平台支持的模型名"
node server.mjs
```

## 环境变量

- `GROQ_API_KEY`：Groq API Key。只设置这个变量时，后端会自动切换到 Groq。
- `AI_PROVIDER`：可选，支持 `groq`、`openai`、`openai-compatible`、`ollama`。
- `AI_MODEL`：模型名。Groq 默认 `llama-3.1-8b-instant`。
- `AI_BASE_URL`：OpenAI-compatible 接口地址。Groq 默认 `https://api.groq.com/openai/v1`。
- `AI_API_KEY`：其他兼容平台的 API Key。
- `OPENAI_API_KEY`：OpenAI 官方接口 Key。
- `DATA_PATCH_URL`：外部实时数据 JSON 地址，用于刷新名单、薪资覆盖和选秀权台账。
- `PORT`：本地端口，默认 `4173`。

## 当前能力

- 选择 30 支 NBA 球队中的任意多队进行交易模拟。
- 球队选择页显示队标，球员列表显示头像和默认照片。
- 支持多方交易中设置球员和选秀权的流向。
- 悬浮核定日志显示规则错误、警告、财务快照和交易评价入口。
- 鼠标悬停球员显示高阶数据卡片，点击球员打开介绍弹窗。
- 实时计算送出、接收、交易前后薪资、税款和总开销变化。
- 通过本地后端代理调用 Groq、OpenAI、Ollama 或其他 OpenAI-compatible 模型生成交易评价。
- 通过 `DATA_PATCH_URL` 预留最新数据更新入口。

## 数据说明

- 当前名单、薪资和选秀权仍以本地快照加覆盖数据为主。
- 页面会标记估算薪资、待核验选秀权和数据来源，避免把不确定信息伪装成正式数据库。
- 如果要达到专业级数据准确性，建议后续接入稳定数据源，将 Spotrac、RealGM、Pro Sports Transactions、球队公告或联盟公告清洗成统一 JSON，再通过 `DATA_PATCH_URL` 提供给前端。

## 快速检查

启动服务后访问：

```text
http://127.0.0.1:4173/api/health
```

如果 Groq 配置正确，你应该看到类似：

```json
{
  "ok": true,
  "provider": "groq",
  "model": "llama-3.1-8b-instant",
  "baseUrl": "https://api.groq.com/openai/v1",
  "hasAIKey": true
}
```
