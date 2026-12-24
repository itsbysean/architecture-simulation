# Architecture Simulation

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)

アーキテクチャの説明や指定したリポジトリからモデルを作成し、ブラウザーでリクエストの流れを再生します。生成した HTML ファイルは単体でオフライン動作します。

## プロンプト例

ホームページの「プロンプト例」で「プロンプトをコピー」を選び、スキルをインストールした新しいチャットに貼り付けます。

```text
architecture-simulation で注文照会の応答時間を調べてください。クライアントは GET /orders/{id} を毎秒80回、1秒間呼び出します。Order API は1件ずつ5ms処理し、PostgreSQL の応答を5ms待ちます。DB もクエリを1件ずつ実行し、どちらも100件まで待機できます。 公開前にモデルと結果を見せてください。
```

設定の「詳細設定」で乱数の初期値、グラフの記録間隔、上限を変更できます。

## 言語の選択

サイトと Studio の上部で英語、韓国語、日本語、簡体字中国語を選べます。サンプルへのリンクにも言語が引き継がれます。URL の指定（例 `?lang=ja`）、保存した設定、ブラウザーの言語の順に適用します。ローカルファイルでは設定を保存できない場合があります。以前の HTML は再生成してください。モデル名、前提条件、出典、JSON は原文を保持します。

## 1つのアプリに2つの役割

クライアントやキューが単独でも、デプロイ単位ごとにフォルダーが表示されます。見出しを押すと数値の表示を切り替えられます。折りたたんでも再生は続きます。同じ2つのコンポーネント間のステップは、1本の線を共有します。

[注文アプリ](website/models/order-app.json)では API とコンシューマーを同じパネルに表示します。再生中も見出しをクリックするか Enter または Space で折りたためます。レプリカ数が一致すると見出しに表示します。同時処理数は役割別に計算します。所属が確認できた役割だけをまとめてください。

```json
{"view":{"positions":[],"applications":[{"label":"Order App","componentIds":["api","worker"]}]}}
```

## インストールと確認

Node.js 24 以上が必要です。パスを手元のリポジトリに合わせて変更してください。

```sh
npx skills@1.8.1 add '/physical/path/to/architecture-simulation' --skill architecture-simulation --agent codex
```

AI ツールで[スキル](skills/architecture-simulation/SKILL.md)を指定します。

> architecture-simulation で注文照会の応答時間を調べてください。クライアントは GET /orders/{id} を毎秒80回、1秒間呼び出します。Order API は1件ずつ5ms処理し、PostgreSQL の応答を5ms待ちます。DB もクエリを1件ずつ実行し、どちらも100件まで待機できます。 公開前にモデルと結果を見せてください。

解析を許可するディレクトリを明示してください。出典と前提条件を確認し、承認してから HTML を生成します。

## 実行と結果

[同期注文照会](website/models/synchronous-api.json)を実行し、クライアント → Order API → PostgreSQL の順にリクエストを追います。コントローラー、サービス、リポジトリは API アプリ内の処理です。PostgreSQL は独立したデータベースです。コンポーネントを選び、設定を変更して再実行できます。

- 処理中の件数には応答待ちも含みます。順番待ちは別に数えます。
- HTTP は同期呼び出しと発行確認までを計測します。全体処理（Root E2E）は受理された非同期処理の完了まで待ちます。終了時に残った作業は未完了です。
- キューの容量は待機中のメッセージを対象とします。コンシューマーが処理中のメッセージは別に数えます。

## 範囲と開発

12 種類のコンポーネントと一定、線形増加、一時的な急増の負荷に対応します。実際の通信は発生しません。処理時間と失敗率はモデルの前提に依存します。再試行、タイムアウト、CPU やメモリの競合は対象外です。

スケジュールジョブのシミュレーションは開発版にあります。CLI と Studio で 1.1.0 モデルの固定間隔ジョブと固定遅延ジョブを実行できます。Skill は起動条件、インスタンス、重複実行の扱いを質問します。スケジュールジョブのシミュレーションはまだリリースしていません。[スケジュールジョブの検証記録](docs/verification/M11-SCHEDULED-JOBS.md)を参照してください。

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
