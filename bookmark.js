// === bookmark.js (303 大卷標準格式專用定案版 - 支援單字/片語/整句收藏) ===
const CONFIG = {
  // 👇 請替換成你部署的 Google Apps Script 網址
  GAS_URL: "https://script.google.com/macros/s/AKfycbz4d11mhhpKrOul0U05G5J0MyrAODB9byZeOzfSeyd005XPf6m1jMSrAeuqgULevn5q/exec",
  REVIEW_PAGE_URL: "review.html"
};

(function () {
  const STORAGE_KEY = "kghs_exam_bookmarks_v1";
  const STUDENT_KEY = "kghs_student_id";
  const examTitle = (document.querySelector(".top h1")?.innerText || document.title || "未命名考卷").trim();

  function getLocalData() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { questions: [], vocab: [] }; }
    catch { return { questions: [], vocab: [] }; }
  }
  function saveLocalData(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    updateUI();
  }
  function getStudentId() {
    return localStorage.getItem(STUDENT_KEY) || "";
  }

  async function syncToCloud(action, itemType, item) {
    const studentId = getStudentId();
    if (!studentId || !CONFIG.GAS_URL.startsWith("https://script.google.com")) return;
    showToast("☁️ 雲端同步中...");
    try {
      await fetch(CONFIG.GAS_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action, studentId, itemType, item })
      });
      showToast("✅ 已儲存並同步至雲端");
    } catch (e) {
      showToast("⚠️ 離線狀態，已先儲存於本機");
    }
  }

  async function pullFromCloud() {
    const studentId = getStudentId();
    if (!studentId) return showToast("請先輸入學號或暱稱！");
    if (!CONFIG.GAS_URL.startsWith("https://script.google.com")) return showToast("⚠️ 尚未設定雲端網址，目前僅使用本機儲存");
    showToast("🔄 正在從雲端同步標記...");
    try {
      const res = await fetch(`${CONFIG.GAS_URL}?studentId=${encodeURIComponent(studentId)}`);
      const cloudData = await res.json();
      if (cloudData.status === "ok") {
        saveLocalData({ questions: cloudData.questions || [], vocab: cloudData.vocab || [] });
        showToast("✅ 雲端同步完成！");
      }
    } catch (e) {
      showToast("⚠️ 無法連線雲端，目前顯示本機紀錄");
    }
  }

  const style = document.createElement("style");
  style.textContent = `
    .bm-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-left: auto; }
    .bm-input { padding: 4px 10px; border: 1px solid var(--line); border-radius: 99px; background: var(--card); color: var(--fg); font-size: .84rem; width: 125px; outline: none; }
    .bm-input:focus { border-color: var(--acc); }
    .bm-nav-link { padding: 5px 12px; border-radius: 99px; background: var(--acc) !important; color: #fff !important; font-weight: 600; text-decoration: none; font-size: .86rem; display: inline-flex; align-items: center; gap: 4px; border: none !important; }
    .bm-star-btn { padding: 2px 10px; border-radius: 99px; border: 1px solid var(--line); background: var(--bg); color: var(--mut); font-size: .8rem; cursor: pointer; transition: .15s; margin-left: 4px; }
    .bm-star-btn:hover { border-color: var(--acc); color: var(--acc); }
    .bm-star-btn.saved { background: var(--hl); border-color: var(--acc); color: var(--acc); font-weight: 700; }
    .bm-popup { position: absolute; z-index: 9999; background: var(--fg); color: var(--bg); padding: 6px 14px; border-radius: 99px; font-size: .86rem; font-weight: 600; cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,0.25); display: none; transform: translate(-50%, -100%); margin-top: -10px; white-space: nowrap; user-select: none; }
    .bm-toast { position: fixed; bottom: 20px; right: 20px; background: var(--fg); color: var(--bg); padding: 8px 16px; border-radius: 99px; font-size: .86rem; z-index: 9999; opacity: 0; transition: opacity .25s; pointer-events: none; box-shadow: 0 4px 12px rgba(0,0,0,.2); max-width: 85vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  `;
  document.head.appendChild(style);

  const nav = document.getElementById("nav");
  if (nav) {
    const bmBar = document.createElement("div");
    bmBar.className = "bm-bar";
    bmBar.innerHTML = `
      <input type="text" class="bm-input" id="bm-sid" placeholder="👤 學號/暱稱同步" value="${getStudentId()}">
      <button type="button" id="bm-sync-btn">🔄 同步</button>
      <a href="${CONFIG.REVIEW_PAGE_URL}" class="bm-nav-link">📚 複習本 (<span id="bm-total">0</span>)</a>
    `;
    nav.appendChild(bmBar);

    document.getElementById("bm-sid").addEventListener("change", (e) => {
      localStorage.setItem(STUDENT_KEY, e.target.value.trim());
      pullFromCloud();
    });
    document.getElementById("bm-sync-btn").addEventListener("click", pullFromCloud);
  }

  const toast = document.createElement("div");
  toast.className = "bm-toast";
  document.body.appendChild(toast);
  let toastTimer;
  function showToast(msg) {
    toast.textContent = msg;
    toast.style.opacity = "1";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.style.opacity = "0"; }, 2400);
  }

  function injectQuestionButtons() {
    document.querySelectorAll("details.q").forEach((det) => {
      const summary = det.querySelector("summary");
      if (!summary || summary.querySelector(".bm-star-btn")) return;

      const qNumText = summary.querySelector(".n")?.innerText.trim() || det.id.replace("q", "");
      const qId = `${examTitle}_Q${qNumText}`.replace(/\s+/g, "_");
      det.setAttribute("data-bm-qid", qId);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bm-star-btn";
      btn.setAttribute("data-bm-btn", qId);

      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();

        const data = getLocalData();
        const idx = data.questions.findIndex(q => q.id === qId);

        if (idx >= 0) {
          const removed = data.questions.splice(idx, 1)[0];
          saveLocalData(data);
          showToast(`已取消標記 第 ${qNumText} 題`);
          syncToCloud("delete", "question", removed);
        } else {
          const clone = det.cloneNode(true);
          clone.querySelector(".bm-star-btn")?.remove();

          const note = prompt(`【標記第 ${qNumText} 題】\n可輸入這題的個人筆記（直接按確定可略過）：`, "");
          if (note === null) return;

          const newItem = {
            id: qId,
            examTitle,
            qNum: `第 ${qNumText} 題`,
            htmlContent: clone.innerHTML,
            note: note.trim(),
            timestamp: Date.now()
          };
          data.questions.push(newItem);
          saveLocalData(data);
          showToast(`⭐ 已將 第 ${qNumText} 題 加入複習本`);
          syncToCloud("upsert", "question", newItem);
        }
      });

      const ansEl = summary.querySelector(".ans");
      if (ansEl) summary.insertBefore(btn, ansEl);
      else summary.appendChild(btn);
    });
    updateUI();
  }

  function updateUI() {
    const data = getLocalData();
    const totalEl = document.getElementById("bm-total");
    if (totalEl) totalEl.textContent = data.questions.length + data.vocab.length;

    document.querySelectorAll(".bm-star-btn").forEach(btn => {
      const qId = btn.getAttribute("data-bm-btn");
      const saved = data.questions.some(q => q.id === qId);
      btn.classList.toggle("saved", saved);
      btn.textContent = saved ? "★ 已標記" : "☆ 標記此題";
    });
  }

  // === 反白收藏：支援單字 / 片語 / 整句 ===
  const popup = document.createElement("div");
  popup.className = "bm-popup";
  popup.textContent = "➕ 收藏單字 / 片語 / 整句";
  document.body.appendChild(popup);

  let selWord = "";
  let selType = "單字";
  let selEnSentence = "";
  let selZhSentence = "";

  function classifySelection(text) {
    const words = text.split(/\s+/).filter(Boolean);
    const hasSentenceEnd = /[.?!。？！]$/.test(text);
    if (words.length === 1 && !hasSentenceEnd) return "單字";
    if (words.length <= 5 && !hasSentenceEnd && text.length <= 45) return "片語";
    return "整句";
  }

  function getElementFromNode(node) {
    if (!node) return null;
    return node.nodeType === 3 ? node.parentElement : node;
  }

  function handleSelection(e) {
    if (popup.contains(e.target)) return;
    if (e.target && e.target.closest && e.target.closest("input, textarea, [contenteditable='true']")) {
      popup.style.display = "none";
      return;
    }

    setTimeout(() => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) {
        popup.style.display = "none";
        return;
      }

      const text = sel.toString().replace(/\s+/g, " ").trim();
      if (text.length >= 2 && text.length <= 600) {
        selWord = text;
        selType = classifySelection(text);

        const anchorEl = getElementFromNode(sel.anchorNode);
        const sentenceBlock = anchorEl?.closest(".s, .stem");
        const transBlock = anchorEl?.closest("#pas-trans .para, #pas-trans .s");

        if (sentenceBlock) {
          selEnSentence = (sentenceBlock.querySelector(".en")?.innerText || "")
            .replace(/^參考譯文：\s*/, "")
            .replace(/\s+/g, " ")
            .trim();
          selZhSentence = (sentenceBlock.querySelector(".zh")?.innerText || "").trim();
        } else if (transBlock) {
          selEnSentence = (transBlock.querySelector(".trans-ans")?.innerText || text)
            .replace(/\s+/g, " ")
            .trim();
          selZhSentence = (transBlock.querySelector(".prompt-text")?.innerText || "").trim();
        } else {
          const fallbackBlock = anchorEl?.closest("li, .clue, p, div");
          selEnSentence = (fallbackBlock?.innerText || text).replace(/\s+/g, " ").trim();
          selZhSentence = "";
        }

        popup.textContent = `➕ 收藏${selType}`;

        const rect = sel.getRangeAt(0).getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const clampedX = Math.max(80, Math.min(window.innerWidth - 80, centerX));
        popup.style.left = `${clampedX + window.scrollX}px`;
        popup.style.top = `${rect.top + window.scrollY}px`;
        popup.style.display = "block";
      } else {
        popup.style.display = "none";
      }
    }, 15);
  }

  document.addEventListener("mouseup", handleSelection);
  document.addEventListener("touchend", handleSelection);

  popup.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    popup.style.display = "none";

    // 若反白整句且與原句幾乎相同，避免重複儲存相同例句
    const isFullSentenceMatch =
      selType === "整句" &&
      selEnSentence &&
      (selEnSentence === selWord || selWord.length >= selEnSentence.length * 0.9);

    const finalContext = isFullSentenceMatch ? "" : selEnSentence;
    const defaultNote = selZhSentence ? `句意：${selZhSentence}` : "";

    const promptMsg =
      selType === "整句"
        ? `【收藏整句】\n句子：${selWord}\n\n請輸入句型筆記或翻譯（已自動帶入原句中譯，可直接修改）：`
        : `【收藏${selType}】\n字詞：${selWord}\n例句：${selEnSentence}\n\n請輸入字義或筆記（已自動帶入原句中譯，可直接修改）：`;

    const note = prompt(promptMsg, defaultNote);
    if (note === null) return;

    const data = getLocalData();
    const newItem = {
      id: "v_" + Date.now(),
      examTitle,
      category: selType,
      word: selWord,
      contextSentence: finalContext,
      note: note.trim(),
      timestamp: Date.now()
    };
    data.vocab.push(newItem);
    saveLocalData(data);
    window.getSelection().removeAllRanges();

    const preview = selWord.length > 24 ? selWord.slice(0, 24) + "…" : selWord;
    showToast(`⭐ 已收藏${selType}「${preview}」`);
    syncToCloud("upsert", "vocab", newItem);
  });

  injectQuestionButtons();
})();

