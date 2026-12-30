# 學校 Cloudflare Worker Gemini Proxy

此目錄提供選用的 Cloudflare Worker，用於在課堂中以「Origin 白名單 + 課堂通行碼 + SSE 串流」方式代理 Gemini API，讓師生可在網頁內一鍵生成數學互動遊戲，而不必暴露 `GEMINI_API_KEY`。

## 本機測試

1. 複製 `.dev.vars.example` 為 `.dev.vars`，填入真實的 `GEMINI_API_KEY` 與 `CLASS_PASSCODE`（`.dev.vars` 已被 `.gitignore` 忽略，不會提交到 GitHub）。
2. 在 `worker/` 目錄執行：
   ```bash
   cf dev
   ```
   （或使用 `npx wrangler dev`）。

## 部署上線

1. 在 `worker/cloudflare.config.ts` 的 `ALLOWED_ORIGINS` 加入學校網站網域（例如 `https://shamsham2026.github.io`）。
2. 設定正式環境機密：
   ```bash
   npx wrangler secret put GEMINI_API_KEY
   npx wrangler secret put CLASS_PASSCODE
   ```
3. 部署 Worker：
   ```bash
   cf deploy
   ```
   （或 `npx wrangler deploy`）。

## 前端使用方式

1. 開啟網頁第三步中的「⚡ 學校 Cloudflare Worker 一鍵生成遊戲」折疊面板。
2. 填入部署好的 Worker 網址（或直接在網址加上 `?proxy=https://your-worker.workers.dev` 自動帶入）及課堂通行碼。
3. 按下「⚡ 開始串流生成」，畫面會即時顯示接收進度，完成後自動打開預覽視窗。
