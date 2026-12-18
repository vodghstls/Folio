# Folio 目前進度

**下一步**　確認 Windows Chrome 能否用桌面更新器自動載入新版。舊批次檔在 Windows 把 ^ 傳入 PowerShell 而失敗。請確認桌面已換成新版 Update-Folio.bat（含 FOLIO_BATCH），之後仍雙擊同一檔案。

1. 在 chrome://extensions/ 確認 Folio Dev 已從 %LOCALAPPDATA%\FolioDev\Extension 載入。首次才需開啟開發人員模式、載入未封裝項目並停用舊版以免混淆。獨立解壓的 ZIP 不會跟著此路徑更新。
2. 雙擊 Update-Folio.bat，記下顯示的版本，回到 ChatGPT 等候，再開 popup。標題應為 Folio Dev，滑鼠停在標題上顯示的七碼應與更新器相同。更新前後版本有變且未手動重載才能驗證自動重載。文件提交也會改變版本碼。
3. 再測快速切換一般與專案對話，確認前一串提問不殘留。若失敗，記錄切換順序、快取開關及兩處版本碼，避免收集對話原文。

## 已知基準

- main 的 e5a62d5 包含圖片圖庫誤判修正。dev 的 24b718f 加入切換隔離，8b4e3c5 加入更新器，db7660b 加入測試版標題與版本提示。最新提交請查 GitHub。
- devtools/package.py 改成單檔內嵌原始 PowerShell。Windows 實測成功安裝 f1dcc17。tests/windows_updater.py 驗證同版略過及無效版本失敗，tests/conversation_switch.py 合成切換通過。
- 隔離的無頭 Chrome 測試中，模擬換版後草稿仍在，但 popup 出現 ERR_BLOCKED_BY_CLIENT，另一次未取得背景程序。尚未確認一般 Chrome 的自動重載與真實 ChatGPT 切換。優先依上方步驟確認，若失敗檢查擴充功能卡片錯誤。
- downloads 的 Update-Folio.bat 和 Update-Folio.zip 待同意發布。可先用 python devtools/package.py Update-Folio.bat 產生修正版。未更新 main 或正式 Folio.zip。
