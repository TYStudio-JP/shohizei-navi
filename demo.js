(function () {
  'use strict';
  document.documentElement.classList.add('js-ready');

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function yen(n) {
    var sign = n < 0 ? '−' : '';
    return sign + Math.abs(Math.round(n)).toLocaleString('ja-JP') + '円';
  }

  function roundBy(val, mode) {
    if (mode === 'ceil') return Math.ceil(val);
    if (mode === 'round') return Math.round(val);
    return Math.floor(val);
  }

  function csvCell(v) {
    var s = String(v == null ? '' : v).replace(/\uFF5E/g, '\u301C');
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

  /* Half-width katakana -> Full-width katakana normalizer (for Bank Deposit Matcher) */
  function normalizeKana(str) {
    var s = String(str || '').trim().toUpperCase();
    var map = {
      'ｶﾞ':'ガ','ｷﾞ':'ギ','ｸﾞ':'グ','ｹﾞ':'ゲ','ｺﾞ':'ゴ','ｻﾞ':'ザ','ｼﾞ':'ジ','ｽﾞ':'ズ','ｾﾞ':'ゼ','ｿﾞ':'ゾ',
      'ﾀﾞ':'ダ','ﾁﾞ':'ヂ','ﾂﾞ':'ヅ','ﾃﾞ':'デ','ﾄﾞ':'ド','ﾊﾞ':'バ','ﾋﾞ':'ビ','ﾌﾞ':'ブ','ﾍﾞ':'ベ','ﾎﾞ':'ボ',
      'ﾊﾟ':'パ','ﾋﾟ':'ピ','ﾌﾟ':'プ','ﾍﾟ':'ペ','ﾎﾟ':'ポ','ｳﾞ':'ヴ',
      'ｱ':'ア','ｲ':'イ','ｳ':'ウ','ｴ':'エ','ｵ':'オ','ｶ':'カ','ｷ':'キ','ｸ':'ク','ｹ':'ケ','ｺ':'コ',
      'ｻ':'サ','ｼ':'シ','ｽ':'ス','ｾ':'セ','ｿ':'ソ','ﾀ':'タ','ﾁ':'チ','ﾂ':'ツ','ﾃ':'テ','ﾄ':'ト',
      'ﾅ':'ナ','ﾆ':'ニ','ﾇ':'ヌ','ﾈ':'ネ','ﾉ':'ノ','ﾊ':'ハ','ﾋ':'ヒ','ﾌ':'フ','ﾍ':'ヘ','ﾎ':'ホ',
      'ﾏ':'マ','ﾐ':'ミ','ﾑ':'ム','ﾒ':'メ','ﾓ':'モ','ﾔ':'ヤ','ﾕ':'ユ','ﾖ':'ヨ','ﾗ':'ラ','ﾘ':'リ','ﾙ':'ル','ﾚ':'レ','ﾛ':'ロ',
      'ﾜ':'ワ','ｦ':'ヲ','ﾝ':'ン','ｧ':'ァ','ｨ':'ィ','ｩ':'ゥ','ｪ':'ェ','ｫ':'ォ','ｯ':'ッ','ｬ':'ャ','ｭ':'ュ','ｮ':'ョ','ｰ':'ー'
    };
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var two = s.slice(i, i + 2);
      if (map[two]) { out += map[two]; i++; }
      else if (map[s[i]]) { out += map[s[i]]; }
      else { out += s[i]; }
    }
    // Hiragana -> Katakana & strip spaces
    return out.replace(/[\u3041-\u3096]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) + 0x60);
    }).replace(/[ァィゥェォッャュョ]/g, function (ch) {
      return 'アイウエオツヤユヨ'['ァィゥェォッャュョ'.indexOf(ch)];
    }).replace(/[\s　・\-]/g, '');
  }

  function parseJaDate(input) {
    var s = String(input || '').trim();
    var m = s.match(/^(?:R|令和)\s*(\d{1,2})[./年\-](\d{1,2})[./月\-](\d{1,2})/i);
    if (m) {
      var y = 2018 + parseInt(m[1], 10);
      return { iso: y + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[3]).padStart(2, '0'), wareki: true };
    }
    var m2 = s.match(/^(\d{4})[./年\-](\d{1,2})[./月\-](\d{1,2})/);
    if (m2) {
      return { iso: m2[1] + '-' + String(m2[2]).padStart(2, '0') + '-' + String(m2[3]).padStart(2, '0'), wareki: false };
    }
    return null;
  }

  /* =========================================================================
   * 2. 10-SECOND QUALIFIED INVOICE & 5-DOC STUDIO (CUSTOM LOGO/SEAL + INDEX CSV)
   * ========================================================================= */
  function initInvoiceStudio() {
    var root = document.getElementById('invoice-studio');
    if (!root) return;

    var docType = 'invoice'; // invoice | self | delivery | gift | refund
    var selfIssuedCount = 0;
    var lockedBuyer = '';
    var lockedNote = '';
    var customLogoData = null;
    var customSealData = null;
    var latestDocMeta = {};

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
    var logoFile = document.getElementById('st-logo-file');
    var sealFile = document.getElementById('st-seal-file');
    var clearImgBtn = document.getElementById('st-clear-imgs');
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
    var dlIndexBtn = document.getElementById('doc-dl-index');
    var typeBtns = root.querySelectorAll('[data-doc-type]');

    var CATALOG = [
      { id: 'tea', name: '煎茶 100g（※軽減税率対象）', unit: 1000, rate: 8, el: qtyTea },
      { id: 'sweets', name: '季節の焼き菓子セット（※軽減税率対象）', unit: 1500, rate: 8, el: qtySweets },
      { id: 'bag', name: '帆布トートバッグ', unit: 2400, rate: 10, el: qtyBag },
      { id: 'ship', name: '配送料（宅配便）', unit: 600, rate: 10, el: qtyShip }
    ];

    function calcData() {
      var rMode = roundSel.value;
      var mult = docType === 'refund' ? -1 : 1;
      var lines = [];
      var base8 = 0, base10 = 0;
      CATALOG.forEach(function (item) {
        var q = Math.max(0, Math.min(99, parseInt(item.el.value, 10) || 0));
        if (q <= 0) return;
        var sub = item.unit * q * mult;
        if (item.rate === 8) base8 += sub;
        else base10 += sub;
        lines.push({ name: item.name, unit: item.unit * mult, qty: q, rate: item.rate, sub: sub });
      });
      var tax8 = mult * roundBy(Math.abs(base8) * 0.08, rMode);
      var tax10 = mult * roundBy(Math.abs(base10) * 0.10, rMode);
      var gross8 = base8 + tax8;
      var gross10 = base10 + tax10;
      var grand = gross8 + gross10;
      return { lines: lines, base8: base8, tax8: tax8, gross8: gross8, base10: base10, tax10: tax10, gross10: gross10, grand: grand };
    }

    function renderDoc() {
      var d = calcData();
      var shop = shopInput.value.trim() || 'サンプル雑貨店';
      var reg = regInput.value.trim() || 'T0000000000000';
      var isLocked = (docType === 'self' && selfIssuedCount >= 1);
      var buyer = isLocked ? lockedBuyer : (buyerInput.value.trim() || '株式会社サンプル（見本）');
      var note = isLocked ? lockedNote : (noteInput.value.trim() || 'お品代として');
      var isGift = (docType === 'gift');
      var isRefund = (docType === 'refund');

      buyerInput.disabled = isLocked;
      noteInput.disabled = isLocked;
      selfBar.hidden = (docType !== 'self');

      if (docType === 'self') {
        if (selfIssuedCount === 0) {
          selfStatus.textContent = '初回発行前：購入者が任意の宛名・但し書きを入力できます（初回発行後に固定されます）。';
          selfIssueBtn.textContent = '初回発行して宛名を固定する';
        } else {
          selfStatus.textContent = '初回発行済み（計 ' + selfIssuedCount + ' 回目）：宛名「' + lockedBuyer + '」・但し書き「' + lockedNote + '」が注文に固定されました。2回目以降は「再発行」と表示されます。';
          selfIssueBtn.textContent = 'もう1回印刷する（見本）';
        }
      }

      var titleMap = { invoice: '適格請求書', self: '領収書', delivery: '納品書', gift: 'ギフト納品書', refund: '適格返還請求書' };
      var docNoMap = { invoice: 'INV-202612-0042', self: 'RCP-202612-0042', delivery: 'DLV-202612-0042', gift: 'GFT-202612-0042', refund: 'CRN-202612-0042' };

      paperEl.style.setProperty('--doc-line', lineColor.value);
      paperEl.className = 'doc-paper' + (padSel.value === 'compact' ? ' is-compact' : (padSel.value === 'relaxed' ? ' is-relaxed' : ''));

      var sealChars = shop.replace(/\s+/g, '').slice(0, 6);
      var sealText = (sealChars.slice(0, 3) + '<br>' + (sealChars.slice(3, 6) || '之印'));

      var logoBlock = '';
      if (showLogo.checked) {
        logoBlock = customLogoData
          ? '<img class="doc-logo-img" src="' + customLogoData + '" alt="店舗ロゴ">'
          : '<div class="doc-logo-badge">■ ' + esc(shop) + '</div>';
      }
      var sealBlock = '';
      if (showSeal.checked) {
        sealBlock = customSealData
          ? '<img class="doc-seal-img" src="' + customSealData + '" alt="印影">'
          : '<div class="doc-seal">' + sealText + '</div>';
      }

      var tableHtml = isGift
        ? '<table class="doc-table"><thead><tr><th>お届け品名</th><th class="num">数量</th></tr></thead><tbody>' +
          (d.lines.length ? d.lines.map(function (ln) {
            return '<tr><td>' + esc(ln.name.replace(/（※軽減税率対象）/, '')) + '</td><td class="num">' + ln.qty + '</td></tr>';
          }).join('') : '<tr><td colspan="2" style="text-align:center;color:#64748b">数量を1以上にすると明細が表示されます</td></tr>') +
          '</tbody></table>'
        : '<table class="doc-table"><thead><tr><th>品名</th><th class="num">数量</th><th class="num">税抜単価</th><th class="num">税率</th><th class="num">税抜金額</th></tr></thead><tbody>' +
          (d.lines.length ? d.lines.map(function (ln) {
            return '<tr><td>' + esc(ln.name) + '</td><td class="num">' + ln.qty + '</td><td class="num">' + yen(ln.unit) + '</td><td class="num">' + ln.rate + '%' + (ln.rate === 8 ? ' ※' : '') + '</td><td class="num">' + yen(ln.sub) + '</td></tr>';
          }).join('') : '<tr><td colspan="5" style="text-align:center;color:#64748b">数量を1以上にすると明細が表示されます</td></tr>') +
          '</tbody></table>';

      var taxHtml = isGift
        ? '<div class="doc-notice-bar" style="margin:0">ギフト納品書のため、単価・合計金額は印字されません（贈り物先へそのまま同梱できます）。</div>'
        : '<div class="doc-tax-box">' +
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

      var topNotice = isRefund
        ? '<div class="doc-notice-bar">適格返還請求書は自動では発行しません。無料版の「注文の帳票」画面で、内容を確認して発行します。</div>'
        : '';

      var leadMsg = docType === 'self'
        ? '但し：<b>' + esc(note) + '</b>（上記正に領収いたしました）'
        : (isGift ? 'このたびは贈りものをお届けいたします（金額は記載しておりません）。'
          : (isRefund ? '下記のとおり返金・対価の返還内容を記載いたします（元注文 #42）。'
            : '下記のとおりご請求申し上げます（軽減税率対象は ※ 印）。'));

      latestDocMeta = { date: '2026-12-18', total: d.grand, buyer: buyer, docNo: docNoMap[docType], reg: reg };

      paperEl.innerHTML =
        topNotice +
        '<div class="doc-title-wrap' + (alignSel.value === 'center' ? ' is-center' : '') + '">' +
          '<h4 class="doc-title">' + titleMap[docType] + '</h4>' + reissueHtml +
        '</div>' +
        '<div class="doc-meta-grid">' +
          '<div class="doc-buyer">' +
            '<div class="buyer-name">' + esc(buyer) + ' 様' + '</div>' +
            '<div>注文番号：#42 ／ 取引年月日：2026年12月18日</div>' +
            '<div>' + leadMsg + '</div>' +
          '</div>' +
          '<div class="doc-seller">' +
            logoBlock +
            '<b>' + esc(shop) + '</b>' +
            '<div>登録番号：' + esc(reg) + '</div>' +
            '<div>書類番号：' + docNoMap[docType] + '</div>' +
            '<div>発行日：2026年12月18日</div>' +
            sealBlock +
          '</div>' +
        '</div>' +
        (isGift ? '' : '<div class="doc-total-banner"><span>' + (isRefund ? '返還税込合計金額（10%・8%合算）' : '税込合計金額（10%・8%合算）') + '</span><strong>' + yen(d.grand) + '</strong></div>') +
        bodyBlocks +
        '<div class="doc-hash"><span>体験用の見本です。入力した内容は、どこにも送信しません。</span></div>';
    }

    typeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        docType = btn.getAttribute('data-doc-type');
        typeBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
        renderDoc();
      });
    });

    selfIssueBtn.addEventListener('click', function () {
      if (selfIssuedCount === 0) {
        lockedBuyer = buyerInput.value.trim() || '株式会社サンプル（見本）';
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

    function bindUpload(inp, setter) {
      if (!inp) return;
      inp.addEventListener('change', function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        var fr = new FileReader();
        fr.onload = function () { setter(fr.result); renderDoc(); };
        fr.readAsDataURL(f);
      });
    }
    bindUpload(logoFile, function (v) { customLogoData = v; showLogo.checked = true; });
    bindUpload(sealFile, function (v) { customSealData = v; showSeal.checked = true; });
    if (clearImgBtn) {
      clearImgBtn.addEventListener('click', function () {
        customLogoData = null; customSealData = null;
        if (logoFile) logoFile.value = '';
        if (sealFile) sealFile.value = '';
        renderDoc();
      });
    }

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
        '.doc-logo-img{max-height:36px;max-width:140px;margin-bottom:6px}.doc-seal-img{position:absolute;right:0;top:14px;width:58px;height:58px;object-fit:contain}' +
        '.doc-total-banner{background:#f1f5f9;border-left:4px solid var(--doc-line);padding:10px 14px;display:flex;justify-content:space-between;align-items:baseline;margin-bottom:14px}' +
        'table{width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:12px}th,td{border:1px solid #cbd5e1;padding:8px}th{background:#f8fafc;text-align:left}.num{text-align:right}' +
        '.doc-tax-box{display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#f8fafc;border:1px solid #cbd5e1;padding:10px;font-size:12px}.doc-tax-line{display:flex;justify-content:space-between}' +
        '.doc-notice-bar{background:#fffbeb;border:1px solid #fde68a;color:#92400e;padding:8px 11px;font-size:12px;margin-bottom:10px}' +
        '.doc-hash{margin-top:12px;border-top:1px dashed #cbd5e1;padding-top:8px;font-size:11px;color:#64748b;display:flex;justify-content:space-between}</style></head><body>' +
        '<div class="doc-paper">' + paperEl.innerHTML + '</div></body></html>';
      downloadText('ty-shohizei-sample-document.html', htmlDoc, 'text/html;charset=utf-8');
    });

    if (dlIndexBtn) {
      dlIndexBtn.addEventListener('click', function () {
        var csv = [
          ['取引年月日', '税込合計', '取引先名', '書類番号', '登録番号', '改ざん確認用の値'],
          [latestDocMeta.date, latestDocMeta.total, latestDocMeta.buyer, latestDocMeta.docNo, latestDocMeta.reg, '（実際の ZIP では自動で入ります）']
        ].map(function (r) { return r.map(csvCell).join(','); }).join('\n');
        downloadText('ty-shohizei-archive-index-sample.csv', csv, 'text/csv;charset=utf-8');
      });
    }

    renderDoc();
  }

  /* =========================================================================
   * 3. 6-SURFACE LIVE OPS SIMULATOR (+ FORMULA INJECTION GUARD)
   * ========================================================================= */
  function initOpsSimulator() {
    var root = document.getElementById('ops-sim');
    if (!root) return;

    var SCENARIOS = {
      bacs: {
        orderId: '#42', customer: '山田 花子（ヤマダ ハナコ）', pay: '銀行振込（先払い）', total: 3300,
        steps: ['入金待ち（保留中）', '入金済み（処理中）', '完了（出荷済み）'], step: 0,
        items: [{ sku: 'TY-DEMO-TEA', name: '煎茶 100g（8%）', qty: 3, rate: 8, sub: 3056, tax: 244 }],
        pref: '見本県見本市見本町0-0-0', zip: '000-0000', delivDate: '2026-12-21', delivSlot: '午前中', cod: false
      },
      card: {
        orderId: '#46', customer: '架空 健太（カクウ ケンタ）', pay: 'クレジットカード', total: 5520,
        steps: ['入金済み（処理中）', '完了（出荷済み）'], step: 0,
        items: [
          { sku: 'TY-DEMO-SWEETS', name: '季節の焼き菓子セット（8%）', qty: 2, rate: 8, sub: 2667, tax: 213 },
          { sku: 'TY-DEMO-BAG', name: '帆布トートバッグ（10%）', qty: 1, rate: 10, sub: 2400, tax: 240 }
        ],
        pref: '見本県見本市見本町0-0-0', zip: '000-0000', delivDate: '2026-12-22', delivSlot: '14:00-16:00', cod: false
      },
      cod: {
        orderId: '#47', customer: '見本 太郎（ミホン タロウ）', pay: '代金引換（後払い・コレクト 5,460円）', total: 5460,
        steps: ['処理中（出荷待ち・代金未回収）', '完了（配達・代金回収後）'], step: 0,
        items: [
          { sku: 'TY-DEMO-TEA', name: '煎茶 100g（8%）', qty: 2, rate: 8, sub: 2000, tax: 160 },
          { sku: 'TY-DEMO-BAG', name: '帆布トートバッグ（10%）', qty: 1, rate: 10, sub: 3000, tax: 300 }
        ],
        pref: '見本県見本市見本町0-0-0', zip: '000-0000', delivDate: '2026-12-20', delivSlot: '14:00-16:00', cod: true
      },
      overdue: {
        orderId: '#38', customer: '例示 次郎（レイジ ジロウ）', pay: '銀行振込（未入金）', total: 4400,
        steps: ['3日経過（1回目の催促）', '7日経過（2回目の催促）', '14日経過（期限超過）', '担当者が確認してキャンセル'], step: 0,
        items: [{ sku: 'TY-DEMO-BAG', name: '帆布トートバッグ（10%）', qty: 1, rate: 10, sub: 4000, tax: 400 }],
        pref: '見本県見本市見本町0-0-0', zip: '000-0000', delivDate: '指定なし', delivSlot: '指定なし', cod: false
      }
    };

    var curKey = 'bacs', curCarrier = 'yamato', curAcct = 'yayoi', badTaxDemo = false, formulaDemo = false;

    var sceneBtns = root.querySelectorAll('[data-ops-scene]');
    var carrierBtns = root.querySelectorAll('[data-ops-carrier]');
    var acctBtns = root.querySelectorAll('[data-ops-acct]');
    var stepBtn = document.getElementById('ops-step-btn');
    var badTaxToggle = document.getElementById('ops-bad-tax');
    var formulaToggle = document.getElementById('ops-formula-guard');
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

    // 1.1.0 の列名と値の書き方で、主な列だけを見せる（実際のファイルの列はもっと多い）
    function buildCarrierCsv(sc) {
      var no = sc.orderId.replace('#', '');
      var nm = formulaDemo ? '=見本の宛名' : sc.customer.split('（')[0];
      var day = sc.delivDate === '指定なし' ? '' : sc.delivDate;
      var slot = { yamato: { '午前中': '0812', '14:00-16:00': '1416' }, sagawa: { '午前中': '01', '14:00-16:00': '14' }, yupri: { '午前中': '51', '14:00-16:00': '53' } };
      var code = (slot[curCarrier] || {})[sc.delivSlot] || (curCarrier === 'yupri' ? '00' : '');
      var rows;
      if (curCarrier === 'yamato') {
        rows = [
          ['お客様管理番号', '送り状種類', 'お届け予定日', '配達時間帯', 'お届け先郵便番号', 'お届け先住所', 'お届け先名', 'コレクト代金引換額(税込)'],
          [no, sc.cod ? '2' : '0', day.replace(/-/g, '/'), code, sc.zip, sc.pref, nm, sc.cod ? sc.total : '']
        ];
      } else if (curCarrier === 'sagawa') {
        rows = [
          ['お届け先郵便番号', 'お届け先住所１', 'お届け先名称１', 'お客様管理番号', '配達日', '配達指定時間帯', '代引金額'],
          [sc.zip, sc.pref, nm, no, day.replace(/-/g, ''), code, sc.cod ? sc.total : '']
        ];
      } else if (curCarrier === 'yupri') {
        rows = [
          ['お客様側管理番号', 'お届け先名', 'お届け先郵便番号', 'お届け先住所', 'お届け希望年月日', 'お届け希望時間帯', '代金引換金額(税込)'],
          [no, nm, sc.zip.replace('-', ''), sc.pref, day.replace(/-/g, ''), code, sc.cod ? sc.total : '']
        ];
      } else if (sc.cod) {
        return null;
      } else {
        rows = [
          ['お届け先郵便番号', 'お届け先氏名', 'お届け先敬称', 'お届け先住所1行目', '内容品'],
          [sc.zip, nm, '様', sc.pref, sc.items[0].name.replace(/（.*$/, '')]
        ];
      }
      return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\n');
    }

    function render() {
      var sc = SCENARIOS[curKey];
      var stText = sc.steps[sc.step];
      statusPill.textContent = sc.orderId + ' ' + sc.customer + ' ｜ ' + sc.pay + ' ｜ 状態：' + stText;

      var isPaid = (curKey === 'bacs' && sc.step >= 1) || (curKey === 'card') || (curKey === 'cod' && sc.step >= 1);
      var isDone = (curKey === 'bacs' && sc.step === 2) || (curKey === 'card' && sc.step === 1) || (curKey === 'cod' && sc.step === 1);
      var isCancelled = (curKey === 'overdue' && sc.step === 3);

      if (curKey === 'cod') {
        if (sc.step === 0) {
          autoBadge.className = 'ops-badge guard';
          autoBadge.textContent = '領収書は自動で出しません';
          autoBody.innerHTML = '<b>代金引換（後払い）のため領収書を自動発行しません。</b><br>WooCommerce は代金回収前に「処理中」になるため、受け取っていない代金の領収書が出ないようにしています。代金を受け取ったら、「注文の帳票」画面で発行します。';
        } else {
          autoBadge.className = 'ops-badge ok';
          autoBadge.textContent = '納品書を自動発行（領収書は手動）';
          autoBody.innerHTML = '完了時に<b>納品書</b>を自動発行。領収書は代金回収を確認のうえ「注文の帳票」から発行する運用です。';
        }
      } else if (curKey === 'overdue') {
        autoBadge.className = 'ops-badge warn';
        autoBadge.textContent = isCancelled ? 'キャンセル済み（発行なし）' : '請求書だけ発行';
        autoBody.innerHTML = isCancelled
          ? '担当者が確認画面で注文番号を確かめて、キャンセルしました。帳票は新しく発行しません。'
          : '振込先入りの<b>適格請求書</b>を発行済み。入金が確認されるまで領収書は自動発行しません。';
      } else if (curKey === 'bacs' && sc.step === 0) {
        autoBadge.className = 'ops-badge warn';
        autoBadge.textContent = '適格請求書（振込先つき）発行';
        autoBody.innerHTML = '入金待ちで<b>お支払いのご案内付き適格請求書</b>を自動発行。入金照合で「入金済み」に進むと、案内を外した適格請求書を再発行＋領収書も自動発行します。';
      } else {
        autoBadge.className = 'ops-badge ok';
        autoBadge.textContent = isDone ? '請求書・領収書・納品書 発行済' : '適格請求書・領収書 自動発行済';
        autoBody.innerHTML = (isDone ? '完了ステータスになり<b>納品書</b>も自動発行されました。' : '入金済みになり<b>適格請求書・領収書</b>を自動発行しました。') + '<br>担当スタッフの名義で発行し、控えを保存します。';
      }

      var shipCsv = buildCarrierCsv(sc);
      dlCsvBtn.disabled = shipCsv === null;
      shipPre.textContent = shipCsv === null ? 'この注文は書き出せません。\nクリックポストには、代引額の列がありません。\n注文を除くか、別の配送会社の形式を選びます。' : shipCsv;
      pickBody.innerHTML = sc.items.map(function (it) {
        return '<tr><td><code>' + esc(it.sku) + '</code></td><td>' + esc(it.name) + '</td><td style="text-align:right;font-weight:800">' + it.qty + '</td></tr>';
      }).join('');

      if (curKey === 'overdue') {
        if (isCancelled) {
          remBadge.className = 'ops-badge ok';
          remBadge.textContent = '確認してキャンセル';
          remMail.textContent = '確認画面で注文番号を確かめてから、担当者がまとめてキャンセルします。\n自動でキャンセルすることはありません。';
        } else if (sc.step === 2) {
          remBadge.className = 'ops-badge guard';
          remBadge.textContent = '期限超過・自動では送りません';
          remMail.textContent = '期限超過の日になった注文には、自動の催促メールを送りません。\n「期限を過ぎた注文」の一覧に出るので、担当者が次にすることを決めます。';
        } else {
          remBadge.className = 'ops-badge warn';
          remBadge.textContent = (sc.step + 1) + '回目の催促（' + (sc.step === 0 ? 3 : 7) + '日経過）';
          remMail.textContent = '件名：【サンプル雑貨店】ご注文 ' + sc.orderId + ' のご入金確認のお願い\n\n' + sc.customer.split('（')[0] + ' 様\nご注文金額：' + yen(sc.total) + '\n\n現在、ご入金を確認できておりません。行き違いの場合はご容赦ください。\n\n（ここに、注文に保存したお支払いのご案内が入ります）\nサンプル銀行 見本支店 普通 0000000';
        }
      } else if (curKey === 'bacs' && sc.step === 0) {
        remBadge.className = 'ops-badge warn';
        remBadge.textContent = '入金待ち（当日）';
        remMail.textContent = '自動の催促をオンにすると、設定した日数（初期値は3日後と7日後）に、この注文の振込先を入れた催促メールを送ります。初期状態はオフです。';
      } else {
        remBadge.className = 'ops-badge ok';
        remBadge.textContent = '催促対象外（送信しない）';
        remMail.textContent = 'すでに入金日が記録されている注文・または対象外の決済方法のため、催促メールは送りません。';
      }

      if (curKey === 'cod') {
        selfBadge.className = 'ops-badge guard';
        selfBadge.textContent = '代引きのため対象外（初期設定）';
        selfBody.innerHTML = '代金引換は、最初は対象外です。受け取る前の領収書は出ません。';
      } else if (isPaid) {
        selfBadge.className = 'ops-badge ok';
        selfBadge.textContent = 'マイアカウントで発行可能';
        selfBody.innerHTML = 'ログイン中の購入者が、宛名と但し書きを入れて発行します。1回目の内容で固定し、2回目からは<b>「再発行」</b>と表示します。';
      } else {
        selfBadge.className = 'ops-badge warn';
        selfBadge.textContent = '入金待ちのため非表示';
        selfBody.innerHTML = '未入金・キャンセル注文にはセルフ領収書ボタンを表示しません。入金確認後に自動で表示されます。';
      }

      if (badTaxDemo) {
        acctBadge.className = 'ops-badge guard';
        acctBadge.textContent = '書き出しを止めました';
        acctPre.textContent = '税区分に税率が入っていません。\n弥生会計と freee 会計は、税率のない税区分を 5% として\n取り込むため、CSV を書き出しません。\n→「課税売上込10%」のように、税率まで入れてください。';
      } else if (curKey === 'overdue' || (curKey === 'bacs' && sc.step === 0)) {
        acctBadge.className = 'ops-badge warn';
        acctBadge.textContent = '入金前なので対象外';
        acctPre.textContent = '入金日が記録された注文だけが、仕訳の対象です。\n「銀行振込」の注文を入金済みに進めると、仕訳が出ます。';
      } else {
        acctBadge.className = 'ops-badge ok';
        acctBadge.textContent = curAcct === 'freee' ? '仕訳インポート形式' : (curAcct === 'yayoi' ? '弥生の25項目形式' : '弥生の25項目形式（MF 用）');
        var rows = [];
        if (curAcct === 'freee') rows.push('[表題行],日付,伝票番号,借方勘定科目,借方金額,借方税額,借方税区分,貸方勘定科目,貸方金額,貸方税額,貸方税区分');
        var no = 1;
        [10, 8].forEach(function (rate) {
          var list = sc.items.filter(function (x) { return x.rate === rate; });
          if (!list.length) return;
          var gross = list.reduce(function (a, b) { return a + b.sub + b.tax; }, 0);
          var tax = list.reduce(function (a, b) { return a + b.tax; }, 0);
          if (curAcct === 'freee') {
            rows.push(['[明細行]', '2026/12/31', no++, '売掛金', gross, 0, '対象外', '売上高', gross, tax, rate === 10 ? '課税売上10%' : '課税売上8%（軽）'].join(','));
          } else {
            rows.push(['2000', '', '', '2026/12/31', '売掛金', '', '', '対象外', gross, 0, '売上高', '', '', rate === 10 ? '課税売上込10%' : '課税売上込軽減8%', gross, tax, '', '', '', '0', '', '', '', '', 'no'].join(','));
          }
        });
        acctPre.textContent = rows.join('\n');
      }

      archPre.textContent =
        '2026年12月の資料（ZIP）\n' +
        '├ 00-はじめにお読みください.txt\n' +
        '├ 01-税率別の売上と返金.csv\n' +
        '├ 02-確認が必要な点.csv\n' +
        '├ 03-発行した帳票の一覧.csv\n' +
        '├ 05-入金待ちの注文.csv\n' +
        '└ 06-tytj-journal-' + (curAcct === 'mf' ? 'moneyforward' : curAcct) + '-2026-12.csv\n' +
        '　（帳票の控えは、入れると選んだときだけ入ります）';
    }

    sceneBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        curKey = b.getAttribute('data-ops-scene');
        sceneBtns.forEach(function (x) { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', String(x === b)); });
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
        carrierBtns.forEach(function (x) { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', String(x === b)); });
        render();
      });
    });

    acctBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        curAcct = b.getAttribute('data-ops-acct');
        acctBtns.forEach(function (x) { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', String(x === b)); });
        render();
      });
    });

    badTaxToggle.addEventListener('change', function () { badTaxDemo = badTaxToggle.checked; render(); });
    if (formulaToggle) formulaToggle.addEventListener('change', function () { formulaDemo = formulaToggle.checked; render(); });
    dlCsvBtn.addEventListener('click', function () {
      var csv = buildCarrierCsv(SCENARIOS[curKey]);
      if (csv !== null) downloadText('sample-shipping-' + curCarrier + '.csv', csv, 'text/csv;charset=utf-8');
    });

    render();
  }

  /* =========================================================================
   * 3B. FREE EDITION SHOWCASE: 2027 TAX TRANSITION & DUAL-PRICE BLOCK REHEARSAL LAB
   * ========================================================================= */
  function initTaxRehearsal() {
    var root = document.getElementById('tax-rehearsal');
    if (!root) return;

    var orderDateSel = document.getElementById('reh-order-date');
    var delivDateSel = document.getElementById('reh-deliv-date');
    var netPriceIn = document.getElementById('reh-net-price');
    var netPriceVal = document.getElementById('reh-net-val');
    var statusEl = document.getElementById('reh-status');
    var detailEl = document.getElementById('reh-detail');
    var eatInEl = document.getElementById('reh-eatin');
    var takeOutEl = document.getElementById('reh-takeout');
    var takeOutRateEl = document.getElementById('reh-takeout-rate');

    function foodRateOn(isoDate) {
      // Reiwa 8 Act No. 102: food is taxed at 1% from 2027-04-01 to 2029-03-31 (NTA Q&A 1-1).
      return (isoDate >= '2027-04-01' && isoDate <= '2029-03-31') ? 1 : 8;
    }

    function render() {
      var od = orderDateSel.value;
      var dd = delivDateSel.value;
      var net = Number(netPriceIn.value) || 3000;
      netPriceVal.textContent = yen(net) + '（税抜）';

      var rOrder = foodRateOn(od);
      var rDeliv = foodRateOn(dd);
      var gOrder = net + Math.floor(net * rOrder / 100);
      var gDeliv = net + Math.floor(net * rDeliv / 100);
      var diff = gDeliv - gOrder;

      if (dd < od) {
        statusEl.className = 'reh-status is-hold';
        statusEl.textContent = '引渡日が注文日より前です。日付を選び直してください。';
        detailEl.textContent = '';
      } else if (rOrder !== rDeliv) {
        statusEl.className = 'reh-status is-hold';
        statusEl.textContent = '税率の変わり目をまたぐ注文です：購入時 ' + rOrder + '%（' + yen(gOrder) + '）→ 引渡時 ' + rDeliv + '%（' + yen(gDeliv) + '）';
        detailEl.innerHTML = '税率の違いで <b>' + yen(diff) + '</b> の差が出ます。無料版は、支払い済みの金額をそのまま残し、<b>帳票の発行を保留</b>します。「引渡し後の差額精算」で差額と実際の入金・返金を照らし合わせて、承認の記録を残せます。入金や返金の操作と、税率ごとの訂正帳票は、店舗が別に対応します。';
      } else {
        statusEl.className = 'reh-status is-ok';
        statusEl.textContent = '購入時と引渡し時の税率は同じです（' + rOrder + '%・税込 ' + yen(gOrder) + '）';
        detailEl.innerHTML = '購入日（' + od + '）と引渡日（' + dd + '）の税率が同じなので、差額の精算は要りません。';
      }

      // Dual-price block preview (Eat-in 10% vs Take-out food rate on selected delivery date)
      eatInEl.textContent = yen(net + Math.floor(net * 0.10));
      takeOutEl.textContent = yen(gDeliv);
      takeOutRateEl.textContent = '引渡日 ' + dd + '（' + rDeliv + '%）';
    }

    [orderDateSel, delivDateSel, netPriceIn].forEach(function (el) {
      el.addEventListener('input', render);
      el.addEventListener('change', render);
    });
    render();
  }

  /* =========================================================================
   * 4. INTERACTIVE BANK DEPOSIT MATCHING PLAYGROUND (+ LIVE CUSTOM ROW TESTER)
   * ========================================================================= */
  function initBankMatcher() {
    var root = document.getElementById('bank-sim');
    if (!root) return;

    var PENDING_ORDERS = [
      { id: '#42', created: '2026-12-02', name: '山田 花子', kana: 'ヤマダ ハナコ', amount: 3300 },
      { id: '#43', created: '2026-12-02', name: '佐藤 太郎', kana: 'サトウ タロウ', amount: 5280 },
      { id: '#40', created: '2026-12-01', name: '岡田 ミキ', kana: 'オカダ ミキ', amount: 4400 },
      { id: '#44', created: '2026-12-03', name: '鈴木 一郎', kana: 'スズキ イチロウ', amount: 1080 },
      { id: '#45', created: '2026-12-03', name: '鈴木 一郎', kana: 'スズキ イチロウ', amount: 2484 }
    ];

    var initialRows = [
      {
        id: 'row2', bankLine: '2行目：2026年12月3日 ／ 3,300円 ／ ﾔﾏﾀﾞ ﾊﾅｺ',
        tag: '名前と金額が一致', tagCls: 'ok',
        candidate: '注文 #42：山田 花子（ヤマダ ハナコ） 3,300円・保留中',
        reason: '名前と金額が一致し、ほかに当てはまる注文がないので、最初から選んであります', selected: true, approved: false
      },
      {
        id: 'row3', bankLine: '3行目：2026年12月3日 ／ 4,840円 ／ ｻﾄｳ ﾀﾛｳ',
        tag: '440円少ない', tagCls: 'warn',
        candidate: '注文 #43：佐藤 太郎（サトウ タロウ） 5,280円・保留中',
        reason: '名前は一致。入金が440円少ない（振込手数料が引かれた場合など）ので、選ぶかどうかは店が決めます', selected: false, approved: false
      },
      {
        id: 'row5', bankLine: '5行目：R8.12.04（和暦）／ 4,400円 ／ ｵｶﾀﾞ ﾐｷ',
        tag: '名前と金額が一致', tagCls: 'ok',
        candidate: '注文 #40：岡田 ミキ（オカダ ミキ） 4,400円・保留中',
        reason: '和暦を2026年12月4日と読み、名前と金額が一致したので、最初から選んであります', selected: true, approved: false
      },
      {
        id: 'row6', bankLine: '6行目：2026年12月5日 ／ 3,564円 ／ ｽｽﾞｷ ｲﾁﾛｳ',
        tag: 'まとめ払い', tagCls: 'ok',
        candidate: '注文 #44（1,080円）＋ 注文 #45（2,484円）＝ 合計 3,564円・鈴木 一郎',
        reason: '名前が一致し、2件の合計が入金額と同じなので、最初から選んであります', selected: true, approved: false
      }
    ];

    var rows = JSON.parse(JSON.stringify(initialRows));
    var listEl = document.getElementById('bank-rows');
    var summaryEl = document.getElementById('bank-summary-text');
    var logEl = document.getElementById('bank-log');
    var approveBtn = document.getElementById('bank-approve-btn');
    var dupBtn = document.getElementById('bank-dup-btn');
    var resetBtn = document.getElementById('bank-reset-btn');
    var logs = ['明細を読み込みました（入金4件。出金1件は対象外）。内容を確かめて「承認」を押してください。'];

    function render() {
      var selCount = rows.filter(function (r) { return r.selected && !r.approved; }).length;
      var appCount = rows.filter(function (r) { return r.approved; }).length;
      summaryEl.textContent = '入金 ' + rows.length + '件 ／ 選択中 ' + selCount + '件 ／ 承認済み ' + appCount + '件';

      listEl.innerHTML = rows.map(function (r) {
        return '<div class="bank-row' + (r.approved ? ' is-approved' : '') + '">' +
          '<div class="bank-row-head"><span>' + esc(r.bankLine) + '</span>' +
          '<span class="ops-badge ' + (r.approved ? 'ok' : r.tagCls) + '">' + (r.approved ? '入金済みにしました' : r.tag) + '</span></div>' +
          (r.approved
            ? '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;font-size:13.5px">' +
              '<span><b>' + esc(r.candidate) + '</b> を入金済みにし、注文メモに記録しました。</span>' +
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
            logs.unshift('取り消し：' + target.candidate + ' を保留中に戻しました（実際の画面では、領収書の発行後などは取り消せません）。');
          }
          render();
        });
      });

      logEl.textContent = logs.slice(0, 4).join('\n');
    }

    approveBtn.addEventListener('click', function () {
      var targets = rows.filter(function (r) { return r.selected && !r.approved; });
      if (!targets.length) {
        logs.unshift('承認する候補が選ばれていません。');
      } else {
        targets.forEach(function (t) {
          t.approved = true;
          logs.unshift('承認：' + t.candidate);
        });
      }
      render();
    });

    dupBtn.addEventListener('click', function () {
      var anyApp = rows.find(function (r) { return r.approved; });
      if (!anyApp) {
        logs.unshift('先に「選んだ入金を承認する」を押してから、もう一度試してください。');
      } else {
        logs.unshift('同じ入金は2回承認できません：' + anyApp.bankLine);
      }
      render();
    });

    resetBtn.addEventListener('click', function () {
      rows = JSON.parse(JSON.stringify(initialRows));
      logs = ['最初の状態に戻しました。'];
      render();
    });

    // Live Custom Bank Row Algorithm Tester
    var btDate = document.getElementById('bt-date');
    var btName = document.getElementById('bt-name');
    var btAmt = document.getElementById('bt-amt');
    var btRun = document.getElementById('bt-run');
    var btOut = document.getElementById('bt-out');

    function testCustomRow() {
      if (!btDate || !btOut) return;
      var parsedDate = parseJaDate(btDate.value);
      var normName = normalizeKana(btName.value);
      var amt = parseInt(btAmt.value, 10) || 0;
      if (!parsedDate) {
        btOut.innerHTML = '日付を <code>2026/12/05</code> または <code>R8.12.05</code> の形式で入力してください。';
        return;
      }
      var nameMatches = PENDING_ORDERS.filter(function (o) {
        return parsedDate.iso >= o.created && normName === normalizeKana(o.kana);
      });
      var dateNote = parsedDate.wareki ? ('和暦を <code>' + parsedDate.iso + '</code> と読みました') : ('日付 <code>' + parsedDate.iso + '</code>');
      var kanaNote = '名前 <code>' + esc(normName || 'なし') + '</code>';

      // Check exact single match
      var exact = nameMatches.filter(function (o) { return o.amount === amt; });
      if (exact.length === 1) {
        var ex = exact[0];
        btOut.innerHTML = '<span class="ops-badge ok">最初から選ぶ</span> ' + dateNote + ' ／ ' + kanaNote + '<br>→ <b>注文 ' + ex.id + '（' + ex.name + '・' + yen(ex.amount) + '）</b> と、名前も金額も一致しました。';
        return;
      }
      // Check multi-order subset sum for same customer
      if (nameMatches.length >= 2) {
        var sum = nameMatches.reduce(function (a, b) { return a + b.amount; }, 0);
        if (sum === amt) {
          btOut.innerHTML = '<span class="ops-badge ok">最初から選ぶ（まとめ払い）</span> ' + dateNote + ' ／ ' + kanaNote + '<br>→ ' + nameMatches.map(function (o) { return '<b>' + o.id + '（' + yen(o.amount) + '）</b>'; }).join('＋') + ' ＝ 合計 <b>' + yen(sum) + '</b> が一致しました。';
          return;
        }
      }
      // Check fee-deducted / amount mismatch
      if (nameMatches.length >= 1) {
        var o0 = nameMatches[0];
        var delta = amt - o0.amount;
        var big = -delta > 1000 || amt < o0.amount / 2;
        btOut.innerHTML = '<span class="ops-badge warn">候補に出すが、選ばない</span> ' + dateNote + ' ／ ' + kanaNote + '<br>→ <b>注文 ' + o0.id + '（' + o0.name + '・' + yen(o0.amount) + '）</b> と名前が一致。差額は <b>' + yen(delta) + '</b>。' + (big ? '不足が大きいので、承認には専用の確認チェックも必要です。' : '選ぶかどうかは店が決めます。');
        return;
      }
      var same = PENDING_ORDERS.filter(function (o) { return o.amount === amt && parsedDate.iso >= o.created; });
      if (same.length) {
        btOut.innerHTML = '<span class="ops-badge warn">候補に出すが、選ばない</span> ' + dateNote + ' ／ ' + kanaNote + '<br>→ 金額だけが <b>注文 ' + same[0].id + '（' + same[0].name + '）</b> と同じです。別の方の入金かもしれないので、最初からは選びません。';
        return;
      }
      btOut.innerHTML = '<span class="ops-badge guard">候補なし</span> ' + dateNote + ' ／ ' + kanaNote + ' ／ ' + yen(amt) + '<br>→ 名前も金額も合う注文がありません。すべての入金を照合できるわけではありません。';
    }

    if (btRun) {
      btRun.addEventListener('click', testCustomRow);
      testCustomRow();
    }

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
        btns.forEach(function (b) { b.classList.toggle('is-active', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
        rows.forEach(function (tr) {
          var cats = (tr.getAttribute('data-cat') || '').split(' ');
          tr.classList.toggle('is-hidden', f !== 'all' && cats.indexOf(f) < 0);
        });
      });
    });
  }

  /* =========================================================================
   * 6. 自己診断と、いまの手間の計算（どちらもブラウザの中だけ。送信も保存もしない）
   * ========================================================================= */
  function initFitDiagnosis() {
    var form = document.getElementById('fit-form');
    if (!form) return;
    var titleEl = document.getElementById('fd-title');
    var descEl = document.getElementById('fd-desc');
    var listEl = document.getElementById('fd-list');
    var ctaEl = document.getElementById('fd-cta');
    var FREE = 'https://ja.wordpress.org/plugins/tystudio-japanese-tax-and-store-records/';
    var TRIAL = 'https://checkout.freemius.com/plugin/47471/plan/83558/?trial=free&language=ja_JP';

    function val(name) {
      var on = form.querySelector('input[name="' + name + '"]:checked');
      return on ? on.value : '';
    }
    function show(title, desc, list, label, href) {
      titleEl.textContent = title;
      descEl.textContent = desc;
      listEl.innerHTML = list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
      ctaEl.textContent = label;
      ctaEl.setAttribute('href', href);
    }

    function update() {
      if (val('cart') === 'other') {
        show('Pro は使えません', 'Pro は WooCommerce の店のための追加プラグインです。Welcart の店は、無料版で SKU 別の価格と注文に保存された税率を確認できます。', [], '無料版を見る', FREE);
        return;
      }
      var many = val('orders') !== 's';
      var need = [];
      if (val('ship') === 'hand') need.push('送り状 CSV とピッキング一覧：送り状ソフトへの手入力を減らせます');
      if (val('receipt') === 'often') need.push('セルフ領収書：会員の購入者が、宛名を入れて自分で発行できます');
      if (val('doc') === 'yes') need.push('帳票の自動発行・一括発行：1件ずつ開いて発行する作業を減らせます');
      if (form.querySelector('input[name="bank"]').checked) need.push('入金照合と未入金の催促：銀行の明細と注文を見比べる作業を減らせます');
      if (val('acct') === 'csv') need.push('仕訳 CSV と月次の売上資料：会計ソフトへの手入力を減らせます');
      if (val('sites') !== '1') need.push('複数店舗の価格・税率表の管理：1つのサイトから、確認しながら変更できます');
      var cod = form.querySelector('input[name="cod"]').checked && (val('receipt') === 'often' || val('doc') === 'yes');
      var plan = { '1': '1サイト 年額 $39', '5': '5サイト 年額 $79', u: 'サイト数無制限 年額 $149' }[val('sites')];
      if (!need.length) {
        show('無料版で足ります', '税額の記録、5種類の帳票、月別の売上集計は、無料版にそろっています。件数や期間の制限もありません。Pro はいまは要りません。', [], '無料版を見る', FREE);
      } else if (!many && need.length === 1) {
        show('まずは無料版をおすすめします', '注文がまだ多くなく、当てはまる作業も1つだけです。無料版を使ってみて、次の作業を手間に感じたら、そのとき Pro を試してください。', need, '無料版を見る', FREE);
      } else {
        show('Pro が役に立ちそうです', '次の作業に使えます（' + plan + '）。銀行の明細、送り状ソフト、会計ソフトとの相性は、14日間のお試しで先に確かめてください。' + (cod ? '代金引換の領収書は、自動発行の対象外です。代金を受け取ったことを確かめて発行します。' : ''), need, '14日間 無料で試す', TRIAL);
      }
    }
    form.addEventListener('change', update);
    form.addEventListener('submit', function (e) { e.preventDefault(); });
  }

  function initTimeCalc() {
    var form = document.getElementById('time-form');
    if (!form) return;
    var out = document.getElementById('time-out');
    var note = document.getElementById('time-note');
    function calc() {
      var total = 0;
      form.querySelectorAll('[data-time-row]').forEach(function (row) {
        var n = row.querySelectorAll('input');
        var mins = Math.max(0, Number(n[0].value) || 0) * Math.max(0, Number(n[1].value) || 0);
        row.querySelector('output').textContent = Math.round(mins).toLocaleString('ja-JP') + '分';
        total += mins;
      });
      out.textContent = total >= 60 ? Math.floor(total / 60) + '時間' + (Math.round(total % 60) ? Math.round(total % 60) + '分' : '') : Math.round(total) + '分';
      note.textContent = total ? '入れた数字だけで計算した、いまの作業時間です。Pro で減る時間ではありません。' : '件数と分数を入れると、ここに合計が出ます。';
    }
    form.addEventListener('input', calc);
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    calc();
  }

  function initFaqFilter() {
    var root = document.getElementById('faq');
    if (!root) return;
    var searchIn = document.getElementById('faq-search');
    var catBtns = root.querySelectorAll('[data-faq-cat]');
    var items = root.querySelectorAll('details.faq-item');
    var countEl = document.getElementById('faq-count');
    var curCat = 'all';

    function filter() {
      var q = (searchIn ? searchIn.value : '').trim().toLowerCase();
      var shown = 0;
      items.forEach(function (d) {
        var cats = (d.getAttribute('data-fcat') || '').split(' ');
        var catOk = curCat === 'all' || cats.indexOf(curCat) >= 0;
        var textOk = !q || d.textContent.toLowerCase().indexOf(q) >= 0;
        var vis = catOk && textOk;
        d.classList.toggle('is-hidden', !vis);
        if (vis) shown++;
      });
      if (countEl) countEl.textContent = '表示中：' + shown + ' / ' + items.length + ' 問';
    }

    root.querySelectorAll('.faq-tools').forEach(function (t) { t.hidden = false; });
    if (searchIn) searchIn.addEventListener('input', filter);
    catBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        curCat = b.getAttribute('data-faq-cat');
        catBtns.forEach(function (x) { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', String(x === b)); });
        filter();
      });
    });
    filter();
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
    lb.setAttribute('aria-labelledby', 'lb-cap');
    lb.innerHTML = '<div class="lb-box"><div class="lb-head"><span id="lb-cap"></span><button type="button" class="lb-close">閉じる（Esc）</button></div><div class="lb-body"><img id="lb-img" alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"></div></div>';
    document.body.appendChild(lb);

    var lbImg = document.getElementById('lb-img');
    var lbCap = document.getElementById('lb-cap');
    var closeBtn = lb.querySelector('.lb-close');

    var opener = null;
    function close() {
      lb.hidden = true;
      document.documentElement.style.overflow = '';
      if (opener) opener.focus();
      opener = null;
    }
    closeBtn.addEventListener('click', close);
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') { e.preventDefault(); closeBtn.focus(); } // 押せるのは「閉じる」だけ
    });

    // 画像へのリンク（JS がなければ、そのまま画像が開く）
    document.querySelectorAll('a[data-zoom]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        var img = el.querySelector('img');
        lbImg.src = el.getAttribute('href');
        lbImg.alt = img ? img.alt : '';
        lbCap.textContent = img ? img.alt : '画面写真';
        opener = el;
        lb.hidden = false;
        document.documentElement.style.overflow = 'hidden';
        closeBtn.focus();
      });
    });
  }

  // 最初の画面のボタンが見えている間は、下の固定バーを出さない
  function initSticky() {
    var bar = document.getElementById('sticky');
    var cta = document.querySelector('.hero .cta-row');
    if (!bar || !cta || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (es) {
      bar.classList.toggle('is-off', es[es.length - 1].isIntersecting);
    }).observe(cta);
  }

  // 折りたたみの中を指すリンクで来たら、開いてから移動する
  function initHashDetails() {
    function open() {
      var t = null;
      try { t = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { return; }
      if (!t) return;
      var closed = false;
      for (var d = t; d; d = d.parentElement) {
        if (d.tagName === 'DETAILS' && !d.open) { d.open = true; closed = true; }
      }
      if (closed) t.scrollIntoView();
    }
    window.addEventListener('hashchange', open);
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (a && a.getAttribute('href') === location.hash) open();
    });
    open();
  }

  function initScrollReveal() {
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
    initInvoiceStudio();
    initOpsSimulator();
    initTaxRehearsal();
    initBankMatcher();
    initCompareFilter();
    initFitDiagnosis();
    initTimeCalc();
    initHashDetails();
    initSticky();
    initFaqFilter();
    initLightbox();
    initScrollReveal();
    initScrollNav();
  });
})();
