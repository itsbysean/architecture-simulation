# Architecture Simulation

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)

アーキテクチャの説明や指定したリポジトリからモデルを作成し、ブラウザーでリクエストの流れを再生します。生成した HTML ファイルは単体でオフライン動作します。

## プロンプト例

ホームページの「プロンプト例」で「プロンプトをコピー」を選び、スキルをインストールした新しいチャットに貼り付けます。

```text
architecture-simulation を使って、クライアントが GET /orders/{id} を呼ぶ流れを作ってください。Order API は 5ms 処理し、スロットを保持して PostgreSQL を 5ms 同期呼び出しします。各リソースは 1 枠、待ち 100 件。毎秒 80 件を 1 秒間、残処理 1 秒、記録間隔 108ms、シード 42 とします。 公開前にモデル案と結果を見せてください。
```

## 言語の選択

サイトと Studio の上部で英語、韓国語、日本語、簡体字中国語を選べます。サンプルへのリンクにも言語が引き継がれます。URL の指定（例 `?lang=ja`）、保存した設定、ブラウザーの言語の順に適用します。ローカルファイルでは設定を保存できない場合があります。以前の HTML は再生成してください。モデル名、前提条件、出典、JSON は原文を保持します。

## 1つのアプリに2つの役割

クライアントやキューが単独でも、デプロイ単位ごとにフォルダーが表示されます。見出しを押すと数値の表示を切り替えられます。折りたたんでも再生は続きます。

[注文アプリ](website/models/order-app.json)では API とコンシューマーを同じパネルに表示します。再生中も見出しをクリックするか Enter または Space で折りたためます。レプリカ数が一致すると見出しに表示します。スロットは個別に計算します。所属が確認できた役割だけをまとめてください。

```json
{"view":{"positions":[],"applications":[{"label":"Order App","componentIds":["api","worker"]}]}}
```

## インストールと確認

Node.js 24 以上が必要です。パスを手元のリポジトリに合わせて変更してください。

```sh
npx skills@1.8.1 add '/physical/path/to/architecture-simulation' --skill architecture-simulation --agent codex
```

AI ツールで[スキル](skills/architecture-simulation/SKILL.md)を指定します。

> architecture-simulation で GET /orders/{id} をモデル化してください。Order API は 1 つのアプリで、内部処理に 5 ms、PostgreSQL の同期呼び出しに 5 ms かかります。応答待ちの間も API スロットを保持します。スロットは 1 つ、負荷は毎秒 80 件です。

解析を許可するディレクトリを明示してください。出典と前提条件を確認し、承認してから HTML を生成します。

## 実行と結果

[同期注文照会](website/models/synchronous-api.json)を実行し、クライアント → Order API → PostgreSQL の順にリクエストを追います。コントローラー、サービス、リポジトリは API アプリ内の処理です。PostgreSQL は独立したデータベースです。コンポーネントを選び、設定を変更して再実行できます。

- 使用中スロットは処理中と応答待ちの作業が占める枠です。順番待ちは含みません。CPU 使用率とは異なります。
- HTTP は同期呼び出しと発行確認までを計測します。全体処理（Root E2E）は受理された非同期処理の完了まで待ちます。終了時に残った作業は未完了です。
- キューの容量は待機中のメッセージを対象とします。コンシューマーが処理中のメッセージは別に数えます。

## 範囲と開発

12 種類のコンポーネントと一定、線形増加、一時的な急増の負荷に対応します。実際の通信は発生しません。処理時間と失敗率はモデルの前提に依存します。再試行、タイムアウト、CPU やメモリの競合は対象外です。

Node.js 24 以上と pnpm 12.18.0 を使います。

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
pnpm exec playwright install chromium firefox webkit
pnpm test:e2e
pnpm dev
```

ビルド後に `node dist/cli/architecture-simulation.mjs --help` でコマンドを確認できます。[モデルの規則](docs/contracts/model-v1.md)と [JSON スキーマ](packages/contract/schema/architecture.schema.json)を参照してください。
