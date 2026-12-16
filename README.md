# 植物整枝修剪互動模擬實驗室

這是一個以單一 HTML 檔案製作的植物整枝修剪與矮牽牛授粉互動模擬教學工具。

## 矮牽牛授粉模擬

在頁面頂端切換至「矮牽牛授粉」，選擇毛筆或棉花棒，按住授粉台上的工具拖過父本花藥沾取花粉，再塗到母本柱頭。按「交換母本與父本方向」可以讓粉紅花與紫花互換角色。掛牌時分別輸入母本與父本名稱，系統會固定以「母本 × 父本」的順序製作標籤。掛牌後依序推進至第 3 天觀察子房膨大，再推進到約 1 個月後採收蒴果。這是課堂用的時間軸示意，實際發育時間會因品種與環境而異。

頁面右上角的 QR code 會在瀏覽器本機產生，內容使用目前的學生網址，包含已設定的同步端點與班級通行碼。QR code 圖樣不會傳送至第三方產生服務。掃描後持有學生網址的人可以使用該班級連線設定，請依班級範圍分享。

## 線上使用

將此儲存庫發布到 GitHub Pages 後，可直接在瀏覽器使用模擬器。靜態頁面會把個人資料與作品保存在目前瀏覽器的本機儲存空間。

GitHub Pages 只提供靜態網頁，不會執行下方的 PowerShell 課堂同步伺服器。跨裝置的班級作品同步需要另行部署 API 伺服器，並在頁面設定同步端點。

## Padlet 自動分享

學生按「提交成果並自動分享至 Padlet」後，網頁會製作一張不含姓名、座號、班級或心得的 PNG 圖卡。Google Apps Script 將圖卡存入 Google Drive，再用 Padlet API 在指定看板建立貼文。Padlet 貼文預設立即發布，看板本身的分享權限會決定誰能看到貼文。Drive 圖片檔設為「知道連結者可檢視」，讓 Padlet 能顯示圖片。

送到 Apps Script 的作品欄位僅包含隨機作品 ID、樹型、年度、數值診斷和枝條結構。學生姓名、座號、班級與心得留在學生使用的瀏覽器，不會傳到 Apps Script，也不會寫入綁定試算表。

### 教師首次設定

1. 建立一份 Google 試算表，從「擴充功能 → Apps Script」建立綁定指令碼。
2. 將本儲存庫的 [`Code.gs`](Code.gs) 貼入 Apps Script 編輯器並儲存。
3. 到 Padlet 的[開發者設定](https://padlet.com/dashboard/settings/developers)建立 API key。使用看板管理者帳號，並在 Apps Script「專案設定 → 指令碼屬性」新增以下屬性。

   | 屬性 | 值 |
   | --- | --- |
   | `PADLET_API_KEY` | Padlet 開發者設定中的 API key |
   | `PADLET_BOARD_ID` | `s026ejztqkomsubu8djn` |
   | `ROOM_CODE` | 自訂至少 12 個字元的班級通行碼 |

4. 部署 Apps Script 為「網頁應用程式」，選「執行身分：我」及「誰可以存取：任何人」。複製產生的 `/exec` 網址。
5. 開啟模擬器的雲端同步設定，填入 Apps Script 網址與相同的班級通行碼，儲存後複製學生專用連結。
6. 只把學生專用連結傳給班級成員。建議先用測試作品確認 Padlet 看板與 Drive 圖片顯示正常。

### 隱私與存取提醒

- **不要**把 Padlet API key 放進 `index.html`、GitHub 或學生連結。它只應存於 Apps Script 指令碼屬性。
- Apps Script 網頁端點需允許外部連線。班級通行碼是共用連結的基本防護，收到學生連結的人仍可使用此端點，請只在班級內分發並定期更換通行碼。
- 圖卡不會帶上姓名、座號、班級或心得。Drive 中的 PNG 可由持有圖片連結的人檢視，Padlet 看板的觀看權限則由 Padlet 設定控制。
- 匿名作品結構會保存在綁定的 Google 試算表，PNG 會保存在同一 Google 帳戶的「植物整枝修剪 Padlet 圖卡」資料夾。結束課程後，可在 Drive 清理圖卡。
- Apps Script 和 Padlet API 的配額、帳戶權限及看板管理權限由 Google 與 Padlet 帳戶設定決定。

## Windows 本機課堂同步

1. 安裝 Windows PowerShell 5.1 或更新版本。
2. 執行 `啟動課堂同步伺服器.bat`。
3. 在教師電腦開啟 `http://localhost:8765/`。

伺服器會將提交資料保存到 `submissions.json`。此伺服器目前沒有身分驗證。請勿直接把它公開到網際網路，公開前應先加入存取控制與資料保護。

## 專案檔案

- `index.html`：互動模擬器網頁
- `start-classroom-server.ps1`：本機課堂同步伺服器
- `啟動課堂同步伺服器.bat`：Windows 啟動捷徑
- `Code.gs`：安全保存 API key 並建立 Padlet 貼文的 Apps Script 接收程式

## 功能檢查

執行 `node --test tests/pollination-feature.test.cjs` 可檢查親本標籤順序、學生網址參數及雙向授粉操作標記。
