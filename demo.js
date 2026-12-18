(function () {
  'use strict';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function yen(n) {
    return Math.round(n).toLocaleString('ja-JP') + '円';
  }

  function roundBy(val, mode) {
    if (mode === 'ceil') return Math.ceil(val);
    if (mode === 'round') return Math.round(val);
    return Math.floor(val);
  }

  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function downloadText(filename, content, mime) {
    var blob = new Blob(['\uFEFF' + content], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 600);
  }

  /* Deterministic non-crypto demo digest + Web Crypto SHA-256 when available */
  function demoHashSync(text) {
    var h1 = 0x811c9dc5, h2 = 0x9e3779b9;
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
    }
    var seg = (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).repeat(4);
    return seg.slice(0, 64);
  }

  /* =========================================================================
   * 1. HERO 4-TAB CONSOLE
   * ========================================================================= */
  function initHeroStage() {
    var root = document.getElementById('hero-stage');
    if (!root) return;
    var tabs = root.querySelectorAll('[data-hero-tab]');
    var panels = root.querySelectorAll('[data-hero-panel]');
    function show(key) {
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-hero-tab') === key;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      panels.forEach(function (p) {
        p.hidden = p.getAttribute('data-hero-panel') !== key;
      });
    }
    tabs.forEach(function (t) {
      t.addEventListener('click', function () { show(t.getAttribute('data-hero-tab')); });
    });
    show('auto');
  }

  /* =========================================================================
   * 2. 10-SECOND QUALIFIED INVOICE & SELF-RECEIPT LIVE STUDIO
   * ========================================================================= */
  function initInvoiceStudio() {
    var root = document.getElementById('invoice-studio');
    if (!root) return;

    var docType = 'invoice'; // invoice | self | delivery
    var selfIssuedCount = 0;
    var lockedBuyer = '';
    var lockedNote = '';

    var shopInput = document.getElementById('st-shop');
    var regInput = document.getElementById('st-reg');
    var buyerInput = document.getElementById('st-buyer');
    var noteInput = document.getElementById('st-note');
    var roundSel = document.getElementById('st-round');
    var lineColor = document.getElementById('st-color');
    var alignSel = document.getElementById('st-align');
    var padSel = document.getElementById('st-pad');
    var orderSel = document.getElementById('st-order');
    var showLogo = document.getElementById('st-logo');
    var showSeal = document.getElementById('st-seal');
    var qtyTea = document.getElementById('st-qty-tea');
    var qtySweets = document.getElementById('st-qty-sweets');
    var qtyBag = document.getElementById('st-qty-bag');
    var qtyShip = document.getElementById('st-qty-ship');

    var paperEl = document.getElementById('doc-paper');
    var selfBar = document.getElementById('self-lock-bar');
    var selfStatus = document.getElementById('self-lock-status');
    var selfIssueBtn = document.getElementById('self-issue-btn');
    var selfResetBtn = document.getElementById('self-reset-btn');
    var dlHtmlBtn = document.getElementById('doc-dl-html');
    var typeBtns = root.querySelectorAll('[data-doc-type]');

    var CATALOG = [
      { id: 'tea', name: '煎茶 100g（※軽減税率対象）', unit: 1000, rate: 8, el: qtyTea },
      { id: 'sweets', name: '季節の焼き菓子セット（※軽減税率対象）', unit: 1500, rate: 8, el: qtySweets },
      { id: 'bag', name: '帆布トートバッグ', unit: 2400, rate: 10, el: qtyBag },
      { id: 'ship', name: '配送料（宅配便）', unit: 600, rate: 10, el: qtyShip }
    ];

    function calcData() {
      var rMode = roundSel.value;
      var lines = [];
      var base8 = 0, base10 = 0;
      CATALOG.forEach(function (item) {
        var q = Math.max(0, Math.min(99, parseInt(item.el.value, 10) || 0));
        if (q <= 0) return;
        var sub = item.unit * q;
        if (item.rate === 8) base8 += sub;
        else base10 += sub;
        lines.push({ name: item.name, unit: item.unit, qty: q, rate: item.rate, sub: sub });
      });
      var tax8 = roundBy(base8 * 0.08, rMode);
      var tax10 = roundBy(base10 * 0.10, rMode);
      var gross8 = base8 + tax8;
      var gross10 = base10 + tax10;
      var grand = gross8 + gross10;
      return { lines: lines, base8: base8, tax8: tax8, gross8: gross8, base10: base10, tax10: tax10, gross10: gross10, grand: grand };
    }

    function renderDoc() {
      var d = calcData();
      var shop = shopInput.value.trim() || 'サンプル雑貨店';
      var reg = regInput.value.trim() || 'T1234567890123';
      var isLocked = (docType === 'self' && selfIssuedCount >= 1);
      var buyer = isLocked ? lockedBuyer : (buyerInput.value.trim() || '見本商事 株式会社');
      var note = isLocked ? lockedNote : (noteInput.value.trim() || 'お品代として');

      buyerInput.disabled = isLocked;
      noteInput.disabled = isLocked;
      selfBar.hidden = (docType !== 'self');

      if (docType === 'self') {
        if (selfIssuedCount === 0) {
          selfStatus.textContent = '初回発行前：購入者が任意の宛名・但し書きを入力できます（初回発行後に固定されます）。';
          selfIssueBtn.textContent = '初回発行して宛名を固定する';
        } else {
          selfStatus.textContent = '初回発行済み（計 ' + selfIssuedCount + ' 回目）：宛名「' + lockedBuyer + '」・但し書き「' + lockedNote + '」が注文に固定されました。2回目以降は「再発行」と表示されます。';
          selfIssueBtn.textContent = 'もう1回印刷する（再発行デモ）';
        }
      }

      var titleMap = { invoice: '適格請求書', self: '領収書', delivery: '納品書' };
      var docNoMap = { invoice: 'INV-202612-0042', self: 'RCP-202612-0042', delivery: 'DLV-202612-0042' };

      paperEl.style.setProperty('--doc-line', lineColor.value);
      paperEl.className = 'doc-paper' + (padSel.value === 'compact' ? ' is-compact' : (padSel.value === 'relaxed' ? ' is-relaxed' : ''));

      var sealChars = shop.replace(/\s+/g, '').slice(0, 6);
      var sealText = (sealChars.slice(0, 3) + '<br>' + (sealChars.slice(3, 6) || '之印'));

      var tableHtml = '<table class="doc-table"><thead><tr><th>品名</th><th class="num">数量</th><th class="num">税抜単価</th><th class="num">税率</th><th class="num">税抜金額</th></tr></thead><tbody>' +
        (d.lines.length ? d.lines.map(function (ln) {
          return '<tr><td>' + esc(ln.name) + '</td><td class="num">' + ln.qty + '</td><td class="num">' + yen(ln.unit) + '</td><td class="num">' + ln.rate + '%' + (ln.rate === 8 ? ' ※' : '') + '</td><td class="num">' + yen(ln.sub) + '</td></tr>';
        }).join('') : '<tr><td colspan="5" style="text-align:center;color:#64748b">数量を1以上にすると明細が表示されます</td></tr>') +
        '</tbody></table>';

      var taxHtml = '<div class="doc-tax-box">' +
        '<div><div class="doc-tax-line"><span>10%対象（税抜 ' + yen(d.base10) + '）</span><b>消費税 ' + yen(d.tax10) + '</b></div>' +
        '<div class="doc-tax-line"><span>10%対象 税込小計</span><span>' + yen(d.gross10) + '</span></div></div>' +
        '<div><div class="doc-tax-line"><span>8%軽減対象 ※（税抜 ' + yen(d.base8) + '）</span><b>消費税 ' + yen(d.tax8) + '</b></div>' +
        '<div class="doc-tax-line"><span>8%軽減対象 税込小計</span><span>' + yen(d.gross8) + '</span></div></div>' +
        '</div>';

      var summaryFirst = (orderSel.value === 'total_first');
      var bodyBlocks = summaryFirst ? (taxHtml + '<div style="height:10px"></div>' + tableHtml) : (tableHtml + taxHtml);

      var reissueHtml = (docType === 'self' && selfIssuedCount >= 2)
        ? '<span class="doc-reissue">再発行（' + selfIssuedCount + '回目）</span>'
        : '<span class="doc-reissue" hidden></span>';

      var digestSrc = [docNoMap[docType], shop, reg, buyer, d.grand, d.tax10, d.tax8, selfIssuedCount].join('|');
      var digest = demoHashSync(digestSrc);

      paperEl.innerHTML =
        '<div class="doc-title-wrap' + (alignSel.value === 'center' ? ' is-center' : '') + '">' +
          '<h4 class="doc-title">' + titleMap[docType] + '</h4>' + reissueHtml +
        '</div>' +
        '<div class="doc-meta-grid">' +
          '<div class="doc-buyer">' +
            '<div class="buyer-name">' + esc(buyer) + ' 御中</div>' +
            '<div>注文番号：#42 ／ 取引年月日：2026年12月18日</div>' +
            (docType === 'self' ? '<div>但し：<b>' + esc(note) + '</b>（上記正に領収いたしました）</div>' : '<div>下記のとおりご請求申し上げます（軽減税率対象は ※ 印）。</div>') +
          '</div>' +
          '<div class="doc-seller">' +
            (showLogo.checked ? '<div class="doc-logo-badge">■ ' + esc(shop) + '</div>' : '') +
            '<b>' + esc(shop) + '</b>' +
            '<div>登録番号：' + esc(reg) + '</div>' +
            '<div>書類番号：' + docNoMap[docType] + '</div>' +
            '<div>発行日：2026年12月18日</div>' +
            '<div class="doc-seal"' + (showSeal.checked ? '' : ' hidden') + '>' + sealText + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="doc-total-banner"><span>税込合計金額（10%・8%合算）</span><strong>' + yen(d.grand) + '</strong></div>' +
        bodyBlocks +
        '<div class="doc-hash"><span>※ ブラウザ上の体験見本（外部送信なし）</span><span>SHA-256（索引イメージ）: ' + digest.slice(0, 20) + '…</span></div>';
    }

    typeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        docType = btn.getAttribute('data-doc-type');
        typeBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        renderDoc();
      });
    });

    selfIssueBtn.addEventListener('click', function () {
      if (selfIssuedCount === 0) {
        lockedBuyer = buyerInput.value.trim() || '見本商事 株式会社';
        lockedNote = noteInput.value.trim() || 'お品代として';
      }
      selfIssuedCount++;
      renderDoc();
    });

    selfResetBtn.addEventListener('click', function () {
      selfIssuedCount = 0;
      lockedBuyer = '';
      lockedNote = '';
      renderDoc();
    });

    [shopInput, regInput, buyerInput, noteInput, roundSel, lineColor, alignSel, padSel, orderSel, showLogo, showSeal, qtyTea, qtySweets, qtyBag, qtyShip].forEach(function (el) {
      el.addEventListener('input', renderDoc);
      el.addEventListener('change', renderDoc);
    });

    dlHtmlBtn.addEventListener('click', function () {
      var htmlDoc = '<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>帳票プレビュー（体験見本）</title>' +
        '<style>body{font-family:"Hiragino Sans","Yu Gothic UI",sans-serif;max-width:820px;margin:24px auto;padding:0 16px;color:#111827}' +
        '.doc-paper{border:1px solid #cbd5e1;padding:28px;border-radius:8px;--doc-line:' + lineColor.value + ';--doc-pad:9px}' +
        '.doc-title-wrap{border-bottom:3px solid var(--doc-line);padding-bottom:8px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center}' +
        '.doc-title{font-size:22px;margin:0;letter-spacing:.12em}.doc-reissue{color:#b91c1c;border:2px solid #b91c1c;padding:2px 8px;font-weight:700;font-size:12px}' +
        '.doc-meta-grid{display:grid;grid-template-columns:1.15fr 1fr;gap:14px;margin-bottom:14px;font-size:13px}.buyer-name{font-size:17px;font-weight:700;border-bottom:1px solid #94a3b8;padding-bottom:3px;margin-bottom:6px}' +
        '.doc-seller{position:relative;padding-right:64px}.doc-seal{position:absolute;right:0;top:14px;width:54px;height:54px;border:2px solid #c22b2b;color:#c22b2b;display:grid;place-items:center;font-weight:700;font-size:11px;text-align:center}' +
        '.doc-total-banner{background:#f1f5f9;border-left:4px solid var(--doc-line);padding:10px 14px;display:flex;justify-content:space-between;align-items:baseline;margin-bottom:14px}' +
        'table{width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:12px}th,td{border:1px solid #cbd5e1;padding:8px}th{background:#f8fafc;text-align:left}.num{text-align:right}' +
        '.doc-tax-box{display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#f8fafc;border:1px solid #cbd5e1;padding:10px;font-size:12px}.doc-tax-line{display:flex;justify-content:space-between}' +
        '.doc-hash{margin-top:12px;border-top:1px dashed #cbd5e1;padding-top:8px;font-size:11px;color:#64748b;display:flex;justify-content:space-between}</style></head><body>' +
        '<div class="doc-paper">' + paperEl.innerHTML + '</div></body></html>';
      downloadText('ty-shohizei-sample-document.html', htmlDoc, 'text/html;charset=utf-8');
    });

    renderDoc();
  }

  /* =========================================================================
   * 3. 6-SURFACE LIVE OPS SIMULATOR (ORDER -> INVOICE / SHIPPING / REMINDER / SELF / JOURNAL / ARCHIVE)
   * ========================================================================= */
  function initOpsSimulator() {
    var root = document.getElementById('ops-sim');
    if (!root) return;

    var SCENARIOS = {
      bacs: {
        label: '銀行振込（入金待ち → 照合で入金済み）',
        orderId: '#42',
        customer: '山田 花子（ヤマダ ハナコ）',
        pay: '銀行振込（先払い）',
        total: 3300,
        steps: ['入金待ち（保留中）', '入金済み（処理中）', '完了（出荷済み）'],
        step: 0,
        items: [{ sku: 'TY-DEMO-TEA', name: '煎茶 100g（8%）', qty: 3, rate: 8, sub: 3056, tax: 244 }],
        pref: '東京都千代田区見本1-2-3',
        zip: '100-0001',
        tel: '03-0000-0042',
        delivDate: '2026-12-21',
        delivSlot: '午前中',
        cod: false,
        overdueDays: 0
      },
      card: {
        label: 'クレジットカード（10%＋8% 軽減税率混在）',
        orderId: '#46',
        customer: '架空 健太（カクウ ケンタ）',
        pay: 'クレジットカード',
        total: 5520,
        steps: ['入金済み（処理中）', '完了（出荷済み）'],
        step: 0,
        items: [
          { sku: 'TY-DEMO-SWEETS', name: '季節の焼き菓子セット（8%）', qty: 2, rate: 8, sub: 2667, tax: 213 },
          { sku: 'TY-DEMO-BAG', name: '帆布トートバッグ（10%）', qty: 1, rate: 10, sub: 2400, tax: 240 }
        ],
        pref: '大阪府見本市中央2-4-6',
        zip: '540-0001',
        tel: '06-0000-0046',
        delivDate: '2026-12-22',
        delivSlot: '14:00-16:00',
        cod: false,
        overdueDays: 0
      },
      cod: {
        label: '代金引換（後払い：領収書の自動発行ガード）',
        orderId: '#47',
        customer: '見本 太郎（ミホン タロウ）',
        pay: '代金引換（後払い・コレクト 5,460円）',
        total: 5460,
        steps: ['処理中（出荷待ち・代金未回収）', '完了（配達・代金回収後）'],
        step: 0,
        items: [
          { sku: 'TY-DEMO-TEA', name: '煎茶 100g（8%）', qty: 2, rate: 8, sub: 2000, tax: 160 },
          { sku: 'TY-DEMO-BAG', name: '帆布トートバッグ（10%）', qty: 1, rate: 10, sub: 3000, tax: 300 }
        ],
        pref: '愛知県見本市栄3-5-7',
        zip: '460-0001',
        tel: '052-0000-0047',
        delivDate: '2026-12-20',
        delivSlot: '14:00-16:00',
        cod: true,
        overdueDays: 0
      },
      overdue: {
        label: '銀行振込 7日経過（自動催促＋期限超過）',
        orderId: '#38',
        customer: '例示 次郎（レイジ ジロウ）',
        pay: '銀行振込（未入金・経過 7 日）',
        total: 4400,
        steps: ['未入金 3日経過（1回目催促）', '未入金 7日経過（2回目催促＋期限超過）', '確認チェック付き一括キャンセル'],
        step: 1,
        items: [{ sku: 'TY-DEMO-BAG', name: '帆布トートバッグ（10%）', qty: 1, rate: 10, sub: 4000, tax: 400 }],
        pref: '福岡県見本市博多4-8-9',
        zip: '812-0001',
        tel: '092-0000-0038',
        delivDate: '指定なし',
        delivSlot: '指定なし',
        cod: false,
        overdueDays: 7
      }
    };

    var curKey = 'bacs';
    var curCarrier = 'yamato';
    var curAcct = 'yayoi';
    var badTaxDemo = false;

    var sceneBtns = root.querySelectorAll('[data-ops-scene]');
    var carrierBtns = root.querySelectorAll('[data-ops-carrier]');
    var acctBtns = root.querySelectorAll('[data-ops-acct]');
    var stepBtn = document.getElementById('ops-step-btn');
    var badTaxToggle = document.getElementById('ops-bad-tax');
    var dlCsvBtn = document.getElementById('ops-dl-csv');

    var statusPill = document.getElementById('ops-status-pill');
    var autoBadge = document.getElementById('ops-auto-badge');
    var autoBody = document.getElementById('ops-auto-body');
    var shipPre = document.getElementById('ops-ship-pre');
    var pickBody = document.getElementById('ops-pick-body');
    var remBadge = document.getElementById('ops-rem-badge');
    var remMail = document.getElementById('ops-rem-mail');
    var selfBadge = document.getElementById('ops-self-badge');
    var selfBody = document.getElementById('ops-self-body');
    var acctBadge = document.getElementById('ops-acct-badge');
    var acctPre = document.getElementById('ops-acct-pre');
    var archPre = document.getElementById('ops-arch-pre');
    var cards = root.querySelectorAll('.ops-card');

    function pulse() {
      cards.forEach(function (c) { c.classList.remove('is-pulse'); });
      void root.offsetWidth;
      cards.forEach(function (c) { c.classList.add('is-pulse'); });
      setTimeout(function () { cards.forEach(function (c) { c.classList.remove('is-pulse'); }); }, 520);
    }

    function buildCarrierCsv(sc) {
      var nm = sc.customer.split('（')[0];
      var kana = (sc.customer.split('（')[1] || '').replace('）', '');
      var slotMapYamato = { '午前中': '0812', '14:00-16:00': '1416', '指定なし': '' };
      if (curCarrier === 'yamato') {
        return [
          ['お客様管理番号', '送り状種類', 'お届け先郵便番号', 'お届け先住所', 'お届け先名', 'お届け先名略称カナ', '配達指定日', '配達時間帯', 'コレクト代金引換額(税込)'],
          [sc.orderId, sc.cod ? '2（コレクト）' : '0（発払い）', sc.zip, sc.pref, nm, kana, sc.delivDate, slotMapYamato[sc.delivSlot] || '', sc.cod ? sc.total : '']
        ].map(function (r) { return r.map(csvCell).join(','); }).join('\n');
      }
      if (curCarrier === 'sagawa') {
        return [
          ['お客様管理番号', 'お届け先郵便番号', 'お届け先住所1', 'お届け先名称1', '配達指定日', '配達指定時間帯', '代引金額'],
          [sc.orderId, sc.zip, sc.pref, nm, sc.delivDate, sc.delivSlot, sc.cod ? sc.total : 0]
        ].map(function (r) { return r.map(csvCell).join(','); }).join('\n');
      }
      if (curCarrier === 'yupri') {
        return [
          ['お客様側管理番号', 'お届け先郵便番号', 'お届け先住所1', 'お届け先名称1', 'お届け先カナ', '配達希望日', '配達希望時間帯', '引換金額'],
          [sc.orderId, sc.zip, sc.pref, nm, kana, sc.delivDate, sc.delivSlot, sc.cod ? sc.total : '']
        ].map(function (r) { return r.map(csvCell).join(','); }).join('\n');
      }
      return [
        ['お届け先郵便番号', 'お届け先氏名', 'お届け先敬称', 'お届け先住所1行目', '内容品'],
        [sc.zip, nm, '様', sc.pref, sc.items.map(function (x) { return x.name; }).join('／')]
      ].map(function (r) { return r.map(csvCell).join(','); }).join('\n');
    }

    function render() {
      var sc = SCENARIOS[curKey];
      var stText = sc.steps[sc.step];
      statusPill.textContent = sc.orderId + ' ' + sc.customer + ' ｜ ' + sc.pay + ' ｜ 状態：' + stText;

      var isPaid = (curKey === 'bacs' && sc.step >= 1) || (curKey === 'card') || (curKey === 'cod' && sc.step >= 1);
      var isDone = (curKey === 'bacs' && sc.step === 2) || (curKey === 'card' && sc.step === 1) || (curKey === 'cod' && sc.step === 1);
      var isCancelled = (curKey === 'overdue' && sc.step === 2);

      // 1. Auto-issue panel
      if (curKey === 'cod') {
        if (sc.step === 0) {
          autoBadge.className = 'ops-badge guard';
          autoBadge.textContent = '領収書は自動停止（安全ガード）';
          autoBody.innerHTML = '<b>代金引換（後払い）のため領収書を自動発行しません。</b><br>WooCommerce は代金回収前に「処理中」になるため、誤って未回収の領収書が出ないよう初期設定で保護しています。代金回収後、「注文の帳票」画面から発行します。';
        } else {
          autoBadge.className = 'ops-badge ok';
          autoBadge.textContent = '納品書を自動発行（領収書は手動）';
          autoBody.innerHTML = '完了時に<b>納品書</b>を自動発行。領収書は代金回収を確認のうえ「注文の帳票」から発行する運用です。';
        }
      } else if (curKey === 'overdue') {
        autoBadge.className = 'ops-badge warn';
        autoBadge.textContent = isCancelled ? 'キャンセル済み（発行なし）' : '入金待ち請求書のみ';
        autoBody.innerHTML = isCancelled
          ? '担当者が確認チェックを入れて一括キャンセル済み。WooCommerce の在庫が自動で戻りました。'
          : '振込先入りの<b>適格請求書</b>を発行済み。入金が確認されるまで領収書は自動発行しません。';
      } else if (curKey === 'bacs' && sc.step === 0) {
        autoBadge.className = 'ops-badge warn';
        autoBadge.textContent = '適格請求書（振込先つき）発行';
        autoBody.innerHTML = '入金待ちで<b>お支払いのご案内付き適格請求書</b>を自動発行。入金照合で「入金済み」に進むと、案内を外した適格請求書を再発行＋領収書も自動発行します。';
      } else {
        autoBadge.className = 'ops-badge ok';
        autoBadge.textContent = isDone ? '請求書・領収書・納品書 発行済' : '適格請求書・領収書 自動発行済';
        autoBody.innerHTML = (isDone ? '完了ステータスになり<b>納品書</b>も自動発行されました。' : '入金済みになり<b>適格請求書・領収書</b>を自動発行しました。') + '<br>担当スタッフ名義・SHA-256 署名付きで控えを保存。';
      }

      // 2. Shipping CSV & Picking
      shipPre.textContent = buildCarrierCsv(sc);
      pickBody.innerHTML = sc.items.map(function (it) {
        return '<tr><td><code>' + esc(it.sku) + '</code></td><td>' + esc(it.name) + '</td><td style="text-align:right;font-weight:800">' + it.qty + '</td></tr>';
      }).join('');

      // 3. Reminder panel
      if (curKey === 'overdue') {
        if (isCancelled) {
          remBadge.className = 'ops-badge ok';
          remBadge.textContent = '確認チェック付き一括キャンセル済';
          remMail.textContent = '【管理ログ】期限超過（7日経過）を確認チェックの上キャンセル実行。\n・在庫戻し：実行済み\n・担当者の確認なしでの自動キャンセルは行いません。';
        } else {
          remBadge.className = 'ops-badge guard';
          remBadge.textContent = sc.step === 0 ? '1回目催促（経過3日）' : '2回目催促＋期限超過表示';
          remMail.textContent = '件名：【ご入金のお願い】ご注文 ' + sc.orderId + ' のお支払いについて\n\n' + sc.customer.split('（')[0] + ' 様\nご注文金額：' + yen(sc.total) + '\n\n▼ 注文に保存されたお支払いのご案内（{payment_instructions} 自動差込）\n見本銀行 本店 普通 0001234 カ）サンプルザッカテン';
        }
      } else if (curKey === 'bacs' && sc.step === 0) {
        remBadge.className = 'ops-badge warn';
        remBadge.textContent = '未入金監視中（経過0日）';
        remMail.textContent = '入金待ち（保留中）として監視中。設定した経過日数（例：3日後・7日後）に達すると、注文ごとの振込先を自動差込して催促メールを送信します。';
      } else {
        remBadge.className = 'ops-badge ok';
        remBadge.textContent = '催促対象外（送信しない）';
        remMail.textContent = 'すでに入金日が記録されている注文・または対象外の決済方法のため、催促メールは自動スキップされます。';
      }

      // 4. Buyer Self-Receipt
      if (curKey === 'cod') {
        selfBadge.className = 'ops-badge guard';
        selfBadge.textContent = '代引きのため対象外（初期設定）';
        selfBody.innerHTML = '初期設定で <code>代金引換 (cod)</code> はセルフ領収書の対象外。受け取り前の領収書発行を防ぎます。';
      } else if (isPaid) {
        selfBadge.className = 'ops-badge ok';
        selfBadge.textContent = 'マイアカウントで発行可能';
        selfBody.innerHTML = '購入者が任意の法人名・但し書きで発行可能。初回確定後に固定され、2回目以降は<b>「再発行（2回目）」</b>と自動表示されます。';
      } else {
        selfBadge.className = 'ops-badge warn';
        selfBadge.textContent = '入金待ちのため非表示';
        selfBody.innerHTML = '未入金・キャンセル注文にはセルフ領収書ボタンを表示しません。入金確認後に自動で表示されます。';
      }

      // 5. Accounting Journal CSV + 5% Misimport Guard
      if (badTaxDemo) {
        acctBadge.className = 'ops-badge guard';
        acctBadge.textContent = '出力停止（5%誤取込ガード発動）';
        acctPre.textContent = '【エラー】税区分に税率（10% / 8%）が含まれていません。\n理由：弥生会計・freee会計は税率のない税区分を\n「税率 5%」として取り込む仕様のため、CSV出力を自動停止しました。\n→「課税売上10%」「課税売上軽減8%」を選んで再出力してください。';
      } else if (isCancelled || (curKey === 'bacs' && sc.step === 0)) {
        acctBadge.className = 'ops-badge warn';
        acctBadge.textContent = '入金前のため当月売上対象外';
        acctPre.textContent = '# 入金日が記録された注文のみ仕訳対象になります。\n# 上の「次の状態へ進める」で入金済みにすると仕訳CSVが生成されます。';
      } else {
        acctBadge.className = 'ops-badge ok';
        acctBadge.textContent = curAcct === 'yayoi' ? '弥生会計 25項目形式' : (curAcct === 'freee' ? 'freee 会計 CSV' : 'マネーフォワード（弥生形式）');
        var rows = [];
        var tax10 = sc.items.filter(function (x) { return x.rate === 10; });
        var tax8 = sc.items.filter(function (x) { return x.rate === 8; });
        if (curAcct === 'freee') {
          rows.push('収支区分,管理番号,発生日,勘定科目,税区分,金額,税計算区分,備考');
          if (tax10.length) {
            var g10 = tax10.reduce(function (a, b) { return a + b.sub + b.tax; }, 0);
            rows.push('収入,101,2026/12/31,売上高,課税売上10%,' + g10 + ',内税,WooCommerce 2026年12月売上(10%)');
          }
          if (tax8.length) {
            var g8 = tax8.reduce(function (a, b) { return a + b.sub + b.tax; }, 0);
            rows.push('収入,102,2026/12/31,売上高,課税売上8%(軽),' + g8 + ',内税,WooCommerce 2026年12月売上(8%)');
          }
        } else {
          rows.push('識別フラグ,伝票No,決算,取引日付,借方勘定科目,借方税区分,借方金額,貸方勘定科目,貸方税区分,貸方金額,摘要');
          if (tax10.length) {
            var y10 = tax10.reduce(function (a, b) { return a + b.sub + b.tax; }, 0);
            rows.push('2000,,NO,2026/12/31,売掛金,対象外,' + y10 + ',売上高,課税売上10%,' + y10 + ',WooCommerce 2026年12月売上(10%)');
          }
          if (tax8.length) {
            var y8 = tax8.reduce(function (a, b) { return a + b.sub + b.tax; }, 0);
            rows.push('2000,,NO,2026/12/31,売掛金,対象外,' + y8 + ',売上高,課税売上軽減8%,' + y8 + ',WooCommerce 2026年12月売上(軽減8%)');
          }
        }
        acctPre.textContent = rows.join('\n');
      }

      // 6. Monthly Materials & Archive Index
      var dHash = demoHashSync(sc.orderId + '|' + sc.total + '|' + stText).slice(0, 16);
      archPre.textContent =
        'shohizei-monthly-2026-12.zip\n' +
        '├─ 00_readme.txt（同梱物一覧・数え方の基準）\n' +
        '├─ 01_tax-summary-2026-12.csv（税率別売上・返金）\n' +
        '├─ 02_checks-needed.csv（確認が必要な点）\n' +
        '├─ 03_issued-documents.csv（索引＋SHA-256: ' + dHash + '…）\n' +
        '├─ 04_unpaid-orders.csv（入金待ち一覧）\n' +
        '└─ 05_journal-' + curAcct + '-2026-12.csv';
    }

    sceneBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        curKey = b.getAttribute('data-ops-scene');
        sceneBtns.forEach(function (x) { x.classList.toggle('is-active', x === b); });
        render(); pulse();
      });
    });

    stepBtn.addEventListener('click', function () {
      var sc = SCENARIOS[curKey];
      sc.step = (sc.step + 1) % sc.steps.length;
      render(); pulse();
    });

    carrierBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        curCarrier = b.getAttribute('data-ops-carrier');
        carrierBtns.forEach(function (x) { x.classList.toggle('is-active', x === b); });
        render();
      });
    });

    acctBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        curAcct = b.getAttribute('data-ops-acct');
        acctBtns.forEach(function (x) { x.classList.toggle('is-active', x === b); });
        render();
      });
    });

    badTaxToggle.addEventListener('change', function () {
      badTaxDemo = badTaxToggle.checked;
      render();
    });

    dlCsvBtn.addEventListener('click', function () {
      var sc = SCENARIOS[curKey];
      downloadText('sample-shipping-' + curCarrier + '.csv', buildCarrierCsv(sc), 'text/csv;charset=utf-8');
    });

    render();
  }

  /* =========================================================================
   * 4. INTERACTIVE BANK DEPOSIT MATCHING PLAYGROUND
   * ========================================================================= */
  function initBankMatcher() {
    var root = document.getElementById('bank-sim');
    if (!root) return;

    var initialRows = [
      {
        id: 'row2',
        bankLine: '2行目：2026年12月3日 ／ 3,300円 ／ ﾔﾏﾀﾞ ﾊﾅｺ',
        tag: '完全一致（初期選択 ON）',
        tagCls: 'ok',
        candidate: '注文 #42：山田 花子（ヤマダ ハナコ） 3,300円・保留中',
        reason: '名前と金額が一致（候補1件のみのため自動選択）',
        selected: true,
        approved: false
      },
      {
        id: 'row3',
        bankLine: '3行目：2026年12月3日 ／ 4,840円 ／ ｻﾄｳ ﾀﾛｳ',
        tag: '差額 −440円（初期選択 OFF）',
        tagCls: 'warn',
        candidate: '注文 #43：佐藤 太郎（サトウ タロウ） 5,280円・保留中',
        reason: '名前が一致。入金額が 440円少ない（振込手数料差引などの可能性）→ 店舗が判断して選択',
        selected: false,
        approved: false
      },
      {
        id: 'row5',
        bankLine: '5行目：R8.12.04（令和和暦を自動読取）／ 4,400円 ／ ｵｶﾀﾞ ﾐｷ',
        tag: '和暦＋完全一致（初期選択 ON）',
        tagCls: 'ok',
        candidate: '注文 #40：岡田 ミキ（オカダ ミキ） 4,400円・保留中',
        reason: '和暦（令和8年＝2026年）を解釈し、名前と金額が一致',
        selected: true,
        approved: false
      },
      {
        id: 'row6',
        bankLine: '6行目：2026年12月5日 ／ 3,564円 ／ ｽｽﾞｷ ｲﾁﾛｳ',
        tag: '複数注文まとめ払い一致（初期選択 ON）',
        tagCls: 'ok',
        candidate: '注文 #44（1,080円）＋ 注文 #45（2,484円）＝ 合計 3,564円・鈴木 一郎',
        reason: '同一購入者の保留中注文の組み合わせ合計が完全一致',
        selected: true,
        approved: false
      }
    ];

    var rows = JSON.parse(JSON.stringify(initialRows));
    var listEl = document.getElementById('bank-rows');
    var summaryEl = document.getElementById('bank-summary-text');
    var logEl = document.getElementById('bank-log');
    var approveBtn = document.getElementById('bank-approve-btn');
    var dupBtn = document.getElementById('bank-dup-btn');
    var resetBtn = document.getElementById('bank-reset-btn');
    var logs = ['[待機中] CSV 読込済み（入金4件・出金1件除外）。内容を確認して「承認」を押すとシミュレーションできます。'];

    function render() {
      var selCount = rows.filter(function (r) { return r.selected && !r.approved; }).length;
      var appCount = rows.filter(function (r) { return r.approved; }).length;
      summaryEl.textContent = '入金候補 4件 ｜ 今回承認する選択：' + selCount + '件 ｜ 承認済み：' + appCount + '件（自動では入金済みにしません）';

      listEl.innerHTML = rows.map(function (r) {
        return '<div class="bank-row' + (r.approved ? ' is-approved' : '') + '">' +
          '<div class="bank-row-head"><span>' + esc(r.bankLine) + '</span>' +
          '<span class="ops-badge ' + (r.approved ? 'ok' : r.tagCls) + '">' + (r.approved ? '✓ 入金済み承認完了' : r.tag) + '</span></div>' +
          (r.approved
            ? '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;font-size:13.5px">' +
              '<span><b>' + esc(r.candidate) + '</b> を入金済みにし、非公開の注文メモへ記録しました。</span>' +
              '<button type="button" class="btn btn-sub btn-xs" data-bank-undo="' + r.id + '">承認を取り消す</button></div>'
            : '<label class="bank-radio' + (!r.selected ? ' is-picked' : '') + '"><input type="radio" name="bk_' + r.id + '" value="skip"' + (!r.selected ? ' checked' : '') + ' data-bank-pick="' + r.id + '"><span>この入金は照合しない</span></label>' +
              '<label class="bank-radio' + (r.selected ? ' is-picked' : '') + '"><input type="radio" name="bk_' + r.id + '" value="match"' + (r.selected ? ' checked' : '') + ' data-bank-pick="' + r.id + '"><span><b>' + esc(r.candidate) + '</b><br><small style="color:#4b5b6b">' + esc(r.reason) + '</small></span></label>'
          ) +
          '</div>';
      }).join('');

      listEl.querySelectorAll('input[data-bank-pick]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          var id = inp.getAttribute('data-bank-pick');
          var target = rows.find(function (x) { return x.id === id; });
          if (target) target.selected = (inp.value === 'match');
          render();
        });
      });

      listEl.querySelectorAll('button[data-bank-undo]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-bank-undo');
          var target = rows.find(function (x) { return x.id === id; });
          if (target) {
            target.approved = false;
            logs.unshift('[取消] ' + target.candidate + ' を元の「保留中」ステータスへ戻しました（条件を満たす場合のみ取消可能）。');
          }
          render();
        });
      });

      logEl.textContent = logs.slice(0, 4).join('\n');
    }

    approveBtn.addEventListener('click', function () {
      var targets = rows.filter(function (r) { return r.selected && !r.approved; });
      if (!targets.length) {
        logs.unshift('[通知] 新しく承認する候補が選ばれていません。');
      } else {
        targets.forEach(function (t) {
          t.approved = true;
          logs.unshift('[承認] ' + t.candidate + ' → WooCommerce 支払い完了処理＋注文メモ記録');
        });
      }
      render();
    });

    dupBtn.addEventListener('click', function () {
      var anyApp = rows.find(function (r) { return r.approved; });
      if (!anyApp) {
        logs.unshift('[ヒント] 先に上の「選択した入金を承認」を押してから、二重承認テストを試してください。');
      } else {
        logs.unshift('[二重承認ブロック] ' + anyApp.bankLine + ' は日付・金額・依頼人名が既承認データと一致するため拒否しました（別列順CSVでも検知）。');
      }
      render();
    });

    resetBtn.addEventListener('click', function () {
      rows = JSON.parse(JSON.stringify(initialRows));
      logs = ['[リセット] 初期の銀行明細サンプルに戻しました。'];
      render();
    });

    render();
  }

  /* =========================================================================
   * 5. FILTERABLE COMPARISON MATRIX
   * ========================================================================= */
  function initCompareFilter() {
    var root = document.getElementById('compare');
    if (!root) return;
    var btns = root.querySelectorAll('[data-cmp-filter]');
    var rows = root.querySelectorAll('tbody tr[data-cat]');
    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var f = btn.getAttribute('data-cmp-filter');
        btns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        rows.forEach(function (tr) {
          var cats = (tr.getAttribute('data-cat') || '').split(' ');
          tr.classList.toggle('is-hidden', f !== 'all' && cats.indexOf(f) < 0);
        });
      });
    });
  }

  /* =========================================================================
   * 6. 10-SECOND HONEST FIT DIAGNOSIS (RECOMMENDS FREE-ONLY WHEN APPROPRIATE)
   * ========================================================================= */
  function initFitDiagnosis() {
    var root = document.getElementById('fit-diag');
    if (!root) return;
    var checks = root.querySelectorAll('input[type="checkbox"]');
    var sitesSel = document.getElementById('fd-sites');
    var titleEl = document.getElementById('fd-title');
    var descEl = document.getElementById('fd-desc');
    var listEl = document.getElementById('fd-list');
    var ctaEl = document.getElementById('fd-cta');

    var REASONS = {
      auto: '帳票の自動発行・一括発行（入金待ち・入金済み・完了で自動保存、代引き領収書ガード付き）',
      ship: '送り状 CSV（ヤマト B2・佐川 e飛伝III・ゆうプリR・クリックポスト）とピッキング合計一覧',
      rem: '未入金注文の自動催促メール（振込先自動差込）と確認チェック付き一括キャンセル',
      self: '購入者セルフ領収書（宛名・但し書き初回固定＋再発行表示）と帳票アーカイブ ZIP',
      acct: '会計ソフト仕訳 CSV（弥生・freee・マネーフォワード）と月次売上資料 ZIP',
      bank: '銀行明細 CSV の入金照合（手数料差額警告・和暦・まとめ払い検出）',
      multi: '複数店舗の価格・税率表の一括管理と状況レポート（接続先は無料版のみでOK）'
    };

    function update() {
      var picked = [];
      checks.forEach(function (c) { if (c.checked) picked.push(c.value); });
      var sites = sitesSel ? sitesSel.value : '1';
      if (picked.length === 0) {
        titleEl.textContent = 'いまの条件なら「無料版」だけで十分です';
        descEl.textContent = '税額の記録、5種類の帳票発行、月別の売上集計、日本向け購入手続きはすべて無料版にそろっています（件数・期間制限なし）。まずは無料版をお使いください。';
        listEl.innerHTML = '<li>無料版を WordPress 公式ディレクトリからそのまま導入できます</li><li>注文数が増えて手作業が負担になってから、14日お試しの検討で遅くありません</li>';
        ctaEl.textContent = '無料版（WordPress.org）を見る';
        ctaEl.setAttribute('href', 'https://ja.wordpress.org/plugins/tystudio-japanese-tax-and-store-records/');
        return;
      }
      var planTxt = sites === 'unlimited' ? 'サイト数無制限（年額 $149 / 買い切り $299）'
        : (sites === '5' ? '5サイト（年額 $79 / 買い切り $159）' : '1サイト（年額 $39 / 買い切り $79）');
      titleEl.textContent = 'Pro（' + planTxt + '）が合います';
      descEl.textContent = '選ばれた ' + picked.length + ' 項目は Pro で自動化・省力化できます。まずカード登録不要の14日間お試しで、お使いの会計ソフトや送り状ソフトとの相性を確かめてください。';
      listEl.innerHTML = picked.map(function (k) { return '<li>' + esc(REASONS[k]) + '</li>'; }).join('');
      ctaEl.textContent = '14日間 無料で試す（カード不要）';
      ctaEl.setAttribute('href', '#try');
    }

    checks.forEach(function (c) { c.addEventListener('change', update); });
    if (sitesSel) sitesSel.addEventListener('change', update);
    update();
  }

  /* =========================================================================
   * 7. TRANSPARENT MONTHLY TIME-SAVED ROI CALCULATOR
   * ========================================================================= */
  function initRoiCalculator() {
    var root = document.getElementById('roi-calc');
    if (!root) return;
    var ordersIn = document.getElementById('roi-orders');
    var bacsIn = document.getElementById('roi-bacs');
    var sitesIn = document.getElementById('roi-sites');
    var ordersVal = document.getElementById('roi-orders-val');
    var bacsVal = document.getElementById('roi-bacs-val');
    var sitesVal = document.getElementById('roi-sites-val');
    var hoursOut = document.getElementById('roi-hours-out');
    var planOut = document.getElementById('roi-plan-out');
    var breakOut = document.getElementById('roi-break-out');

    function calc() {
      var orders = Number(ordersIn.value);
      var bacs = Number(bacsIn.value);
      var sites = Number(sitesIn.value);
      ordersVal.textContent = orders + ' 件 / 月';
      bacsVal.textContent = bacs + ' 件 / 月';
      sitesVal.textContent = sites >= 6 ? '6サイト以上' : (sites + ' サイト');

      // Conservative transparent estimate per site:
      // ~2 min/order for manual doc issue + shipping transcription + receipt Q&A
      // ~2.5 min/bacs order for bank matching + overdue reminder
      // + 90 min/month for manual accounting journal & monthly archive prep
      var mins = sites * (orders * 2.0 + bacs * 2.5 + 90);
      var hrs = (mins / 60).toFixed(1);
      hoursOut.textContent = '約 ' + hrs + ' 時間 / 月';

      var plan = sites <= 1 ? '1サイト 年額 $39（月約490円）'
        : (sites <= 5 ? '5サイト 年額 $79（月約990円）' : '無制限 年額 $149（月約1,870円）');
      planOut.textContent = plan;
      var lifetimeNote = sites <= 1 ? '買い切り $79（約11,900円・年額ほぼ2年分）'
        : (sites <= 5 ? '買い切り $159（約23,900円）' : '買い切り $299（約44,900円）');
      breakOut.textContent = lifetimeNote;
    }

    [ordersIn, bacsIn, sitesIn].forEach(function (el) { el.addEventListener('input', calc); });
    calc();
  }

  /* =========================================================================
   * 8. INTERACTIVE 6-PIN FREEMIUS CHECKOUT GUIDE
   * ========================================================================= */
  function initCheckoutPins() {
    var root = document.getElementById('flow');
    if (!root) return;
    var pins = root.querySelectorAll('[data-pin]');
    var items = root.querySelectorAll('[data-pin-item]');
    function activate(id) {
      pins.forEach(function (p) { p.classList.toggle('is-active', p.getAttribute('data-pin') === id); });
      items.forEach(function (it) { it.classList.toggle('is-active', it.getAttribute('data-pin-item') === id); });
    }
    pins.forEach(function (p) { p.addEventListener('click', function () { activate(p.getAttribute('data-pin')); }); });
    items.forEach(function (it) { it.addEventListener('click', function () { activate(it.getAttribute('data-pin-item')); }); });
    activate('1');
  }

  /* =========================================================================
   * 9. LIGHTBOX, SCROLL REVEAL & NAV HIGHLIGHT
   * ========================================================================= */
  function initLightbox() {
    var lb = document.createElement('div');
    lb.className = 'lb';
    lb.hidden = true;
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.innerHTML = '<div class="lb-box"><div class="lb-head"><span id="lb-cap"></span><button type="button" class="lb-close">閉じる（Esc）</button></div><div class="lb-body"><img id="lb-img" alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"></div></div>';
    document.body.appendChild(lb);

    var lbImg = document.getElementById('lb-img');
    var lbCap = document.getElementById('lb-cap');
    var closeBtn = lb.querySelector('.lb-close');

    function close() { lb.hidden = true; }
    closeBtn.addEventListener('click', close);
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !lb.hidden) close(); });

    document.querySelectorAll('[data-zoom]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        var src = el.getAttribute('href') || el.getAttribute('src');
        var img = el.tagName === 'IMG' ? el : el.querySelector('img');
        if (!src && img) src = img.getAttribute('src');
        if (!src) return;
        lbImg.src = src;
        lbImg.alt = (img && img.alt) || '';
        lbCap.textContent = (img && img.alt) || '画面写真';
        lb.hidden = false;
      });
    });
  }

  function initScrollReveal() {
    document.documentElement.classList.add('js-ready');
    var els = document.querySelectorAll('[data-reveal]');
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -40px 0px', threshold: 0.02 });
    els.forEach(function (el) { io.observe(el); });
  }

  function initScrollNav() {
    var navLinks = document.querySelectorAll('header .nav a[href^="#"]');
    if (!navLinks.length || !('IntersectionObserver' in window)) return;
    var map = {};
    navLinks.forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      var sec = document.getElementById(id);
      if (sec) map[id] = { a: a, sec: sec };
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && map[en.target.id]) {
          navLinks.forEach(function (x) { x.classList.remove('is-cur'); });
          map[en.target.id].a.classList.add('is-cur');
        }
      });
    }, { rootMargin: '-25% 0px -65% 0px' });
    Object.keys(map).forEach(function (k) { io.observe(map[k].sec); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initHeroStage();
    initInvoiceStudio();
    initOpsSimulator();
    initBankMatcher();
    initCompareFilter();
    initFitDiagnosis();
    initRoiCalculator();
    initCheckoutPins();
    initLightbox();
    initScrollReveal();
    initScrollNav();
  });
})();
