# Folio
A lightweight Chrome extension that makes ChatGPT conversations easier to navigate with interactive outlines, instant jumps, bookmarks, and local caching.

讓每段 ChatGPT 對話都有目錄。點一下 Chrome 工具列的藍色圖示，就能在目前對話中選擇提問、展開回答段落，跳到想看的地方。

## 安裝

1. 在 GitHub 專案頁選擇 **Code → Download ZIP**，解壓縮後保留資料夾。
2. 在 Chrome 開啟 `chrome://extensions/`，打開右上角的「開發人員模式」。
3. 點「載入未封裝項目」，選擇包含 `manifest.json` 的資料夾。
4. 將 Folio 釘選到工具列，重新整理 [ChatGPT](https://chatgpt.com/) 對話分頁。

手動更新時，請把檔案覆蓋到原資料夾，在擴充功能頁面按重新載入，再重新整理 ChatGPT。

## 使用

- **找回原文**　點提問跳到原文。長對話若有遺漏，按「掃描整段」，等待網頁自動捲動並回到原處。
- **閱讀長回答**　在齒輪設定開啟「回答段落目錄」，點提問左側箭頭，再選章節。開啟「記住目錄位置與展開狀態」可接續上次的進度。
- **整理學習內容**　可選用收藏、學習狀態、自訂標題、章節分組、圖片縮圖與 PDF 篩選。設定頁底部可調整功能順序。
- **減少等待**　開啟「對話快取」後，Folio 先顯示本機目錄，再檢查已載入的新內容。若內容過時，請按 ↻ 或重新掃描。

## 資料與權限

Folio 在 chatgpt.com 讀取目前分頁的訊息，使用 Chrome 的 activeTab、scripting 和 storage 權限。使用時不需要 API 金鑰。設定、收藏與閱讀紀錄儲存在本機。選用快取會保存提問文字、段落標題、定位資訊及可取得的縮圖。共用電腦上請留意同一瀏覽器設定檔的其他使用者也可能看到這些資料。

關閉快取會停止使用快取。要移除已存的目錄，請在設定按「清除快取」，收藏和個人設定會保留。

## 已知限制

Folio 依賴網頁實際載入的內容。介面改動、延遲載入或圖片存取限制可能影響分段、定位與縮圖。回報問題時請遮住私人對話與個人資料。

Folio 是獨立開發的 Chrome 擴充功能，與 OpenAI 無隸屬關係。
