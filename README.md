# Neooo75.github.io

張宸奕 Neo Chang 的個人介紹頁。純 HTML / CSS / JS + GSAP（CDN），不需要 build。

網址：https://neooo75.github.io/

## 檔案

| 檔案 | 內容 |
|---|---|
| `index.html` | 結構與全部文案（待補處以 `<!-- TODO -->` 標記） |
| `styles.css` | 設計 token、版面、RWD、reduced-motion 降級 |
| `main.js` | 選單、卡片展開、技能分頁、複製 email、捲動動畫 |
| `assets/og.png`、`assets/favicon.*`、`assets/apple-touch-icon.png` | 分享預覽圖與網站小圖示 |
| `assets/<作品>/` | 作品截圖（已切掉狀態列、壓縮成寬 400px 的 jpg），依步驟編號 `01-xxx.jpg` |

原始截圖放在網站資料夾外的 `~/Documents/Neooo75-screenshots/`，不進 repo。

## 本機預覽

```bash
python3 -m http.server 8000
```

開 http://localhost:8000

## 部署到 GitHub Pages

1. 在 GitHub 建立 public repo，名稱必須是 `Neooo75.github.io`
2. 推上去：

```bash
git init -b main
git add index.html styles.css main.js README.md assets
git commit -m "feat: personal intro page"
git remote add origin https://github.com/Neooo75/Neooo75.github.io.git
git push -u origin main
```

3. repo → Settings → Pages → Source 選 `Deploy from a branch`，Branch 選 `main` / `(root)`
4. 約 1 分鐘後打開 https://neooo75.github.io/

## 加回 profile README

在 `Neooo75/Neooo75` repo 的 `README.md` 加：

```markdown
[![About me](https://img.shields.io/badge/About_me-neooo75.github.io-0a0a0b?style=for-the-badge&labelColor=3ee6c4)](https://neooo75.github.io/)
```

## 待補 TODO

搜尋 `TODO` 即可找到：

- 大頭照 `assets/avatar.jpg`（正方形，至少 480×480；放進去就會顯示在名字上方，沒放時顯示「N」）
- 履歷 PDF（放好後在 Hero 加「下載履歷」按鈕）
- LinkedIn 網址
- 工作成果數字：載入速度改善、錯誤發現時間、追蹤涵蓋範圍（有實際數字再補）
