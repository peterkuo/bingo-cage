# bingo-cage 專案規則

此為獨立的 GitHub Pages Web App。先讀全域指示指定的共用庫，或相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

- 每次施工先依共用開工流程檢查規範更新，再按固定順序讀本專案 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（必先讀完第一層願景／憲法／真人原話與第二層技術真相）、`docs/RIGHTS.md` 與 Git 工作區；預設嚴格隔離不讀其他專案。
- 收尾口令依共用庫 `docs/KNOWLEDGE.md` 標準收尾 SOP 更新交接與知識庫、盤點未提交檔案、釋放專案鎖與提出共通規範建議。
- 寫入前先取得 `bingo-cage` 專案鎖；`version.js` 嚴格保持 `const RELEASE = 'v001';`（頁首另外以純文字呈現 `v001 · Beta by TaiOne`）。
- 嚴守零外部執行期 CDN、零廉價 emoji 圖示、等寬數字不抖動、80/20 主頁克制、無聲音訊防休眠禁用原則。

## 本專案特有需求

- 雙模式聚會賓果工具：模式一「金屬搖獎籠主機」（2D Canvas 黃銅線籠＋75 顆物理滾球＋拖曳搖把／點擊抽球＋Web Audio 金屬碰撞音效＋1–75 歷史燈板）；模式二「免連線個人賓果卡」（不重複 5×5 B–I–N–G–O 卡＋中央 FREE＋手指蓋紅泥印章＋12 條連線自動偵測與 SVG 劃線）。
- `tools/verify.mjs` 與 `tools/history.mjs` 同時白名單放行 `#feedback`（`https://peterkuo.github.io/webApps/feedback/?...`）與 `#otherApps`（`https://peterkuo.github.io/webApps/`），其餘任何外部連結／腳本一律禁止。
- `app.js` 內的 `localStorage` 僅允許直接呼叫 `getItem/setItem/removeItem`，以相容 `tools/history.mjs` 的自動版本隔離。
- 分享按鈕依 R053 歸類為「聚會互動／帶參數型工具」，置於雙模式主畫面工具列，分享 `#mode=card` 方便主持人一鍵發卡給現場來賓（且不洩漏個人印章與抽球紀錄）。
