# bingo-cage 接手紀錄

## 施工前查核與適用條件

- 查核日期：2026-12-25
- 依據規範：`webapp-kit` 共用規範（`AGENTS.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md`）、`docs/TASTE.md`、`docs/LOCKING.md`、`docs/KNOWLEDGE.md`。
- 裝置定位：一般全裝置工具（行動裝置單手直覺優先，桌機 1280×800 採左右並排工作台配置，橫向 844×390 亦自動切換橫列 5×15 燈板）。
- 硬體與權限：免鏡頭、免麥克風、免定位、免帳號、零伺服器；僅使用選用 Web Audio API 合成金屬碰撞與蓋章音效（`visibilitychange` 主動 `suspend()`，無無聲音訊防休眠）。
- 公開範圍：公開 GitHub Pages（`peterkuo/bingo-cage`，正式網址 `https://peterkuo.github.io/bingo-cage/`），首次發表標記 **`v001 · Beta`**（`version.js` 嚴格保持 `v001`）。
- R053 分享歸類：聚會互動／帶參數型工具，分享按鈕置於雙模式主畫面工具列（分享 `#mode=card` 方便主持人發卡給來賓，不夾帶私人紀錄）。
- Siri 捷徑與多份安裝：本專案不提供 `.shortcut` 捷徑；純本地免連線狀態下暫無多份安裝教學需求（如後續實作多組活動紀錄再評估）。

## 預覽編號與檔案分工

- 版本：`v001`（頁首顯示 `v001 · Beta by TaiOne`，純文字不可點擊）。
- 主要檔案：`index.html`（雙模式語義結構與 `?` 說明）、`style.css`（共用 Design Tokens 與 RWD 響應式棉紙＋黃銅質感）、`audio.js`（純 Web Audio 合成音效）、`cage.js`（高 DPI 2D Canvas 黃銅搖獎籠物理滾球＋拖曳搖把）、`app.js`（核心賓果邏輯、狀態機、18 語系同步、防誤觸、R053 分享、錯誤逃生列）、`locales.js`（18 語系完整翻譯）、`site.js`（雙軌更新＋GoatCounter 固定路徑統計）、`sw.js`（瀏覽器／主畫面快取隔離）、`download.js`、`versions.js`、`offline.html`（單檔離線版）。
- 資料保存：`bingo-cage.language`、`bingo-cage.state`（`schemaVersion: 1`，全程直接呼叫 `localStorage.getItem/setItem/removeItem` 包 `try/catch`，相容 `tools/history.mjs` 舊版封存隔離）。
- 離線白名單：`tools/verify.mjs` 與 `tools/history.mjs` 僅精確放行 `#feedback`（`https://peterkuo.github.io/webApps/feedback/?...`）與 `#otherApps`（`https://peterkuo.github.io/webApps/`）。

## 歷史版本與瀏覽統計

- 首版 `v001` 的 `history/index.json` 為 `[]`；後續發布由 `tools/publish.mjs` 透過 `tools/history.mjs` 自動封存上一版。
- GoatCounter 端點 `https://taione.goatcounter.com/count`，僅於正式站 `https://peterkuo.github.io/bingo-cage/`（及 `index.html`）頂層可見且連線時送出一次固定路徑 `/bingo-cage/` 與標題 `bingo-cage`。本機預覽、離線與下載檔皆停用。

## 已完成驗收項目（2026-12-25）

- `node tools/icons.mjs`：原創 2x 超取樣黃銅搖獎籠與紅球圖示（180／192／512 PNG）。
- `node tools/prepare-preview.mjs`：產製 `offline.html`（`v001`）。
- `node --test tools/verify.mjs`：**20/20 PASS**（含 18 語系完整性、`offline.html` 白名單、SW 預快取一致性、GoatCounter 隔離、核心牌卡唯一性／欄位範圍／12 條連線／75 球不重複單元測試）。
- `node tools/stability-lint.mjs bingo-cage`：**PASS（0 error, 0 warn）**。
- `node tools/knowledge-check.mjs bingo-cage`：**PASS（0 error, 0 warn）**。
- `node tools/stability-smoke.mjs bingo-cage`：**PASS（5/5 gates）**。
- 無頭 Edge 互動 E2E（桌機 `1280×800`、手機 `390×844`、`zh-TW`／`de`／`ar` RTL、動態落球動畫、撤回、兩次點擊重開／換牌、`localStorage` 重載還原、`?` 說明與白名單連結、`file://` 直開 `offline.html`）：**PASS（0 console.error、0 pageerror、無水平溢位）**。

## 尚未實測與待辦項目

- 實機待測：iPhone iOS Safari／Android Chrome 主畫面安裝、頂端安全區模糊度、靜音鍵與 Web Audio 手感、拖曳黃銅搖把長時觸控舒適度。
- `Beta` 轉正前須通過 5 角色黑盒假人驗貨（Persona QA）。
- 本輪發布與公開目錄狀態：待 GitHub `createRepository` 節流冷卻解除後建倉推送、驗證 GitHub Pages、排入 `webApps` 投遞箱並登記完成。

## 常用指令

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
