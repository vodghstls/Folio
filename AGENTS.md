# Folio 開發交接

1. 確認目前分支、工作區修改及 GitHub 最新 dev。先讀 [STATUS.md](STATUS.md)，依任務查 [PROJECT.md](PROJECT.md) 和相關程式即可。用繁體中文回報。
2. 在 dev 做小範圍修正，保留既有設定、標記、排序、雙語介面和其他功能。公開資料只用合成案例，不提交真實對話、截圖或本機資料。
3. 修復時補上能重現問題的測試。從專案根目錄對改動的 JS 跑 node --check，並執行 python3 tests/conversation_switch.py（需要 Python Playwright 及 Chromium）。依 PROJECT.md 檢查受影響功能。分開說明自動測試、實機結果和未驗證項目。
4. 開發版透過 dev 和桌面更新器測試，詳見 [更新說明](devtools/README.md)。使用者確認並同意發布後才更新 main 和 downloads 的 Folio.zip。正式 ZIP 根目錄直接放 manifest.json 和執行所需檔案，排除測試、交接文件與開發版監看程式。
5. 每次進度改變時精簡更新 STATUS.md 的結果、待確認項目與下一步。需求或架構改變才更新 PROJECT.md。保留 README 英文在前、繁中在後。避免把完整聊天紀錄貼進文件。
