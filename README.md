# Folio

[English](#english) · [繁體中文](#繁體中文)

## English

Folio is a lightweight Chrome extension that turns each ChatGPT conversation into an interactive outline. Click the blue toolbar icon to browse your prompts, expand a long answer, and jump straight to a section.

### What’s new

- **Copy long prompts.** Turn on **Settings → Organization → Copy original prompt**. Click **Copy** below a prompt to use ChatGPT’s copy button. If Folio cannot confirm success, it tries to retrieve the text from the page and may briefly expand the prompt. If copying remains unconfirmed, use the button below the original message.
- **Find long prompts.** The outline shows a 20-character preview and groups duplicate views of a folded prompt. If a prompt is missing, select its opening words in ChatGPT, open Folio, and click **+ Add selected prompt**.

### Installation

1. [Download Folio.zip](https://raw.githubusercontent.com/vodghstls/Folio/downloads/Folio.zip) and extract it into a folder named `Folio`.
2. Open `chrome://extensions/` in Chrome and turn on **Developer mode** in the upper right.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Pin Folio to the toolbar and refresh your [ChatGPT](https://chatgpt.com/) tab.

To update manually, replace the files in the same folder, click **Reload** on Folio’s extension card, and refresh ChatGPT.

### Using Folio

Answer outlines, outline position and expansion memory, prompt images, conversation caching, and live search are on by default. You can turn each one off in Settings.

Open **⚙ → Language** to choose **Use browser language** (default), **English**, or **繁體中文**. Chinese browser locales use Traditional Chinese. All other locales use English. Changes take effect immediately and are saved on this device. Prompts, answers, and custom titles stay in their original language.

- **Find a prompt.** Click a prompt to jump to the original message. If older prompts are missing, select **Scan chat**. Let Folio scroll through the chat and return to your starting position.
- **Navigate a long answer.** Open settings with the gear icon and enable **Answer outline**. Click the arrow beside a prompt and choose a section. Enable **Remember position and expanded sections** to keep your place and leave sections expanded when you reopen Folio.
- **Organize study material.** Turn on bookmarks, study status, custom titles, chapter groups, image thumbnails, or PDF filtering. You can reorder features at the bottom of settings.
- **Open the outline faster.** Enable **Conversation cache** to see the saved outline while Folio checks for newly loaded messages. If the outline is out of date, click ↻ or scan again.

### Data and permissions

Folio reads messages in the active tab on chatgpt.com using Chrome’s `activeTab`, `scripting`, and `storage` permissions. No API key is required. Settings, bookmarks, and reading history stay on your device. The conversation cache is enabled by default and stores prompt text, section headings, message locations, and available thumbnails. Anyone sharing your Chrome profile may be able to see this data.

Turning off caching leaves saved outlines on your device. To delete them, select **Clear cache** in settings. Your bookmarks and preferences are preserved.

### Known limitations

Folio can only read content that ChatGPT loads into the page. Changes to the page layout, delayed loading, or restricted image access can affect section detection, navigation, and thumbnails. Please hide private messages and personal information before sharing a bug report.

Folio is an independent Chrome extension and is not affiliated with OpenAI.

---

## 繁體中文

讓每段 ChatGPT 對話都有目錄。點一下 Chrome 工具列的藍色圖示，就能在目前對話中選擇提問、展開回答段落，跳到想看的地方。

### 最新更新

- **複製長提問**　在「設定 → 整理」開啟「複製原文」，再按提問下方的「複製」。Folio 會優先使用 ChatGPT 原生複製按鈕。若無法確認成功，會嘗試從網頁取得原文，必要時暫時展開提問。若仍無法確認，請直接使用原訊息下方的複製按鈕。
- **找回長提問**　目錄會顯示前 20 字，並合併同一則折疊提問的重複項目。若仍有漏題，在 ChatGPT 反白選取提問開頭幾個字，再打開 Folio，按「＋ 補回選取的提問」。

### 安裝

1. [下載 Folio.zip](https://raw.githubusercontent.com/vodghstls/Folio/downloads/Folio.zip)，解壓縮到 `Folio` 資料夾。
2. 在 Chrome 開啟 `chrome://extensions/`，打開右上角的「開發人員模式」。
3. 點「載入未封裝項目」，直接選擇 `Folio` 資料夾，裡面就有 `manifest.json`。
4. 將 Folio 釘選到工具列，重新整理 [ChatGPT](https://chatgpt.com/) 對話分頁。

手動更新時，請把檔案覆蓋到原資料夾，在擴充功能頁面按重新載入，再重新整理 ChatGPT。

### 使用

預設開啟回答段落目錄、記住目錄位置與展開狀態、顯示提問照片、對話快取及即時搜尋。可在設定逐項關閉。

在 **⚙ → 語言** 選擇「跟隨瀏覽器」（預設）、English 或繁體中文。跟隨瀏覽器時，中文瀏覽器會顯示繁體中文，其他語言則顯示英文。切換會立即生效並儲存在本機，提問、回答和自訂標題都會保留原文。

- **找回原文**　點提問跳到原文。長對話若有遺漏，按「掃描整段」，等待網頁自動捲動並回到原處。
- **閱讀長回答**　在齒輪設定開啟「回答段落目錄」，點提問左側箭頭，再選章節。開啟「記住目錄位置與展開狀態」可接續上次的進度。
- **整理學習內容**　可選用收藏、學習狀態、自訂標題、章節分組、圖片縮圖與 PDF 篩選。設定頁底部可調整功能順序。
- **減少等待**　開啟「對話快取」後，Folio 先顯示本機目錄，再檢查已載入的新內容。若內容過時，請按 ↻ 或重新掃描。

### 資料與權限

Folio 在 chatgpt.com 讀取目前分頁的訊息，使用 Chrome 的 activeTab、scripting 和 storage 權限。使用時不需要 API 金鑰。設定、收藏與閱讀紀錄儲存在本機。對話快取預設開啟，會保存提問文字、段落標題、定位資訊及可取得的縮圖。共用電腦上請留意同一瀏覽器設定檔的其他使用者也可能看到這些資料。

關閉快取會停止使用快取。要移除已存的目錄，請在設定按「清除快取」，收藏和個人設定會保留。

### 已知限制

Folio 依賴網頁實際載入的內容。介面改動、延遲載入或圖片存取限制可能影響分段、定位與縮圖。回報問題時請遮住私人對話與個人資料。

Folio 是獨立開發的 Chrome 擴充功能，與 OpenAI 無隸屬關係。
