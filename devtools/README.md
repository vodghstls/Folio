# Folio Dev for Windows

If an older updater reports a caret (^) error, generate a replacement once with `python devtools/package.py Update-Folio.bat` from the dev checkout. Subsequent updates use the same file.

Download [Update-Folio.bat](https://github.com/vodghstls/Folio/raw/refs/heads/downloads/Update-Folio.bat) once. Keep it on your desktop. Review the script before running it. It installs code from the public dev branch. Use a regular account, without administrator privileges.

1. Double-click the batch file. In Chrome, open `chrome://extensions/`, enable Developer mode and select Load unpacked. Choose `%LOCALAPPDATA%\FolioDev\Extension` once.
2. Pin Folio Dev. Disable the stable copy during testing to avoid duplicate shortcuts. The two copies have separate settings.
3. Double-click the same file for each update. Return to an open ChatGPT tab. The development build checks the local manifest every five seconds while visible and via a one-minute alarm. It reloads only the extension and reconnects to open ChatGPT tabs. If necessary, use Reload on the extension card and refresh the tab after saving drafts.

The updater needs Windows PowerShell 5.1 and GitHub access. It downloads the archive for a specific dev commit, extracts only the required files and validates the manifest. The previous installation is kept in `Previous`. To revert a broken build, disable Folio Dev, rename Extension to Broken and Previous to Extension, then enable and reload. The dev build adds alarms and access to chatgpt.com for reconnecting existing tabs. No local server is required.

## Windows 快速測試

若舊版更新器出現 ^ 指令錯誤，請從 dev 根目錄執行 `python devtools/package.py Update-Folio.bat` 產生新版並取代一次。往後仍可雙擊同一個檔案更新。

只需下載一次 [Update-Folio.bat](https://github.com/vodghstls/Folio/raw/refs/heads/downloads/Update-Folio.bat)，放在桌面。這個工具會安裝公開 dev 分支的程式碼。請先檢視內容，使用一般帳號執行即可。

1. 雙擊更新工具，在 Chrome 開啟 `chrome://extensions/`，打開「開發人員模式」，按「載入未封裝項目」，選擇 `%LOCALAPPDATA%\FolioDev\Extension`。
2. 釘選 Folio Dev。建議測試時停用正式版，避免快捷鍵重複。兩版各自儲存設定。
3. 以後雙擊同一個檔案並切回 ChatGPT。測試版會在網頁可見時每五秒檢查本機檔案，另有每分鐘一次的背景檢查。偵測到新版後會重新載入擴充功能並連回分頁，不會主動重整對話。若未生效，請在擴充功能卡片按重新載入，保存草稿後再整理分頁。

需要 Windows PowerShell 5.1 和 GitHub 連線。工具下載指定提交、只解壓必要檔案並檢查資訊清單。若新版無法使用，停用 Folio Dev，把同一目錄下的 Extension 改名為 Broken，再把 Previous 改成 Extension，重新啟用並載入。測試版額外使用定時檢查權限與 chatgpt.com 網站存取權，方便重新連接已開啟的分頁。
