# GitHub Pages 公開手順

[GitHub Pages の公開元に関する公式手順](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) に従い、公開リポジトリの `main` と `/(root)` を使用します。`.nojekyll` をルートに置いています。

1. `gh auth login -h github.com --web --git-protocol https` で認証し、`gh auth status` と `gh api user --jq .login` でアカウントを確認します。
2. `gh repo view Soshi-1114/tech-log` で既存リポジトリを確認します。同名のリポジトリが存在する場合は先に履歴と公開範囲を確認します。
3. 新規の場合は `gh repo create Soshi-1114/tech-log --public` で作成します。Git で `origin` を設定し、`main` を push します。
4. Settings → Pages → Source → Deploy from a branch を選び、`main` と `/(root)` を選択して保存します。
5. Settings → Pages に表示される HTTPS の公開 URL で、トップ、教材の直接アクセス、アセット、LocalStorage、採点を確認します。

この作業環境ではルートの `.git` を書き込めないため、ローカル Git コマンドに `git --git-dir=engineering-academy/.git --work-tree=.` を使います。別の環境で通常の clone を使う場合は `git` のみで実行できます。
