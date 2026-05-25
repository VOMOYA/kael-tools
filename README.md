# kael-tools

北田朋也（KAEL／Kyoto AI Edu Lab）が研修・授業で使う、ブラウザ1枚で動く教育ツール集。

## 公開URL（GitHub Pages）

https://vomoya.github.io/kael-tools/

各アプリは以下のURLから直接アクセスできます：

| アプリ | 説明 | URL |
|---|---|---|
| 指名ピッカー | ランダム指名ピッカー | [指名ピッカー.html](https://vomoya.github.io/kael-tools/指名ピッカー.html) |
| 探究振り返りダッシュボード | 探究学習の振り返り可視化 | [探究振り返りダッシュボード.html](https://vomoya.github.io/kael-tools/探究振り返りダッシュボード.html) |
| 割合まるわかり | 5年生算数「割合」を視覚的に理解する | [割合まるわかり.html](https://vomoya.github.io/kael-tools/割合まるわかり.html) |
| 研修フィードバック | 研修参加者の声をリアルタイム回収＋Gemini要約 | [研修フィードバック.html](https://vomoya.github.io/kael-tools/研修フィードバック.html) |
| ポモドーロタイマー | 集中タイマー | [pomodoro-timer/](https://vomoya.github.io/kael-tools/pomodoro-timer/) |

## 技術構成

- すべて単一HTMLファイル（または index/css/js の組）
- Tailwind CSS（CDN）
- Google Fonts: M PLUS Rounded 1c
- 研修フィードバックのみ Firebase Firestore + Gemini API を使用

## ライセンス

個人利用・教育現場利用OK。
