/* =========================================================
   MIORAVE Magazine — shared client script
   - site-config.json 로드 후 공지/카테고리/패밀리/CTA/문의 이메일을 동적 반영
   - 마크다운 → HTML 렌더러 (관리자 미리보기·동적 글 뷰어·글 목록 공용)
   ========================================================= */
(function () {
  'use strict';

  var DEFAULT_CONFIG = {
    siteTitle: 'MIORAVE',
    siteSubtitle: '생활에 필요한 정보를 한곳에서',
    siteDescription: 'MIORAVE는 법정의무교육·생활정보·지원금·혜택처럼 일상과 사업장에 필요한 정보를 차분히 정리해 전하는 정보 매거진입니다.',
    notice: { enabled: false, text: '', linkText: '', linkUrl: '' },
    categories: ['법정의무교육', '생활정보', '지원금·혜택'],
    cta: {
      url: 'https://garew.me/t8hhy5pl6h',
      label: '스마트위드평생교육원 안내 보기',
      kicker: '법정의무교육 준비가 필요하다면',
      title: '스마트위드평생교육원에서 사업장에 맞는 교육을 안내받아 보세요',
      description: '교육 대상·시간·증빙까지 헷갈리는 법정의무교육, 사업장 상황에 맞는 과정과 일정을 무료로 상담해 볼 수 있습니다.'
    },
    familySites: [
      { name: 'ONDO 온도', tag: '이사 · 생활', desc: '포장이사·용달과 생활 이야기를 다루는 사이트입니다.', url: 'https://ondo.miorave.com/', host: 'ondo.miorave.com' },
      { name: 'ADGER', tag: '생활 정보', desc: '생활에 필요한 정보를 차분하게 정리한 글 아카이브입니다.', url: 'https://adger.miorave.com/', host: 'adger.miorave.com' },
      { name: '인사이트비츠', tag: '교육 · 생활 · 여행', desc: '교육·생활·여행 등 다양한 분야의 정보를 찾아 읽는 사이트입니다.', url: 'https://insite.miorave.com/', host: 'insite.miorave.com' },
      { name: 'DAZOOM', tag: '생활 · 교육 · 여행', desc: '생활·교육·여행 등 필요한 정보를 주제별로 모아 읽는 사이트입니다.', url: 'https://dazoom.miorave.com/', host: 'dazoom.miorave.com' },
      { name: 'NEXORA', tag: '생활 · 교육 · 비교 · 지원제도', desc: '생활·교육·비교·지원제도 등 필요한 정보를 주제별로 정리한 사이트입니다.', url: 'https://nexora.miorave.com/', host: 'nexora.miorave.com' }
    ],
    contactEmail: 'kkngkjh@gmail.com',
    adsenseClient: 'ca-pub-8848891411119519',
    github: { owner: 'kkngkjh-bit', repo: 'miorave-root', branches: ['gh-pages', 'main'] }
  };

  var configCache = null;

  function fetchConfig(force) {
    if (configCache && !force) return Promise.resolve(configCache);
    return fetch('/site-config.json', { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('site-config.json ' + res.status);
        return res.json();
      })
      .then(function (cfg) {
        configCache = mergeConfig(DEFAULT_CONFIG, cfg || {});
        return configCache;
      })
      .catch(function () {
        configCache = mergeConfig(DEFAULT_CONFIG, {});
        return configCache;
      });
  }

  function mergeConfig(base, over) {
    var out = {};
    for (var k in base) out[k] = base[k];
    for (var k2 in over) {
      if (over[k2] !== undefined && over[k2] !== null) out[k2] = over[k2];
    }
    out.notice = Object.assign({}, base.notice, over.notice || {});
    out.cta = Object.assign({}, base.cta, over.cta || {});
    out.github = Object.assign({}, base.github, over.github || {});
    if (!Array.isArray(out.categories) || !out.categories.length) out.categories = base.categories.slice();
    if (!Array.isArray(out.familySites) || !out.familySites.length) out.familySites = base.familySites.slice();
    return out;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function isExternalUrl(url) {
    return /^https?:\/\//i.test(url || '');
  }

  function safeUrl(url) {
    var u = String(url || '').trim();
    if (/^(https?:\/\/|mailto:|\/)/i.test(u)) return u;
    return '#';
  }

  function linkRel(url) {
    if (!/^https?:\/\//i.test(url)) return '';
    try {
      var host = new URL(url).hostname.toLowerCase();
      if (host === 'garew.me' || host.slice(-9) === '.garew.me') return 'sponsored noopener noreferrer';
    } catch (e) {}
    return 'noopener noreferrer';
  }
  // CTA 박스 링크는 어떤 주소든 항상 sponsored 표기를 유지한다.
  var CTA_LINK_REL = 'sponsored noopener noreferrer';

  function catClass(category, categories) {
    var idx = (categories || []).indexOf(category);
    if (idx < 0) idx = 0;
    return 'cat-' + (idx % 6);
  }

  function escapeAttr(s) { return esc(s).replace(/\n/g, ' '); }

  /* ---------------- 인라인 글자 서식(span) 보존 ---------------- */
  // 편집기 서식 바에서 넣는 안전한 인라인 스타일 속성만 통과시킨다.
  var SAFE_INLINE_STYLE_PROPS = {
    'font-family': 1, 'font-size': 1, 'color': 1,
    'background-color': 1, 'padding': 1, 'border-radius': 1
  };
  function sanitizeInlineStyle(style) {
    var kept = [];
    String(style == null ? '' : style).split(';').forEach(function (decl) {
      var idx = decl.indexOf(':');
      if (idx < 0) return;
      var prop = decl.slice(0, idx).trim().toLowerCase();
      var val = decl.slice(idx + 1).trim();
      if (!SAFE_INLINE_STYLE_PROPS[prop]) return;
      if (!val || /url\s*\(|expression\s*\(|javascript\s*:|[<>{}]|\\/i.test(val)) return;
      kept.push(prop + ':' + val);
    });
    return kept.length ? kept.join(';') + ';' : '';
  }
  // 마크다운 본문의 <span style="...">...</span>을 토큰으로 잠시 빼두어 escape되지 않게 한다.
  function protectInlineSpans(text, tokens) {
    var raw = String(text == null ? '' : text);
    var re = /<\s*(\/?)\s*span\b([^>]*)>/gi;
    var out = '';
    var last = 0;
    var depth = 0;
    var m;
    while ((m = re.exec(raw))) {
      out += raw.slice(last, m.index);
      last = re.lastIndex;
      if (m[1]) {
        // 여는 span이 있을 때만 닫는 태그를 살린다 (짝이 안 맞으면 글자 그대로 escape)
        if (depth > 0) {
          depth--;
          tokens.push('</span>');
          out += '\uE000' + (tokens.length - 1) + '\uE001';
        } else {
          out += m[0];
        }
        continue;
      }
      var sm = /^\s*style\s*=\s*"([^"]*)"\s*$/i.exec(m[2] || '');
      var safeStyle = sm ? sanitizeInlineStyle(sm[1]) : '';
      if (safeStyle) {
        depth++;
        tokens.push('<span style="' + safeStyle.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '">');
        out += '\uE000' + (tokens.length - 1) + '\uE001';
      } else {
        out += m[0];
      }
    }
    out += raw.slice(last);
    return out;
  }

  /* ---------------- Markdown → HTML ---------------- */
  function inlineMd(text) {
    var tokens = [];
    var s = esc(protectInlineSpans(text, tokens));
    s = s.replace(/`([^`]+)`/g, function (m, c) { return '<code>' + c + '</code>'; });
    s = s.replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:|\/)[^\s)]+)\)/g, function (m, label, url) {
      var ext = /^https?:\/\//i.test(url);
      var rel = linkRel(url);
      return '<a href="' + url + '"' + (ext ? ' target="_blank"' : '') + (rel ? ' rel="' + rel + '"' : '') + '>' + label + '</a>';
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    s = s.replace(/\uE000(\d+)\uE001/g, function (m, i) { return tokens[Number(i)] || ''; });
    return s;
  }

  function isTableSep(l) {
    return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(l);
  }

  function slugifyAttr(text) {
    return String(text || '').toLowerCase().replace(/[^\w\uac00-\ud7af]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  }

  function mdToHtml(md) {
    if (!md) return '';
    var lines = String(md).replace(/\r\n?/g, '\n').split('\n');
    var out = [];
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (!line.trim()) { i++; continue; }

      // code fence
      if (/^```/.test(line.trim())) {
        i++;
        var buf = [];
        while (i < lines.length && !/^```/.test(lines[i].trim())) { buf.push(lines[i]); i++; }
        i++;
        out.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>');
        continue;
      }
      // hr
      if (/^\s*([-*_])\s*\1\s*\1[\s\1]*$/.test(line)) { out.push('<hr>'); i++; continue; }
      // heading
      var hm = line.match(/^(#{1,4})\s+(.+)$/);
      if (hm) {
        var lvl = Math.min(4, Math.max(2, hm[1].length));
        var id = slugifyAttr(hm[2]);
        out.push('<h' + lvl + (id ? ' id="' + id + '"' : '') + '>' + inlineMd(hm[2].trim()) + '</h' + lvl + '>');
        i++; continue;
      }
      // blockquote
      if (/^\s*>\s?/.test(line)) {
        var qb = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) { qb.push(lines[i].replace(/^\s*>\s?/, '')); i++; }
        out.push('<blockquote>' + mdToHtml(qb.join('\n')) + '</blockquote>');
        continue;
      }
      // table
      if (line.indexOf('|') >= 0 && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        var splitRow = function (r) {
          return r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); });
        };
        var head = splitRow(line);
        i += 2;
        var rows = [];
        while (i < lines.length && lines[i].indexOf('|') >= 0 && lines[i].trim()) { rows.push(splitRow(lines[i])); i++; }
        var th = '<div class="table-wrap"><table><thead><tr>' + head.map(function (c) { return '<th>' + inlineMd(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
        th += rows.map(function (r) {
          return '<tr>' + head.map(function (_, idx) { return '<td>' + inlineMd(r[idx] || '') + '</td>'; }).join('') + '</tr>';
        }).join('');
        th += '</tbody></table></div>';
        out.push(th);
        continue;
      }
      // list
      if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
        var ordered = /^\s*\d+\.\s+/.test(line);
        var items = [];
        var j = i;
        while (j < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[j])) {
          var content = lines[j].replace(/^\s*([-*]|\d+\.)\s+/, '');
          var isCheck = /^\[( |x|X)\]\s+/.test(content);
          var checked = false;
          if (isCheck) {
            checked = !/^\[ \]/.test(content);
            content = content.replace(/^\[( |x|X)\]\s+/, '');
          }
          items.push({ html: inlineMd(content), check: isCheck, checked: checked });
          j++;
        }
        var hasCheck = items.some(function (x) { return x.check; });
        if (hasCheck) {
          out.push('<ul class="checklist">' + items.map(function (x) {
            if (x.check) {
              return '<li class="check-item"><span class="chk' + (x.checked ? ' on' : '') + '" aria-hidden="true">' + (x.checked ? '✓' : '') + '</span><span>' + x.html + '</span></li>';
            }
            return '<li class="plain"><span>' + x.html + '</span></li>';
          }).join('') + '</ul>');
        } else if (ordered) {
          out.push('<ol>' + items.map(function (x) { return '<li>' + x.html + '</li>'; }).join('') + '</ol>');
        } else {
          out.push('<ul>' + items.map(function (x) { return '<li>' + x.html + '</li>'; }).join('') + '</ul>');
        }
        i = j; continue;
      }
      // paragraph
      var para = [];
      while (i < lines.length && lines[i].trim() &&
        !/^(#{1,4})\s+/.test(lines[i]) &&
        !/^\s*>\s?/.test(lines[i]) &&
        !/^\s*([-*]|\d+\.)\s+/.test(lines[i]) &&
        !/^```/.test(lines[i].trim()) &&
        !/^\s*([-*_])\s*\1\s*\1[\s\1]*$/.test(lines[i])) {
        if (lines[i].indexOf('|') >= 0 && i + 1 < lines.length && isTableSep(lines[i + 1])) break;
        para.push(inlineMd(lines[i].trim()));
        i++;
      }
      if (para.length) out.push('<p>' + para.join('<br>') + '</p>');
      else i++;
    }
    return out.join('\n');
  }

  /* ---------------- HTML 본문 정리 (HTML 모드) ---------------- */
  function sanitizeHtml(html) {
    var s = String(html == null ? '' : html);
    // <script> 블록·태그 제거 (여러 줄 포함)
    s = s.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
    s = s.replace(/<\/?script\b[^>]*>/gi, '');
    // 인라인 이벤트 핸들러(onclick 등) 제거
    s = s.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    // javascript: URL 무력화
    s = s.replace(/(href|src)\s*=\s*(["'])\s*javascript:[\s\S]*?\2/gi, '$1=$2#$2');
    // style 안의 위험한 CSS 표현만 제거 — 글자 서식(span의 font-family·font-size·color·background-color·padding·border-radius)은 그대로 유지
    s = s.replace(/\sstyle\s*=\s*(?:"[^"]*"|'[^']*')/gi, function (m) {
      return m.replace(/url\s*\([^)]*\)/gi, 'none').replace(/expression\s*\(/gi, '').replace(/javascript\s*:/gi, '');
    });
    return s;
  }

  function bodyToHtml(post) {
    var body = (post && post.body) || '';
    return (post && post.bodyFormat === 'html') ? sanitizeHtml(body) : mdToHtml(body);
  }

  /* ---------------- 본문 자동 요약(검색 설명) ---------------- */
  // 본문(마크다운·HTML)에서 태그·마크다운 기호·연속 공백을 걷어내고 깨끗한 평문을 만든다.
  function stripToPlainText(body, format) {
    var s = String(body == null ? '' : body);
    // 코드 블록·스크립트·스타일·주석은 요약에서 제외
    s = s.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, ' ');
    s = s.replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, ' ');
    s = s.replace(/<!--[\s\S]*?-->/g, ' ');
    if (format !== 'html') {
      s = s.replace(/```[\s\S]*?```/g, ' ');
      s = s.replace(/`([^`]*)`/g, '$1');
      // 이미지·링크는 글자만 남긴다
      s = s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
      s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
      // 표 구분선·구분선(---) 줄 제거
      s = s.replace(/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/gm, ' ');
      s = s.replace(/^\s*([-*_])\s*\1\s*\1[\s\1]*$/gm, ' ');
      // 줄머리 기호 제거
      s = s.replace(/^\s{0,3}#{1,6}\s+/gm, '');
      s = s.replace(/^\s*>\s?/gm, '');
      s = s.replace(/^\s*[-*+]\s+\[[ xX]\]\s+/gm, '');
      s = s.replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '');
      // 인라인 마크다운 기호 제거
      s = s.replace(/\*\*([^*]+)\*\*/g, '$1');
      s = s.replace(/__([^_]+)__/g, '$1');
      s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2');
      s = s.replace(/~~([^~]+)~~/g, '$1');
      // 표 파이프
      s = s.replace(/\|/g, ' ');
    }
    // 인라인 서식 태그는 글자 사이에 공백을 넣지 않고 붙이고, 나머지 태그는 공백으로 바꾼다
    s = s.replace(/<\/?(?:span|strong|b|em|i|u|a|code|small|sup|sub|mark|font)\b[^>]*>/gi, '');
    s = s.replace(/<br\s*\/?>/gi, ' ');
    // 남은 HTML 태그 제거
    s = s.replace(/<[^>]+>/g, ' ');
    // HTML 엔티티 복원
    s = s.replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/&#x27;/gi, "'");
    s = s.replace(/&#(\d+);/g, function (m, n) { var c = parseInt(n, 10); return (c >= 32 && c <= 0x10ffff) ? String.fromCharCode(c) : ' '; });
    s = s.replace(/&#x([0-9a-f]+);/gi, function (m, n) { var c = parseInt(n, 16); return (c >= 32 && c <= 0x10ffff) ? String.fromCharCode(c) : ' '; });
    // 연속 공백 정리
    s = s.replace(/[\s\u00a0]+/g, ' ').trim();
    return s;
  }
  // 앞부분 120~140자의 깔끔한 문장으로 자동 요약한다.
  function autoSummary(body, format, maxLen) {
    var max = maxLen || 140, min = 120;
    var s = stripToPlainText(body, format);
    if (!s) return '';
    if (s.length <= max) return s;
    // 120~140자 구간에 문장 끝(마침표·물음표·느낌표)이 있으면 거기서 자른다.
    var best = '';
    for (var i = min - 1; i < max; i++) {
      var ch = s.charAt(i);
      if ('.!?。！？'.indexOf(ch) >= 0) {
        var nx = s.charAt(i + 1);
        if (!nx || /\s/.test(nx)) best = s.slice(0, i + 1);
      }
    }
    if (best) return best.trim();
    // 아니면 140자 이내의 마지막 공백에서 자르고 말줄임표를 붙인다.
    var cut = s.slice(0, max - 1);
    var sp = cut.lastIndexOf(' ');
    if (sp >= min) cut = cut.slice(0, sp);
    cut = cut.replace(/[\s,;:·•\-–—"'“”‘’(\[]+$/, '');
    return cut + '…';
  }

  /* ---------------- 글별 CTA 수동 입력(override) ---------------- */
  var CTA_FIELDS = ['kicker', 'title', 'description', 'label', 'url'];
  var CTA_FIELD_ALIASES = {
    ctaKicker: 'kicker', ctaTitle: 'title', ctaDesc: 'description', ctaDescription: 'description',
    desc: 'description', ctaBtn: 'label', ctaLabel: 'label', btn: 'label', button: 'label', ctaUrl: 'url'
  };
  // 입력된 값(비어 있지 않은 문자열)만 override로 인정한다. URL은 https://만 허용.
  function normalizeCtaOverride(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (var k in raw) {
      if (!Object.prototype.hasOwnProperty.call(raw, k)) continue;
      var field = CTA_FIELD_ALIASES[k] || (CTA_FIELDS.indexOf(k) >= 0 ? k : '');
      if (!field) continue;
      var v = raw[k];
      if (typeof v !== 'string') continue;
      v = v.trim();
      if (!v) continue;
      if (field === 'url' && !/^https:\/\//i.test(v)) continue;
      out[field] = v;
    }
    return out;
  }
  function postCtaOverride(post) {
    if (!post || typeof post !== 'object') return null;
    var c = post.cta;
    if (!c || typeof c !== 'object') return null;
    var o = normalizeCtaOverride(c);
    return Object.keys(o).length ? o : null;
  }
  function isCtaEnabled(post) {
    if (!post || typeof post !== 'object') return true;
    if (post.cta === false) return false;
    if (post.cta && typeof post.cta === 'object' && post.cta.enabled === false) return false;
    return true;
  }
  // site-config.json 기본 CTA 위에 글이 가진 override 값만 덮어쓴다.
  function resolveCta(cfg, post) {
    var base = (cfg && cfg.cta) || DEFAULT_CONFIG.cta;
    var out = {
      url: base.url || '', label: base.label || '', kicker: base.kicker || '',
      title: base.title || '', description: base.description || ''
    };
    var o = postCtaOverride(post);
    if (o) {
      for (var k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) out[k] = o[k]; }
    }
    return out;
  }
  function ctaBoxHtml(cfg, post) {
    if (!isCtaEnabled(post)) return '';
    var cta = resolveCta(cfg, post);
    if (!cta.url) return '';
    var custom = postCtaOverride(post) ? ' data-cta-custom="1"' : '';
    var href = /^https?:\/\//i.test(cta.url) ? cta.url : '#';
    return '<aside class="cta-box" aria-label="관련 안내"' + custom + '>' +
      '<p class="cta-kicker" data-cfg="ctaKicker">' + esc(cta.kicker || '') + '</p>' +
      '<p class="cta-title" data-cfg="ctaTitle">' + esc(cta.title || '') + '</p>' +
      '<p class="cta-desc" data-cfg="ctaDesc">' + esc(cta.description || '') + '</p>' +
      '<a class="cta-btn" data-cfg="ctaButton" href="' + escapeAttr(href) + '" target="_blank" rel="' + CTA_LINK_REL + '">' + esc(cta.label || '자세히 보기') + ' →</a>' +
      '</aside>';
  }

  /* ---------------- 예약 발행 필터 ---------------- */
  // status가 scheduled이고 publishAt이 아직 미래면 목록·피드에서 숨긴다.
  // 시각이 지나면 별도 빌드 없이도 자동으로 노출된다.
  function publishTs(post) {
    if (!post || typeof post !== 'object') return NaN;
    if (post.status !== 'scheduled' || !post.publishAt) return NaN;
    var t = Date.parse(String(post.publishAt));
    return isNaN(t) ? NaN : t;
  }
  function isScheduledHidden(post, now) {
    var t = publishTs(post);
    if (isNaN(t)) return false;
    return t > (now == null ? Date.now() : now);
  }
  function isPublished(post, now) { return !isScheduledHidden(post, now); }
  function visiblePosts(list, now) {
    return (list || []).filter(function (p) { return p && !isScheduledHidden(p, now); });
  }

  /* ---------------- KST 예약 시각 유틸 ---------------- */
  function pad2(n) { return String(n).padStart(2, '0'); }
  function utcPartsKst(ms) {
    var d = new Date(ms + 9 * 3600 * 1000);
    return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() };
  }
  // <input type="datetime-local"> 값(YYYY-MM-DDTHH:mm) → KST(+09:00) ISO 문자열
  function kstInputToIso(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(v == null ? '' : v).trim());
    if (!m) return '';
    var iso = m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':00+09:00';
    return isNaN(Date.parse(iso)) ? '' : iso;
  }
  // 저장된 ISO(publishAt) → datetime-local 값(YYYY-MM-DDTHH:mm, KST 기준)
  function isoToKstInput(iso) {
    var s = String(iso == null ? '' : iso).trim();
    if (!s) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(s);
    if (m && /\+09:?00$/.test(s)) return m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5];
    if (m && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)) return m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5];
    var t = Date.parse(s);
    if (isNaN(t)) return m ? m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] : '';
    var p = utcPartsKst(t);
    return p.y + '-' + pad2(p.mo) + '-' + pad2(p.d) + 'T' + pad2(p.h) + ':' + pad2(p.mi);
  }
  function fmtKstDateTime(iso) {
    var v = isoToKstInput(iso);
    return v ? v.replace('T', ' ').slice(0, 16) : '';
  }

  /* ---------------- 사이트 설정 동적 반영 ---------------- */
  function applyConfig(cfg) {
    if (!cfg) return;
    document.querySelectorAll('[data-cfg="siteTitle"]').forEach(function (el) { el.textContent = cfg.siteTitle || 'MIORAVE'; });
    document.querySelectorAll('[data-cfg="siteSubtitle"]').forEach(function (el) { el.textContent = cfg.siteSubtitle || ''; });
    document.querySelectorAll('[data-cfg="siteDescription"]').forEach(function (el) { el.textContent = cfg.siteDescription || ''; });

    // 공지 배너
    var banner = document.getElementById('noticeBanner');
    if (banner) {
      var n = cfg.notice || {};
      if (n.enabled && String(n.text || '').trim()) {
        banner.hidden = false;
        banner.innerHTML = '<div class="notice-inner">' +
          '<span class="notice-badge">공지</span>' +
          '<span class="notice-text">' + esc(n.text) + '</span>' +
          (n.linkUrl ? '<a class="notice-link" href="' + escapeAttr(safeUrl(n.linkUrl)) + '"' + (isExternalUrl(n.linkUrl) ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + esc(n.linkText || '자세히 보기') + ' →</a>' : '') +
          '</div>';
      } else {
        banner.hidden = true;
        banner.innerHTML = '';
      }
    }

    // 정적 헤더 카테고리 링크(선택)
    document.querySelectorAll('[data-cfg="categoryTabs"]').forEach(function (el) {
      var cur = el.getAttribute('data-current') || '';
      var html = '<a class="cat-tab' + (cur === '' ? ' active' : '') + '" href="/">전체</a>';
      (cfg.categories || []).forEach(function (c) {
        html += '<a class="cat-tab' + (cur === c ? ' active' : '') + '" href="/?cat=' + encodeURIComponent(c) + '">' + esc(c) + '</a>';
      });
      el.innerHTML = html;
    });

    // 패밀리 사이트
    document.querySelectorAll('[data-cfg="familyGrid"]').forEach(function (el) {
      el.innerHTML = (cfg.familySites || []).map(function (f) {
        var ext = isExternalUrl(f.url);
        return '<a class="family-card" href="' + escapeAttr(safeUrl(f.url)) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' +
          '<span class="f-tag">' + esc(f.tag || '') + '</span>' +
          '<h3>' + esc(f.name || '') + '</h3>' +
          '<p>' + esc(f.desc || '') + '</p>' +
          '<span class="f-host">' + esc(f.host || '') + '</span>' +
          '<span class="f-go">방문하기 →</span>' +
          '</a>';
      }).join('');
    });

    // CTA (글별 수동 입력으로 만들어진 상자(data-cta-custom)는 건드리지 않는다)
    var cta = cfg.cta || DEFAULT_CONFIG.cta;
    function inCustomCta(el) { return !!(el.closest && el.closest('[data-cta-custom]')); }
    document.querySelectorAll('[data-cfg="ctaKicker"]').forEach(function (el) { if (inCustomCta(el)) return; el.textContent = cta.kicker || ''; });
    document.querySelectorAll('[data-cfg="ctaTitle"]').forEach(function (el) { if (inCustomCta(el)) return; el.textContent = cta.title || ''; });
    document.querySelectorAll('[data-cfg="ctaDesc"]').forEach(function (el) { if (inCustomCta(el)) return; el.textContent = cta.description || ''; });
    document.querySelectorAll('[data-cfg="ctaButton"]').forEach(function (el) {
      if (inCustomCta(el)) return;
      if (el.tagName === 'A') {
        el.href = cta.url || '#';
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', CTA_LINK_REL);
        el.textContent = (cta.label || '자세히 보기') + ' →';
      } else {
        el.textContent = cta.label || '자세히 보기';
      }
    });

    // 문의 이메일
    document.querySelectorAll('[data-cfg="contactEmail"]').forEach(function (el) {
      if (el.tagName === 'A') { el.href = 'mailto:' + (cfg.contactEmail || ''); el.textContent = cfg.contactEmail || ''; }
      else el.textContent = cfg.contactEmail || '';
    });

    // 홈 <title>
    var titleEl = document.querySelector('[data-cfg="homeTitle"]');
    if (titleEl) titleEl.textContent = (cfg.siteTitle || 'MIORAVE') + ' | ' + (cfg.siteSubtitle || '');

    // 메타 description 갱신 (홈)
    var metaDesc = document.querySelector('meta[name="description"][data-cfg-meta="siteDescription"]');
    if (metaDesc) metaDesc.setAttribute('content', cfg.siteDescription || '');
  }

  function fmtDate(d) {
    if (!d) return '';
    var s = String(d).slice(0, 10);
    var parts = s.split('-');
    if (parts.length !== 3) return s;
    return parts[0] + '.' + parts[1] + '.' + parts[2];
  }

  function readTimeOf(post) {
    if (post && post.readTime) return post.readTime;
    var text = (post && post.body) || '';
    return Math.max(1, Math.round(text.replace(/\s/g, '').length / 450));
  }

  function postHref(post) {
    if (!post) return '/';
    return post.hasStaticPage === false ? '/post/?id=' + encodeURIComponent(post.slug) : '/posts/' + encodeURIComponent(post.slug) + '/';
  }

  window.MIORAVE = {
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    fetchConfig: fetchConfig,
    mergeConfig: mergeConfig,
    applyConfig: applyConfig,
    esc: esc,
    escapeAttr: escapeAttr,
    safeUrl: safeUrl,
    linkRel: linkRel,
    isExternalUrl: isExternalUrl,
    catClass: catClass,
    mdToHtml: mdToHtml,
    sanitizeHtml: sanitizeHtml,
    sanitizeInlineStyle: sanitizeInlineStyle,
    bodyToHtml: bodyToHtml,
    stripToPlainText: stripToPlainText,
    autoSummary: autoSummary,
    ctaBoxHtml: ctaBoxHtml,
    resolveCta: resolveCta,
    postCtaOverride: postCtaOverride,
    normalizeCtaOverride: normalizeCtaOverride,
    isCtaEnabled: isCtaEnabled,
    CTA_LINK_REL: CTA_LINK_REL,
    publishTs: publishTs,
    isScheduledHidden: isScheduledHidden,
    isPublished: isPublished,
    visiblePosts: visiblePosts,
    kstInputToIso: kstInputToIso,
    isoToKstInput: isoToKstInput,
    fmtKstDateTime: fmtKstDateTime,
    fmtDate: fmtDate,
    readTimeOf: readTimeOf,
    postHref: postHref
  };

  // URL 복사 버튼 (위임)
  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-copy-url]') : null;
    if (!btn) return;
    var url = btn.getAttribute('data-copy-url') || location.href;
    var original = btn.getAttribute('data-label') || btn.textContent;
    btn.setAttribute('data-label', original);
    function done() {
      btn.classList.add('copied');
      btn.textContent = '✓ 복사됨';
      setTimeout(function () { btn.classList.remove('copied'); btn.textContent = original; }, 1800);
    }
    function fallback() {
      var t = document.createElement('textarea');
      t.value = url; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); done(); } catch (err) { window.prompt('URL을 복사하세요', url); }
      document.body.removeChild(t);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(done).catch(fallback);
    } else { fallback(); }
  });

  // 자동 적용 (모든 공개 페이지)
  if (document.documentElement.hasAttribute('data-miorave-auto-config')) {
    fetchConfig().then(applyConfig);
  }
})();
