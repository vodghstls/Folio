# Folio 目前進度

**下一步**　確認 Windows Chrome 能否用桌面更新器自動載入新版。使用者已執行過更新器，尚未確認 Chrome 載入路徑與自動重載結果。

1. 在 chrome://extensions/ 確認 Folio Dev 已從 %LOCALAPPDATA%\FolioDev\Extension 載入。首次才需開啟開發人員模式、載入未封裝項目並停用舊版以免混淆。獨立解壓的 ZIP 不會跟著此路徑更新。
2. 雙擊 Update-Folio.bat，記下顯示的版本，回到 ChatGPT 等候，再開 popup。標題應為 Folio Dev，滑鼠停在標題上顯示的七碼應與更新器相同。更新前後版本有變且未手動重載才能驗證自動重載。文件提交也會改變版本碼。
3. 再測快速切換一般與專案對話，確認前一串提問不殘留。若失敗，記錄切換順序、快取開關及兩處版本碼，避免收集對話原文。

## 已知基準

- main 的 e5a62d5 包含圖片圖庫誤判修正。dev 的 24b718f 加入切換隔離，8b4e3c5 加入更新器，db7660b 加入測試版標題與版本提示。最新提交請查 GitHub。
- 已通過 tests/conversation_switch.py 合成頁面測試。Linux PowerShell 已驗證安裝、重複執行及升級至 db7660b。Windows 批次檔及真實 ChatGPT 的完整流程待確認。
- 本次交接僅新增文件。尚未將上述 dev 更新發布到 main。
