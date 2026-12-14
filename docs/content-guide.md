# 教材の追加

1. TXT、Markdown、HTML、JSON の原稿を受け取り、原稿の見出し、表、コード、図解、出典、理解度チェック、模範解答・採点基準を確認します。移行元は Git 管理外の `materials/` に置けます。
2. `templates/article/index.html` を教材のディレクトリにコピーし、CSS・JS・画像の相対パス、title、`data-page` を調整します。`article-body` テンプレート内に本文を HTML 化します。見出しは `<section id="internals"><h2>…</h2></section>`、目標はラベル付きの `<input type="checkbox" data-goal="goal-01">`、コードは `<pre><code>` を使います。見出しや目標の ID は変更後も維持します。コラムは原稿の見出し構成を使います。
3. 図解は SVG、操作可能な図解は `assets/js/simulations/` に実装します。基数変換、丸め誤差、文字コード、スタック、キューは `<div data-simulation="bases">` の形式で呼べます。コラム用の値は `anchor-position`、`async-io`、`amdahl` です。利用できる値は `assets/js/simulations/index.js` の登録を参照してください。
4. `data/textbooks.json` または `data/columns.json` に永続 ID、タイトル、概要（description）、分野、公開日（ISO 形式）、読了時間、相対パス、検索タグ、関連章の ID を登録します。教科書には章番号と難易度、コラムにはコラム番号としても使う ID を登録します。予定日が実際の公開日（`publishedAt`）と異なる場合は `scheduledAt` を登録し、再生成日は `regeneratedAt`、新規作成日は `createdAt` に記録します。原稿と公開情報が揃ったら `status` を `published` にします。
5. `data/quizzes.json` に `id`、`chapterId`、`title`、5問の `questions` を登録し、教科書またはコラムの `quizId` に関連付けます。`chapterId` には対象教材のIDを指定します。
6. ローカル HTTP サーバーで一覧、検索、直接アクセス、モバイル、前後リンク、採点を確認します。公開対象を Git で確認し、コミットと公開 URL の検証を行います。

## 問題の項目

全問に全教材を通して一意の `id`、`type`、`topic`、`prompt`、`explanation` を付けます。単一選択 `single`、複数選択 `multiple`、○× `boolean`、コード読解 `code` は `options`（id と label の配列）と `correct`（正答 ID の配列）を指定します。コード読解では `code` にソースを指定します。記述 `written` は模範解答 `model` と採点基準 `rubric` を指定します。公開後の修正で問題の意味や正解が変わる場合は新しい問題 ID を発行します。

## 公開用データ

公開される原稿・模範解答・参考リンクのみを登録します。個人の回答、得点、学習履歴、バックアップ、認証情報は管理対象から外します。

## 記述問題の自動採点

用語や短い答えで、正答として許容する表記を列挙できる `written` 問題には、任意で `"acceptedAnswers": ["UTF-8", "UTF8"]` のように正答表記を登録します。ブラウザ内で Unicode の等価表現と空白を整えて照合し、一致すれば満点になります。大文字・小文字や記号は区別します。

登録候補に一致しなかった回答と、候補を登録していない自由記述は、模範解答と採点基準を表示して自己採点します。長い説明を求める問題には、理由や因果関係まで確認できる採点基準を用意してください。自動採点だけで完結させたい場合は、用語の短答、選択式、選択式のコード読解を組み合わせます。採点処理は端末内で実行します。
