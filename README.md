# TY 消費税ナビ Pro（TYStudio Japanese Tax and Store Records）

> **In English:** TYStudio Japanese Tax and Store Records is a WordPress / WooCommerce plugin for Japanese consumption tax simulation, qualified invoices and receipts, per-line delivery and payment records, and store audits. The free edition is on [WordPress.org](https://wordpress.org/plugins/tystudio-japanese-tax-and-store-records/). This repository holds the Japanese product page of the paid add-on, TY 消費税ナビ Pro: https://tystudio-jp.github.io/shohizei-navi/

WooCommerce で販売する日本の店舗向けの WordPress プラグイン「TY 消費税ナビ」（無料版）と、追加プラグイン「TY 消費税ナビ Pro」の紹介ページ（https://tystudio-jp.github.io/shohizei-navi/ ）のリポジトリです。プラグイン本体のコードは入っていません。

## 無料版でできること

- 購入時に、明細ごとの消費税区分・取引の種類・税額を記録し、注文メールに税率別の内訳を追記
- 5種類の帳票（適格請求書・適格返還請求書・領収書・納品書・ギフト納品書）の発行と控えの保存、マイアカウントからの閲覧
- 明細ごとの引渡し・領収記録と、税率変更をまたぐ差額精算の記録
- 月別の売上と返金（税率・消費税区分ごとの集計・CSV 保存）と、注文の監査
- SKU 価格の2時点比較、商品の一括変更（予約・復元つき）、税率 CSV、購入時の税率カレンダー
- 日本向けの購入手続き（ふりがな、配達希望日・時間帯、休業期間）と、国内振込・郵便振替・店頭払い・代金引換の設定
- 税込価格ブロック、特定商取引法に基づく表記ブロック、掲載価格の検索置換、指定日時のページプレビュー、施行日リハーサル

無料版の機能に件数や期間の制限はなく、これからも無料です。

## Pro で増えること

- 帳票の自動発行（入金待ち・入金済み・完了のとき。初期状態はオフ）
- 帳票の一括発行（期間と注文ステータスで選び、内容を確認してまとめて発行）
- 送り状 CSV（ヤマト運輸 B2 クラウド・佐川急便 e飛伝III・日本郵便 ゆうプリR・クリックポスト形式）とピッキング合計一覧
- 未入金注文の自動催促メールと、期限超過注文の確認チェック付き一括キャンセル
- 購入者セルフ領収書（法人名などの宛名・但し書き指定、初回固定・再発行表示）と、期間指定の発行済み帳票アーカイブ ZIP（検索用索引 CSV 付き）
- 会計ソフト用の仕訳 CSV（弥生会計デスクトップ版・freee 会計・マネーフォワード クラウド会計向け形式）
- 月次の売上資料（1か月分を1つの ZIP にまとめ、過去月の変化確認つき）
- 銀行明細の入金照合（候補を確認して承認した注文だけを入金済みに）
- 帳票デザイン（ロゴ・印影・見出しの下線の色・配置）
- 複数店舗の価格管理・税率表、店舗の状況レポート、WP-CLI

## 価格とお試し

| | 1サイト | 5サイト | サイト数無制限 |
|---|---|---|---|
| 年額 | $39（約5,900円） | $79（約11,900円） | $149（約22,400円） |
| 買い切り | $79（約11,900円） | $159（約23,900円） | $299（約44,900円） |

- 14日間無料で試せます（カードの登録不要）。14日が過ぎても料金はかからず、発行済みの帳票と保存した設定は残ります。
- 購入から14日以内なら、理由を問わず全額返金します。
- 年額は1年ごとに自動で更新されます。更新を止めたあとも、そのとき入っている版の Pro の機能はそのまま使い続けられ、止まるのは新しい版とサポートだけです。買い切りは、追加の支払いなしで新しい版も受け取れます。
- 円は1ドル＝150円で計算した目安です。実際の請求額はカード会社のレートで決まります。

## 入手先

- 無料版：[WordPress.org（日本語）](https://ja.wordpress.org/plugins/tystudio-japanese-tax-and-store-records/)
- Pro：[紹介ページ](https://tystudio-jp.github.io/shohizei-navi/)の「14日間 無料で試す」または「価格」から

## 必要なもの

- WordPress 6.5 以降、PHP 8.1 以降
- 無料版の TY 消費税ナビ（有効にしたまま Pro を追加します）と WooCommerce

## データと注意書き

- 無料版は外部サービスと通信しません。Pro が外部と通信するのは、ライセンス確認のための Freemius と、複数店舗機能で店舗自身が登録した接続先だけです。銀行明細のファイルは外部へ送りません。
- Pro の販売・決済は、ソフトウェア販売代行の Freemius, Inc.（米国）が販売元として行います。購入画面と領収書は英語です。
- 画面写真の店舗・注文・明細・データはすべて架空のものです。
- WordPress は WordPress Foundation の、WooCommerce は Automattic の商標です。弥生会計、freee 会計、マネーフォワード クラウド会計、B2 クラウド、e飛伝、ゆうプリR、クリックポストは、それぞれの会社の商標または登録商標です。

制作：[TYStudio](https://tystudio-jp.github.io/)