/* === 自動加入「🤖 複製問 AI」按鈕（支援混合題完整上下文） === */
(function initAskAIButtons() {
  // 1. 注入按鈕樣式與練習模式防劇透規則
  const style = document.createElement('style');
  style.textContent = `
    .ai-copy-btn {
      padding: 2px 9px;
      margin-left: 6px;
      border: 1px solid var(--acc, #9a3b2e);
      border-radius: 99px;
      background: var(--card, #fff);
      color: var(--acc, #9a3b2e);
      font-size: 0.78rem;
      font-weight: 700;
      cursor: pointer;
      line-height: 1.5;
      transition: all 0.15s ease;
    }
    .ai-copy-btn:hover {
      background: var(--acc, #9a3b2e);
      color: #fff;
    }
    .ai-copy-btn.copied {
      background: var(--ok, #1f7a4d);
      border-color: var(--ok, #1f7a4d);
      color: #fff;
    }
    /* 練習模式且尚未批改前隱藏按鈕，避免劇透 */
    body.practice-mode details.q:not(.graded) .ai-copy-btn,
    body.practice-mode .pas:not(.graded) .ai-copy-btn {
      display: none !important;
    }
  `;
  document.head.appendChild(style);

  // 2. 將含黃底答案(.bl)的區塊還原成乾淨的空格文字
  function getCleanText(el) {
    if (!el) return '';
    const clone = el.cloneNode(true);
    clone.querySelectorAll('.zh, .note, .ai-copy-btn').forEach(node => node.remove());
    clone.querySelectorAll('.bl').forEach(bl => {
      const qNum = bl.getAttribute('data-q');
      bl.replaceWith(qNum ? ` ____(第${qNum}題)____ ` : ' ____ ');
    });
    return clone.textContent.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  }

  // 3. 往上收集「整個題組」所有的文章區塊（支援克漏字、閱測、以及多段/含圖表的混合題）
  function findParentPassages(qEl) {
    const passages = [];
    let prev = qEl.previousElementSibling;
    let foundPas = false;

    while (prev) {
      if (prev.tagName === 'H2' || prev.classList.contains('grade-box')) break;
      if (foundPas && prev.matches('details.q')) break;

      if (prev.classList.contains('pas') && prev.id !== 'pas-trans') {
        passages.unshift(prev);
        foundPas = true;
      }
      prev = prev.previousElementSibling;
    }
    return passages;
  }

  // 4. 擷取單一文章區塊的乾淨內容（自動相容 .en、.prompt-text 與表格）
  function extractPassageText(pasEl) {
    const title = pasEl.querySelector('h3')?.textContent.trim() || '';
    const blocks = pasEl.querySelectorAll('.en, .prompt-text, table');
    let body = '';

    if (blocks.length > 0) {
      body = Array.from(blocks).map(el => getCleanText(el)).filter(Boolean).join('\n');
    } else {
      const clone = pasEl.cloneNode(true);
      clone.querySelectorAll('h3').forEach(h => h.remove());
      body = getCleanText(clone);
    }
    return title ? `${title}\n${body}` : body;
  }

  // 5. 寫入剪貼簿（含舊版瀏覽器備援）
  function copyText(text, btn) {
    const done = () => {
      const orig = btn.textContent;
      btn.textContent = '✅ 已複製，去貼給 AI';
      btn.classList.add('copied');
      setTimeout(() => {
        btn.textContent = orig;
        btn.classList.remove('copied');
      }, 1600);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, callback) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    callback();
  }

  // 6. 幫所有題目卡片 (details.q，含選擇題與混合題) 加上按鈕
  function attachToQuestions() {
    document.querySelectorAll('details.q').forEach(qEl => {
      const summary = qEl.querySelector('summary');
      if (!summary || summary.querySelector('.ai-copy-btn')) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ai-copy-btn';
      btn.textContent = '🤖 複製問 AI';

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();

        const qNum = qEl.querySelector('.n')?.textContent.trim() || '';
        const ans = qEl.querySelector('.ans')?.textContent.replace('答案：', '').trim() || '';

        const stemEl = qEl.querySelector('.stem');
        const stemText = stemEl ? getCleanText(stemEl) : '';

        const opts = Array.from(qEl.querySelectorAll('ul.op li')).map(li => {
          const b = li.querySelector('b');
          return b ? b.textContent.trim() : '';
        }).filter(Boolean).join('\n');

        const pasList = findParentPassages(qEl);
        const pasText = pasList.map(extractPassageText).filter(Boolean).join('\n\n');

        let prompt = `你是一位台灣高中英文老師，請用繁體中文、簡潔好懂的方式回答我的問題。\n\n`;
        if (pasText) {
          prompt += `【文章與題組上下文】\n${pasText}\n\n`;
        }
        if (stemText) {
          prompt += `【第 ${qNum} 題題目】\n${stemText}\n\n`;
        } else {
          prompt += `【題號】第 ${qNum} 題\n\n`;
        }
        if (opts) {
          prompt += `【選項】\n${opts}\n`;
        }
        if (ans) {
          prompt += `【標準答案】${ans}\n\n`;
        }
        prompt += `【我的問題】\n這題為什麼不能選（ ）／為什麼不能寫「  」？`;

        copyText(prompt, btn);
      });

      summary.appendChild(btn);
    });

    // 7. 幫中譯英 (#pas-trans) 加上專屬按鈕
    const transEl = document.getElementById('pas-trans');
    if (transEl && !transEl.querySelector('.ai-copy-btn')) {
      const h3 = transEl.querySelector('h3');
      if (h3) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ai-copy-btn';
        btn.textContent = '🤖 複製翻譯題問 AI';

        btn.addEventListener('click', () => {
          const prompts = Array.from(transEl.querySelectorAll('.prompt-text')).map(el => el.textContent.trim()).join('\n');
          const answers = Array.from(transEl.querySelectorAll('.trans-ans')).map(el => el.textContent.trim()).join('\n');

          const text = `你是一位台灣高中英文老師，請用繁體中文批改並回答我的中譯英問題。\n\n` +
            `【題目】\n${prompts}\n\n` +
            (answers ? `【參考正解】\n${answers}\n\n` : '') +
            `【我的寫法與問題】\n如果我寫成「  」，這樣對嗎？哪裡需要修改？`;

          copyText(text, btn);
        });
        h3.appendChild(btn);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachToQuestions);
  } else {
    attachToQuestions();
  }
})();
// === 上方導覽列與各章節按鈕列：自動隱藏 ===
(function initAutoHideBars() {
  // 1. 自動找出所有置頂 sticky 的導覽列與章節按鈕列（不只抓第一個 nav）
  const bars = Array.from(document.querySelectorAll('nav, header, div, section')).filter(el => {
    const st = window.getComputedStyle(el);
    const topVal = parseInt(st.top, 10);
    return st.position === 'sticky' && !isNaN(topVal) && topVal >= 0 && topVal <= 150;
  });

  // 確保所有 <nav> 都有納入
  document.querySelectorAll('nav').forEach(n => {
    if (!bars.includes(n)) bars.push(n);
  });

  if (bars.length === 0) return;

  // 2. 注入隱藏樣式（多往上推 150px，確保第二排章節列也完全移出畫面）
  const style = document.createElement('style');
  style.textContent = `
    .auto-hide-bar {
      transition: transform 0.25s ease-in-out !important;
      will-change: transform;
    }
    .auto-hide-bar.nav-hidden {
      transform: translateY(calc(-100% - 150px)) !important;
      pointer-events: none;
    }
  `;
  document.head.appendChild(style);

  bars.forEach(bar => bar.classList.add('auto-hide-bar'));

  const hideAll = () => bars.forEach(b => b.classList.add('nav-hidden'));
  const showAll = () => bars.forEach(b => b.classList.remove('nav-hidden'));

  let lastY = window.scrollY;
  let ticking = false;
  let ignoreScrollUntil = 0;

  const TOP_SAFE_ZONE = 80; // 距離頁面頂端 80px 內永遠顯示
  const HIDE_DELTA = 15;    // 往下滑超過 15px 才隱藏
  const SHOW_DELTA = 12;    // 往上滑超過 12px 才顯示

  // 3. 點擊各章節跳轉按鈕後，自動隱藏避免擋住標題
  bars.forEach(bar => {
    bar.addEventListener('click', (e) => {
      const btn = e.target.closest('a[href^="#"], button');
      if (!btn) return;
      // 排除「切換練習模式」與「標記完成」這兩顆功能鍵，只針對章節跳轉收起
      if (btn.id === 'pm-toggle' || btn.id === 'complete-btn') return;

      ignoreScrollUntil = Date.now() + 600;
      setTimeout(() => {
        if (window.scrollY > TOP_SAFE_ZONE) hideAll();
        lastY = window.scrollY;
      }, 80);
    });
  });

  // 4. 捲動偵測
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;

    window.requestAnimationFrame(() => {
      const currentY = window.scrollY;
      if (Date.now() < ignoreScrollUntil) {
        lastY = currentY;
        ticking = false;
        return;
      }

      const diff = currentY - lastY;

      if (currentY <= TOP_SAFE_ZONE) {
        showAll();
        lastY = currentY;
      } else if (diff > HIDE_DELTA) {
        hideAll();
        lastY = currentY;
      } else if (diff < -SHOW_DELTA) {
        showAll();
        lastY = currentY;
      }

      ticking = false;
    });
  }, { passive: true });
})();
