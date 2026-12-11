(function () {
  'use strict';

  var STORAGE_KEY = 'yuqiao_data_v1';
  var WEATHER_CACHE_KEY = 'yuqiao_weather_cache_v1';
  var GEO_CACHE_KEY = 'yuqiao_geo_cache_v1';
  var WEATHER_TTL_MS = 2 * 60 * 60 * 1000;
  var HOT_RESEARCH_CACHE_KEY = 'yuqiao_hot_research_v1';
  var HOT_RESEARCH_TTL_MS = 2 * 60 * 60 * 1000;
  var TOPIC_TAGS = ['轻松日常', '兴趣深聊', '推进关系'];
  var HOT_TOPIC_TAGS = ['热点新闻', '当地演出', '热门餐厅'];

  var SCENES = ['刚下班', '周末闲聊', '冷场破冰', '准备约见', '延续上次'];
  var STAGES = ['初识破冰', '逐渐熟悉', '准备约见', '见面升温'];
  var PACES = ['慢热简短', '正常互动', '健谈爱分享'];
  var TONES = ['随和接地气', '幽默调侃', '温暖真诚'];
  var PROVIDERS = [
    { id: 'deepseek', label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    { id: 'zhipu', label: '智谱 GLM', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
    { id: 'siliconflow', label: '硅基流动', baseUrl: 'https://api.siliconflow.cn/v1', model: 'Qwen/Qwen2.5-7B-Instruct' },
    { id: 'qwen', label: '通义千问', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
    { id: 'custom', label: '自定义', baseUrl: '', model: '' }
  ];
  var HOT_PROVIDERS = [
    { id: 'reuse', label: '复用主模型', baseUrl: '', model: '' },
    { id: 'qwen', label: '通义千问', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
    { id: 'zhipu', label: '智谱 GLM', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
    { id: 'custom', label: '自定义', baseUrl: '', model: '' }
  ];

  function getDefaultSceneByTime() {
    var day = new Date().getDay();
    if (day === 0 || day === 6) return '周末闲聊';
    return '刚下班';
  }

  var currentTab = 'today';
  var tabScrollTop = { today: 0, matches: 0, settings: 0 };
  var currentTopicMode = 'personal';
  var selectedScene = getDefaultSceneByTime();
  var historyFilterMatchId = 'all';
  var notesExpanded = false;
  var editingNoteId = null;
  var noteDrafts = {};
  var editingNoteDraft = '';
  var toastTimer = null;
  var topBarSyncTimer = null;
  var keyboardSyncTimer = null;
  var confirmSheetAction = null;
  var isGenerating = false;
  var isTestingAi = false;
  var isTestingHotAi = false;

  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function formatShortDate(date) {
    var d = date || new Date();
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function getTodayIsoDate() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function formatFullDate() {
    var d = new Date();
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function getTimeContextLabel() {
    var now = new Date();
    var days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    var h = now.getHours();
    var period = h < 11 ? '早' : (h < 14 ? '午' : (h < 18 ? '下午' : '晚'));
    return days[now.getDay()] + period;
  }

  function createDefaultData() {
    var matchId = 'match_demo_lin';
    return {
      activeMatchId: matchId,
      ui: {
        topicMode: 'personal',
        selectedScene: getDefaultSceneByTime()
      },
      me: {
        city: '上海',
        district: '浦东新区',
        job: '产品运营',
        interests: '徒步、做饭、看悬疑电影',
        tone: '随和接地气'
      },
      ai: {
        provider: 'deepseek',
        baseUrl: 'https://api.deepseek.com/v1',
        model: 'deepseek-chat',
        apiKey: ''
      },
      hotAi: {
        provider: 'reuse',
        baseUrl: '',
        model: '',
        apiKey: ''
      },
      matches: [
        {
          id: matchId,
          name: '林小姐',
          city: '杭州',
          district: '西湖区',
          stage: '逐渐熟悉',
          pace: '正常互动',
          traits: '胶片摄影、养了一只橘猫、喜欢清淡日料',
          avoid: '不爱聊加班和催婚',
          notes: [
            { id: 'n_1', date: '12月8日', ts: 1733660000000, text: '发朋友圈吐槽项目赶工，配了张公司楼下晚霞图' },
            { id: 'n_2', date: '12月6日', ts: 1733480000000, text: '微信聊到她上周想去城西看胶片摄影展，还没来得及去' },
            { id: 'n_3', date: '12月3日', ts: 1733220000000, text: '她说家里橘猫叫大橘，最近换粮有点挑食' }
          ],
          todayTopics: [
            {
              id: 't_1',
              tag: '轻松日常',
              opener: '看杭州晚上在下小雨，你下班到家没，我这边风吹得挺凉',
              followup: '她说淋雨或难打车就顺着聊下班堵车，自然问一句晚饭吃了啥',
              talked: false
            },
            {
              id: 't_2',
              tag: '兴趣深聊',
              opener: '城西那个胶片展你去了吗，看网上说周末排队挺久',
              followup: '去了就问最喜欢哪组照片，没去就顺口聊她平时爱拍街景还是风景',
              talked: false
            },
            {
              id: 't_3',
              tag: '推进关系',
              opener: '城西那家手工乌冬面你吃过没，看评价不错，周末想去试试',
              followup: '她要是推荐别的店，直接顺话约下次一起去尝',
              talked: true
            }
          ],
          todayHotTopics: [],
          todayHotDate: '',
          history: []
        }
      ]
    };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        var initial = createDefaultData();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
        return initial;
      }
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.matches)) {
        return createDefaultData();
      }
      if (!parsed.hotAi || typeof parsed.hotAi !== 'object') {
        parsed.hotAi = { provider: 'reuse', baseUrl: '', model: '', apiKey: '' };
      }
      if (!parsed.ui || typeof parsed.ui !== 'object') {
        parsed.ui = { topicMode: 'personal', selectedScene: getDefaultSceneByTime() };
      } else {
        if (parsed.ui.topicMode !== 'personal' && parsed.ui.topicMode !== 'hot') {
          parsed.ui.topicMode = 'personal';
        }
        if (typeof parsed.ui.selectedScene !== 'string' ||
            (parsed.ui.selectedScene !== '' && SCENES.indexOf(parsed.ui.selectedScene) === -1)) {
          parsed.ui.selectedScene = getDefaultSceneByTime();
        }
      }
      for (var i = 0; i < parsed.matches.length; i++) {
        if (!Array.isArray(parsed.matches[i].todayHotTopics)) parsed.matches[i].todayHotTopics = [];
        if (typeof parsed.matches[i].todayHotDate !== 'string') parsed.matches[i].todayHotDate = '';
      }
      return parsed;
    } catch (e) {
      return createDefaultData();
    }
  }

  var state = loadState();
  if (state.ui) {
    currentTopicMode = state.ui.topicMode === 'hot' ? 'hot' : 'personal';
    selectedScene = typeof state.ui.selectedScene === 'string' ? state.ui.selectedScene : getDefaultSceneByTime();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      showToast('本机存储空间不足，请先导出备份');
    }
  }

  function getActiveMatch() {
    if (!state.matches.length) return null;
    for (var i = 0; i < state.matches.length; i++) {
      if (state.matches[i].id === state.activeMatchId) return state.matches[i];
    }
    state.activeMatchId = state.matches[0].id;
    return state.matches[0];
  }

  function showToast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-visible');
    }, 2200);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('已复制，可直接去微信粘贴');
      }).catch(function () {
        fallbackCopy(text);
      });
      return;
    }
    fallbackCopy(text);
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('已复制，可直接去微信粘贴');
    } catch (e) {
      showToast('复制失败，请长按文字手动复制');
    }
    document.body.removeChild(ta);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function keepSelectedPillVisible(containerEl) {
    if (!containerEl) return;
    var activePill = containerEl.querySelector('.pill.is-selected');
    if (!activePill) return;
    var cWidth = containerEl.clientWidth;
    if (!cWidth || containerEl.scrollWidth <= cWidth) return;
    var targetLeft = activePill.offsetLeft - (cWidth - activePill.offsetWidth) / 2;
    var maxScroll = containerEl.scrollWidth - cWidth;
    containerEl.scrollLeft = Math.max(0, Math.min(maxScroll, targetLeft));
  }

  function syncNavIndicator(tab) {
    var navEl = document.querySelector('.bottom-nav');
    if (!navEl) return;
    var tabs = ['today', 'matches', 'settings'];
    var idx = tabs.indexOf(tab);
    navEl.style.setProperty('--active-tab-index', String(idx < 0 ? 0 : idx));
  }

  function syncTopBarScroll(forcedTop) {
    var top = typeof forcedTop === 'number'
      ? forcedTop
      : (window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0);
    document.body.classList.toggle('is-scrolled', top > 4);
  }

  function syncCtaDockBodyClass() {
    document.body.classList.toggle('has-cta-dock', currentTab === 'today' && !!getActiveMatch());
  }

  function autoResizeTextarea(el) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.max(44, el.scrollHeight) + 'px';
  }

  function autoResizeAllTextareas(root) {
    var scope = root || document;
    var list = scope.querySelectorAll('.textarea--auto');
    for (var i = 0; i < list.length; i++) {
      autoResizeTextarea(list[i]);
    }
  }

  function toggleSecretInput(inputId, btnId) {
    var input = document.getElementById(inputId);
    var btn = document.getElementById(btnId);
    if (!input) return;
    var show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    if (!btn) return;
    btn.setAttribute('aria-pressed', show ? 'true' : 'false');
    btn.innerHTML = show
      ? '<svg class="icon icon--sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.6 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>'
      : '<svg class="icon icon--sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
  }

  function switchTab(tab) {
    var prevTab = currentTab;
    if (prevTab && prevTab !== tab) {
      tabScrollTop[prevTab] = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
    }
    var targetTop = prevTab !== tab
      ? (tabScrollTop[tab] || 0)
      : (window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0);
    syncTopBarScroll(targetTop);
    currentTab = tab;
    var views = ['today', 'matches', 'settings'];
    for (var i = 0; i < views.length; i++) {
      var v = document.getElementById('view-' + views[i]);
      if (v) v.classList.toggle('is-active', views[i] === tab);
    }
    var navBtns = document.querySelectorAll('.nav-item');
    for (var j = 0; j < navBtns.length; j++) {
      navBtns[j].classList.toggle('is-active', navBtns[j].getAttribute('data-tab') === tab);
    }
    syncNavIndicator(tab);
    syncCtaDockBodyClass();
    if (tab === 'today') renderToday();
    if (tab === 'matches') renderMatches();
    if (tab === 'settings') renderSettings();
    if (prevTab !== tab) {
      document.documentElement.scrollTop = targetTop;
      document.body.scrollTop = targetTop;
      window.scrollTo(0, targetTop);
    }
    syncTopBarScroll(targetTop);
    if (topBarSyncTimer) clearTimeout(topBarSyncTimer);
    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(function () {
        syncTopBarScroll();
      });
    }
    topBarSyncTimer = setTimeout(function () {
      syncTopBarScroll();
    }, 80);
  }

  function renderToday() {
    var match = getActiveMatch();
    var nameEl = document.getElementById('today-match-name');
    var stageEl = document.getElementById('today-match-stage');
    var metaEl = document.getElementById('today-context-meta');
    var scenesEl = document.getElementById('scene-pills');
    var container = document.getElementById('topics-container');
    var ctaDock = document.getElementById('today-cta-dock');
    var genLabel = document.getElementById('generate-btn-label');

    var modeTabsEl = document.getElementById('topic-mode-tabs');
    if (modeTabsEl) {
      modeTabsEl.style.setProperty('--mode-index', currentTopicMode === 'hot' ? '1' : '0');
    }
    var modeBtns = document.querySelectorAll('#topic-mode-tabs [data-topic-mode]');
    for (var m = 0; m < modeBtns.length; m++) {
      var isModeActive = modeBtns[m].getAttribute('data-topic-mode') === currentTopicMode;
      modeBtns[m].classList.toggle('is-selected', isModeActive);
      modeBtns[m].setAttribute('aria-selected', isModeActive ? 'true' : 'false');
    }

    // Scene pills
    scenesEl.innerHTML = SCENES.map(function (scene) {
      var selected = selectedScene === scene ? ' is-selected' : '';
      return '<button class="pill' + selected + '" type="button" data-scene="' + escapeHtml(scene) + '">' + escapeHtml(scene) + '</button>';
    }).join('');
    keepSelectedPillVisible(scenesEl);

    var todayView = document.getElementById('view-today');
    if (todayView) todayView.classList.toggle('view--has-cta', !!match);

    if (!match) {
      syncCtaDockBodyClass();
      nameEl.textContent = '暂无对象';
      stageEl.classList.add('is-hidden');
      metaEl.textContent = getTimeContextLabel();
      ctaDock.classList.add('is-hidden');
      container.innerHTML =
        '<div class="empty-box">' +
        '<p class="empty-box__text">先建一个相亲对象档案，才能生成贴合你们日常的话题。</p>' +
        '<button id="empty-create-match" class="btn btn--primary" type="button">新建对象</button>' +
        '</div>';
      var emptyBtn = document.getElementById('empty-create-match');
      if (emptyBtn) {
        emptyBtn.addEventListener('click', function () {
          createNewMatchAndOpen();
        });
      }
      return;
    }

    syncCtaDockBodyClass();
    stageEl.classList.remove('is-hidden');
    ctaDock.classList.remove('is-hidden');
    nameEl.textContent = match.name || '未命名对象';
    stageEl.textContent = match.stage || '初识破冰';

    var myCity = (state.me.city || '').trim();
    var myDistrict = (state.me.district || '').trim();
    var herCity = (match.city || '').trim();
    var herDistrict = (match.district || '').trim();
    metaEl.textContent = formatContextLine(myCity, myDistrict, herCity, herDistrict, null, null);
    refreshWeatherForToday(match.id);

    var isHotMode = currentTopicMode === 'hot';
    var topics = isHotMode ? (match.todayHotTopics || []) : (match.todayTopics || []);
    var batchDate = isHotMode ? match.todayHotDate : match.todayDate;
    var isTodayBatch = topics.length > 0 && batchDate === getTodayIsoDate();
    if (isHotMode) {
      genLabel.textContent = isTodayBatch ? '换一批热点' : '生成今日热点';
    } else {
      genLabel.textContent = isTodayBatch ? '换一批话题' : '生成今日话题';
    }

    if (!topics.length) {
      var emptyMsg = isHotMode
        ? '点击下方按钮，联网搜近期热点与她所在城市的演出、热门餐厅。'
        : '点击下方按钮，生成今天的 3 个话题。';
      container.innerHTML =
        '<div class="empty-box">' +
        '<p class="empty-box__text">' + emptyMsg + '</p>' +
        '</div>';
      return;
    }

    container.innerHTML = topics.map(function (t, idx) {
      var talkedCls = t.talked ? ' is-talked' : '';
      var doneCls = t.talked ? ' is-done' : '';
      var badge = t.talked ? '<span class="talked-badge">已聊过</span>' : '';
      var talkBtnLabel = t.talked ? '已聊过' : '标为已聊';
      var indexLabel = String(idx + 1).padStart(2, '0') + ' · ' + t.tag;
      var safeUrl = (t.sourceUrl && /^https?:\/\//i.test(t.sourceUrl)) ? t.sourceUrl : '';
      var metaParts = [];
      if (t.sourceDate) metaParts.push(escapeHtml(t.sourceDate));
      if (safeUrl) {
        metaParts.push('<a class="topic-source-link" href="' + escapeHtml(safeUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(t.sourceName || '来源') + '</a>');
      } else if (t.sourceName) {
        metaParts.push(escapeHtml(t.sourceName));
      }
      var metaHtml = metaParts.length ? '<span class="topic-context__meta">' + (t.context ? ' · ' : '') + metaParts.join(' · ') + '</span>' : '';
      var contextHtml = (t.context || metaHtml)
        ? '<p class="topic-context">' +
            (t.context ? '<span class="topic-context__label">背景 · </span><span class="topic-context__text">' + escapeHtml(t.context) + '</span>' : '') +
            metaHtml +
          '</p>'
        : '';
      return (
        '<article class="topic-item' + talkedCls + '" data-topic-id="' + escapeHtml(t.id) + '">' +
          '<div class="topic-item__head">' +
            '<span class="topic-index">' + escapeHtml(indexLabel) + '</span>' +
            badge +
          '</div>' +
          contextHtml +
          '<p class="topic-item__opener">' + escapeHtml(t.opener) + '</p>' +
          '<div class="followup-quote">' +
            '<span class="followup-quote__label">接话延伸</span>' +
            '<p class="followup-quote__text">' + escapeHtml(t.followup) + '</p>' +
          '</div>' +
          '<div class="topic-actions">' +
            '<button class="action-link" type="button" data-action="copy" data-topic-id="' + escapeHtml(t.id) + '">' +
              '<svg class="icon icon--sm" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>' +
              '<span>复制开场白</span>' +
            '</button>' +
            '<button class="action-link' + doneCls + '" type="button" data-action="talked" data-topic-id="' + escapeHtml(t.id) + '">' +
              '<svg class="icon icon--sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>' +
              '<span>' + talkBtnLabel + '</span>' +
            '</button>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  function renderMatches() {
    var pillsEl = document.getElementById('match-switcher-pills');
    var bodyEl = document.getElementById('matches-body');
    var match = getActiveMatch();

    pillsEl.innerHTML = state.matches.map(function (m) {
      var selected = match && m.id === match.id ? ' is-selected' : '';
      return '<button class="pill' + selected + '" type="button" role="tab" data-match-id="' + escapeHtml(m.id) + '">' + escapeHtml(m.name || '未命名') + '</button>';
    }).join('');
    keepSelectedPillVisible(pillsEl);

    if (!match) {
      bodyEl.innerHTML =
        '<div class="empty-box">' +
        '<p class="empty-box__text">还没有相亲对象档案，点下方按钮建一个吧。</p>' +
        '<button id="matches-empty-new" class="btn btn--primary" type="button">新建对象</button>' +
        '</div>';
      var btn = document.getElementById('matches-empty-new');
      if (btn) btn.addEventListener('click', createNewMatchAndOpen);
      return;
    }

    var stagePills = STAGES.map(function (s) {
      var sel = match.stage === s ? ' is-selected' : '';
      return '<button class="pill' + sel + '" type="button" data-field="stage" data-val="' + escapeHtml(s) + '">' + escapeHtml(s) + '</button>';
    }).join('');

    var pacePills = PACES.map(function (p) {
      var sel = match.pace === p ? ' is-selected' : '';
      return '<button class="pill' + sel + '" type="button" data-field="pace" data-val="' + escapeHtml(p) + '">' + escapeHtml(p) + '</button>';
    }).join('');

    var notesHtml = match.notes.length
      ? '<div class="note-list">' +
          '<button id="toggle-notes-btn" class="note-list__toggle' + (notesExpanded ? ' is-expanded' : '') + '" type="button" aria-expanded="' + (notesExpanded ? 'true' : 'false') + '">' +
            '<span>已记近况 · ' + match.notes.length + ' 条</span>' +
            '<span class="note-list__toggle-right">' +
              '<span>' + (notesExpanded ? '收起' : '展开') + '</span>' +
              '<svg class="icon icon--sm note-list__chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>' +
            '</span>' +
          '</button>' +
          (notesExpanded ? match.notes.map(function (n) {
            if (editingNoteId === n.id) {
              return (
                '<div class="note-row note-row--editing" data-note-id="' + escapeHtml(n.id) + '">' +
                  '<span class="note-date">' + escapeHtml(n.date) + '</span>' +
                  '<textarea class="textarea" data-edit-note-input="' + escapeHtml(n.id) + '">' + escapeHtml(editingNoteDraft || n.text) + '</textarea>' +
                  '<div class="note-edit__actions">' +
                    '<button class="btn btn--secondary" type="button" data-cancel-edit-note="' + escapeHtml(n.id) + '">取消</button>' +
                    '<button class="btn btn--primary" type="button" data-save-edit-note="' + escapeHtml(n.id) + '">保存</button>' +
                  '</div>' +
                '</div>'
              );
            }
            return (
              '<div class="note-row" data-note-id="' + escapeHtml(n.id) + '">' +
                '<div class="note-row__body">' +
                  '<span class="note-date">' + escapeHtml(n.date) + '</span>' +
                  '<p class="note-row__text">' + escapeHtml(n.text) + '</p>' +
                '</div>' +
                '<div class="note-row__actions">' +
                  '<button class="icon-btn icon-btn--edit" type="button" data-edit-note="' + escapeHtml(n.id) + '" aria-label="编辑这条近况">' +
                    '<svg class="icon icon--sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>' +
                  '</button>' +
                  '<button class="icon-btn icon-btn--delete" type="button" data-delete-note="' + escapeHtml(n.id) + '" aria-label="删除这条近况">' +
                    '<svg class="icon icon--sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>' +
                  '</button>' +
                '</div>' +
              '</div>'
            );
          }).join('') : '') +
        '</div>'
      : '<div class="empty-box"><p class="empty-box__text">还没有近况记录，随手记一句她的朋友圈或微信聊天内容，话题会更贴近你们。</p></div>';

    bodyEl.innerHTML =
      '<section class="notes-section">' +
        '<div class="section-head">' +
          '<h2 class="section-head__title">近况随手记</h2>' +
        '</div>' +

        '<div class="note-compose">' +
          '<textarea id="new-note-input" class="textarea textarea--open" placeholder="记一句她的近况，或直接粘贴微信聊天片段…">' + escapeHtml(noteDrafts[match.id] || '') + '</textarea>' +
          '<div class="note-capture__footer">' +
            '<button id="add-note-btn" class="btn btn--primary btn--compact" type="button">记一笔</button>' +
          '</div>' +
        '</div>' +

        notesHtml +
      '</section>' +

      '<section class="profile-form">' +
        '<div class="section-head">' +
          '<h2 class="section-head__title">对象档案</h2>' +
        '</div>' +
        '<label class="field">' +
          '<span class="field__label">称呼</span>' +
          '<input id="match-name-input" class="input" type="text" enterkeyhint="done" data-match-field="name" placeholder="如：林小姐" value="' + escapeHtml(match.name) + '">' +
        '</label>' +
        '<div class="form-grid-2">' +
          '<label class="field">' +
            '<span class="field__label">所在城市</span>' +
            '<input class="input" type="text" enterkeyhint="done" data-match-field="city" placeholder="如：杭州" value="' + escapeHtml(match.city) + '">' +
          '</label>' +
          '<label class="field">' +
            '<span class="field__label">区县（选填）</span>' +
            '<input class="input" type="text" enterkeyhint="done" data-match-field="district" placeholder="如：西湖区" value="' + escapeHtml(match.district || '') + '">' +
          '</label>' +
        '</div>' +
        '<div class="field">' +
          '<span class="field__label">关系阶段</span>' +
          '<div class="pill-wrap pill-wrap--tight">' + stagePills + '</div>' +
        '</div>' +
        '<div class="field">' +
          '<span class="field__label">对方回应节奏</span>' +
          '<div class="pill-wrap">' + pacePills + '</div>' +
        '</div>' +
        '<label class="field">' +
          '<span class="field__label">兴趣与性格</span>' +
          '<textarea class="textarea textarea--auto" rows="1" data-match-field="traits" placeholder="如：胶片摄影、养猫、喜欢清淡日料">' + escapeHtml(match.traits) + '</textarea>' +
        '</label>' +
        '<label class="field">' +
          '<span class="field__label">避雷点</span>' +
          '<textarea class="textarea textarea--auto" rows="1" data-match-field="avoid" placeholder="如：不爱聊加班和催婚">' + escapeHtml(match.avoid) + '</textarea>' +
        '</label>' +
      '</section>' +

      '<div class="danger-card">' +
        '<button id="delete-match-btn" class="danger-link" type="button">删除对象</button>' +
      '</div>';

    autoResizeAllTextareas(bodyEl);
  }

  function renderSettings() {
    document.getElementById('me-city').value = state.me.city || '';
    document.getElementById('me-district').value = state.me.district || '';
    document.getElementById('me-job').value = state.me.job || '';
    document.getElementById('me-interests').value = state.me.interests || '';

    document.getElementById('me-tone-pills').innerHTML = TONES.map(function (tone) {
      var sel = state.me.tone === tone ? ' is-selected' : '';
      return '<button class="pill' + sel + '" type="button" data-me-tone="' + escapeHtml(tone) + '">' + escapeHtml(tone) + '</button>';
    }).join('');

    document.getElementById('ai-provider-pills').innerHTML = PROVIDERS.map(function (p) {
      var sel = state.ai.provider === p.id ? ' is-selected' : '';
      return '<button class="pill' + sel + '" type="button" data-ai-provider="' + escapeHtml(p.id) + '">' + escapeHtml(p.label) + '</button>';
    }).join('');

    var isCustom = state.ai.provider === 'custom';
    document.getElementById('ai-custom-fields').classList.toggle('is-hidden', !isCustom);
    document.getElementById('ai-baseurl').value = state.ai.baseUrl || '';
    document.getElementById('ai-model').value = state.ai.model || '';
    document.getElementById('ai-apikey').value = state.ai.apiKey || '';

    var hotAi = state.hotAi || { provider: 'reuse', baseUrl: '', model: '', apiKey: '' };
    document.getElementById('hot-ai-provider-pills').innerHTML = HOT_PROVIDERS.map(function (p) {
      var sel = hotAi.provider === p.id ? ' is-selected' : '';
      return '<button class="pill' + sel + '" type="button" data-hot-ai-provider="' + escapeHtml(p.id) + '">' + escapeHtml(p.label) + '</button>';
    }).join('');

    var isHotCustom = hotAi.provider === 'custom';
    var isHotReuse = hotAi.provider === 'reuse';
    document.getElementById('hot-ai-custom-fields').classList.toggle('is-hidden', !isHotCustom);
    document.getElementById('hot-ai-key-field').classList.toggle('is-hidden', isHotReuse);
    document.getElementById('hot-ai-baseurl').value = hotAi.baseUrl || '';
    document.getElementById('hot-ai-model').value = hotAi.model || '';
    document.getElementById('hot-ai-apikey').value = hotAi.apiKey || '';

    var hintEl = document.getElementById('hot-ai-hint');
    if (hintEl) {
      var hotCfg = resolveHotAiConfig();
      if (isHotReuse) {
        if (hotCfg.ok) {
          hintEl.textContent = '当前主模型支持联网，热点热聊将自动复用主模型并开启搜索';
          hintEl.classList.remove('field-hint--warn');
        } else {
          hintEl.textContent = '当前主模型不支持联网，建议上面选「通义千问」或「智谱 GLM」单独用于搜热点';
          hintEl.classList.add('field-hint--warn');
        }
      } else if (hotAi.provider === 'custom') {
        hintEl.textContent = '请填写支持联网搜索的兼容接口（日常话题仍走上方主模型）';
        hintEl.classList.remove('field-hint--warn');
      } else {
        hintEl.textContent = '生成热点热聊时自动开启全网搜索，日常话题仍走上方主模型';
        hintEl.classList.remove('field-hint--warn');
      }
    }

    document.getElementById('history-talked-count').textContent = collectTalkedHistory('all').length + ' 条';
    autoResizeAllTextareas(document.getElementById('view-settings'));
  }

  function collectTalkedHistory(filterMatchId) {
    var items = [];
    var seen = {};
    var filterId = filterMatchId || 'all';
    for (var i = 0; i < state.matches.length; i++) {
      var m = state.matches[i];
      if (filterId !== 'all' && m.id !== filterId) continue;
      var matchName = m.name || '未命名对象';

      var hList = m.history || [];
      for (var h = 0; h < hList.length; h++) {
        var hi = hList[h];
        if (!hi || !hi.opener) continue;
        var key = m.id + '::' + hi.opener;
        if (seen[key]) continue;
        seen[key] = true;
        items.push({
          matchId: m.id,
          matchName: matchName,
          source: 'history',
          id: hi.id || '',
          tag: hi.tag || '已聊过',
          opener: hi.opener,
          date: hi.date || '',
          ts: hi.ts || 0
        });
      }

      var tList = (m.todayTopics || []).concat(m.todayHotTopics || []);
      for (var j = 0; j < tList.length; j++) {
        var ti = tList[j];
        if (!ti || !ti.talked || !ti.opener) continue;
        var tKey = m.id + '::' + ti.opener;
        if (seen[tKey]) continue;
        seen[tKey] = true;
        var isHotItem = HOT_TOPIC_TAGS.indexOf(ti.tag) !== -1;
        var dateStr = isHotItem
          ? (m.todayHotDate ? m.todayHotDate.slice(5).replace('-', '月') + '日' : '今日')
          : (m.todayDate ? m.todayDate.slice(5).replace('-', '月') + '日' : '今日');
        items.push({
          matchId: m.id,
          matchName: matchName,
          source: 'today',
          id: ti.id || '',
          tag: ti.tag || '已聊过',
          opener: ti.opener,
          date: dateStr,
          ts: Date.now()
        });
      }
    }
    items.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    return items;
  }

  function syncSheetBodyLock() {
    var backdrops = document.querySelectorAll('.sheet-backdrop');
    var anyOpen = false;
    for (var i = 0; i < backdrops.length; i++) {
      var isOpen = backdrops[i].classList.contains('is-open');
      backdrops[i].setAttribute('aria-hidden', isOpen ? 'false' : 'true');
      if (isOpen) anyOpen = true;
    }
    document.body.classList.toggle('has-sheet-open', anyOpen);
  }

  function openConfirmSheet(options) {
    var opts = options || {};
    var backdrop = document.getElementById('confirm-sheet-backdrop');
    var titleEl = document.getElementById('confirm-sheet-title');
    var msgEl = document.getElementById('confirm-sheet-msg');
    var previewEl = document.getElementById('confirm-sheet-preview');
    var okBtn = document.getElementById('confirm-sheet-ok');
    if (!backdrop || !titleEl || !msgEl || !previewEl || !okBtn) return;

    titleEl.textContent = opts.title || '确认操作';
    msgEl.textContent = opts.message || '';
    msgEl.classList.toggle('is-hidden', !opts.message);

    var previewText = (opts.preview || '').trim();
    previewEl.textContent = previewText;
    previewEl.classList.toggle('is-hidden', !previewText);

    okBtn.textContent = opts.confirmText || '确认';
    okBtn.className = 'btn btn--full ' + (opts.danger === false ? 'btn--primary' : 'btn--danger');
    confirmSheetAction = typeof opts.onConfirm === 'function' ? opts.onConfirm : null;

    backdrop.classList.add('is-open');
    syncSheetBodyLock();
  }

  function closeConfirmSheet() {
    var backdrop = document.getElementById('confirm-sheet-backdrop');
    if (backdrop) backdrop.classList.remove('is-open');
    confirmSheetAction = null;
    syncSheetBodyLock();
  }

  function openHistorySheet() {
    historyFilterMatchId = 'all';
    renderHistorySheet();
    document.getElementById('history-sheet-backdrop').classList.add('is-open');
    syncSheetBodyLock();
    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(function () {
        keepSelectedPillVisible(document.getElementById('history-filter-pills'));
      });
    }
  }

  function closeHistorySheet() {
    document.getElementById('history-sheet-backdrop').classList.remove('is-open');
    syncSheetBodyLock();
  }

  function renderHistorySheet() {
    var filterEl = document.getElementById('history-filter-pills');
    var listEl = document.getElementById('history-list');

    if (state.matches.length > 1) {
      filterEl.classList.remove('is-hidden');
      var pillsHtml = '<button class="pill' + (historyFilterMatchId === 'all' ? ' is-selected' : '') +
        '" type="button" data-history-filter="all">全部</button>';
      pillsHtml += state.matches.map(function (m) {
        var sel = historyFilterMatchId === m.id ? ' is-selected' : '';
        return '<button class="pill' + sel + '" type="button" data-history-filter="' + escapeHtml(m.id) + '">' +
          escapeHtml(m.name || '未命名') + '</button>';
      }).join('');
      filterEl.innerHTML = pillsHtml;
      keepSelectedPillVisible(filterEl);
    } else {
      filterEl.classList.add('is-hidden');
      filterEl.innerHTML = '';
    }

    var items = collectTalkedHistory(historyFilterMatchId);
    if (!items.length) {
      listEl.innerHTML =
        '<div class="empty-box">' +
        '<p class="empty-box__text">还没有标为“已聊过”的话题，在首页点“标为已聊”后就会记在这里。</p>' +
        '</div>';
      return;
    }

    listEl.innerHTML = items.map(function (item, idx) {
      var matchBadge = historyFilterMatchId === 'all'
        ? '<span class="stage-tag">' + escapeHtml(item.matchName) + '</span>'
        : '';
      return (
        '<div class="history-item" data-history-idx="' + idx + '">' +
          '<div class="history-item__meta">' +
            '<span class="history-item__tags">' +
              '<span class="topic-tag">' + escapeHtml(item.tag) + '</span>' +
              matchBadge +
            '</span>' +
            '<span>' + escapeHtml(item.date) + '</span>' +
          '</div>' +
          '<p class="history-item__opener">' + escapeHtml(item.opener) + '</p>' +
          '<div class="history-item__actions">' +
            '<button class="btn btn--secondary btn--xs" type="button" data-history-action="copy" data-history-match="' +
              escapeHtml(item.matchId) + '" data-history-opener="' + escapeHtml(item.opener) + '">复制</button>' +
            '<button class="btn btn--danger-soft btn--xs" type="button" data-history-action="delete" data-history-match="' +
              escapeHtml(item.matchId) + '" data-history-opener="' + escapeHtml(item.opener) + '">删除</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function deleteHistoryItem(matchId, openerText) {
    var match = null;
    for (var i = 0; i < state.matches.length; i++) {
      if (state.matches[i].id === matchId) {
        match = state.matches[i];
        break;
      }
    }
    if (!match) return;
    if (Array.isArray(match.history)) {
      match.history = match.history.filter(function (h) { return h.opener !== openerText; });
    }
    if (Array.isArray(match.todayTopics)) {
      for (var j = 0; j < match.todayTopics.length; j++) {
        if (match.todayTopics[j].opener === openerText) {
          match.todayTopics[j].talked = false;
        }
      }
    }
    if (Array.isArray(match.todayHotTopics)) {
      for (var k = 0; k < match.todayHotTopics.length; k++) {
        if (match.todayHotTopics[k].opener === openerText) {
          match.todayHotTopics[k].talked = false;
        }
      }
    }
    saveState();
    renderHistorySheet();
    renderSettings();
    showToast('已移除这条记录');
  }

  function exportBackup() {
    var d = new Date();
    var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    var payload = {
      app: 'yuqiao',
      version: 1,
      exportedAt: d.toISOString(),
      data: state
    };
    var json = JSON.stringify(payload, null, 2);
    var blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '语桥备份-' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast('已导出备份文件，请妥善保存');
  }

  function normalizeImportedState(rawObj) {
    if (!rawObj || typeof rawObj !== 'object') {
      throw new Error('Invalid backup object');
    }
    if (rawObj.app && rawObj.app !== 'yuqiao') {
      throw new Error('Not a yuqiao backup');
    }
    var src = (rawObj.app === 'yuqiao' && rawObj.data && typeof rawObj.data === 'object') ? rawObj.data : rawObj;
    if (!Array.isArray(src.matches)) {
      throw new Error('Missing matches array');
    }

    var srcMe = src.me && typeof src.me === 'object' ? src.me : {};
    var srcAi = src.ai && typeof src.ai === 'object' ? src.ai : {};
    var srcHotAi = src.hotAi && typeof src.hotAi === 'object' ? src.hotAi : {};
    var normalizedMatches = src.matches.map(function (m, idx) {
      var item = m && typeof m === 'object' ? m : {};
      return {
        id: String(item.id || uid('match_' + idx)),
        name: String(item.name || '未命名对象'),
        city: String(item.city || ''),
        district: String(item.district || ''),
        stage: String(item.stage || '初识破冰'),
        pace: String(item.pace || '正常互动'),
        traits: String(item.traits || ''),
        avoid: String(item.avoid || ''),
        notes: Array.isArray(item.notes) ? item.notes.filter(function (n) {
          return n && typeof n.text === 'string';
        }).map(function (n) {
          return {
            id: String(n.id || uid('note')),
            date: String(n.date || formatShortDate(new Date())),
            ts: Number(n.ts) || Date.now(),
            text: n.text
          };
        }) : [],
        todayTopics: Array.isArray(item.todayTopics) ? item.todayTopics.filter(function (t) {
          return t && typeof t.opener === 'string';
        }).map(function (t) {
          return {
            id: String(t.id || uid('t')),
            tag: String(t.tag || '轻松日常'),
            opener: t.opener,
            followup: String(t.followup || ''),
            talked: !!t.talked
          };
        }) : [],
        todayDate: item.todayDate ? String(item.todayDate) : '',
        todayHotTopics: Array.isArray(item.todayHotTopics) ? item.todayHotTopics.filter(function (t) {
          return t && typeof t.opener === 'string';
        }).map(function (t) {
          var rawUrl = String(t.sourceUrl || '').trim();
          return {
            id: String(t.id || uid('ht')),
            tag: String(t.tag || '热点新闻'),
            context: String(t.context || ''),
            sourceDate: String(t.sourceDate || ''),
            sourceName: String(t.sourceName || ''),
            sourceUrl: /^https?:\/\//i.test(rawUrl) ? rawUrl : '',
            opener: t.opener,
            followup: String(t.followup || ''),
            talked: !!t.talked
          };
        }) : [],
        todayHotDate: item.todayHotDate ? String(item.todayHotDate) : '',
        history: Array.isArray(item.history) ? item.history.filter(function (h) {
          return h && typeof h.opener === 'string';
        }).map(function (h) {
          return {
            id: String(h.id || uid('h')),
            date: String(h.date || ''),
            ts: Number(h.ts) || 0,
            tag: String(h.tag || '已聊过'),
            opener: h.opener,
            followup: String(h.followup || '')
          };
        }) : []
      };
    });

    var activeId = String(src.activeMatchId || '');
    var hasActive = normalizedMatches.some(function (m) { return m.id === activeId; });
    if (!hasActive) {
      activeId = normalizedMatches.length ? normalizedMatches[0].id : '';
    }

    var srcUi = src.ui && typeof src.ui === 'object' ? src.ui : {};
    var restoredMode = srcUi.topicMode === 'hot' ? 'hot' : 'personal';
    var restoredScene = (typeof srcUi.selectedScene === 'string' &&
      (srcUi.selectedScene === '' || SCENES.indexOf(srcUi.selectedScene) !== -1))
      ? srcUi.selectedScene
      : getDefaultSceneByTime();

    return {
      activeMatchId: activeId,
      ui: {
        topicMode: restoredMode,
        selectedScene: restoredScene
      },
      me: {
        city: String(srcMe.city || ''),
        district: String(srcMe.district || ''),
        job: String(srcMe.job || ''),
        interests: String(srcMe.interests || ''),
        tone: String(srcMe.tone || '随和接地气')
      },
      ai: {
        provider: String(srcAi.provider || 'deepseek'),
        baseUrl: String(srcAi.baseUrl || 'https://api.deepseek.com/v1'),
        model: String(srcAi.model || 'deepseek-chat'),
        apiKey: String(srcAi.apiKey || '')
      },
      hotAi: {
        provider: String(srcHotAi.provider || 'reuse'),
        baseUrl: String(srcHotAi.baseUrl || ''),
        model: String(srcHotAi.model || ''),
        apiKey: String(srcHotAi.apiKey || '')
      },
      matches: normalizedMatches
    };
  }

  function handleImportFileChange(event) {
    var input = event.target;
    var file = input && input.files && input.files[0];
    if (!file) return;

    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || ''));
        var nextState = normalizeImportedState(parsed);
        var matchCount = nextState.matches.length;
        var noteCount = nextState.matches.reduce(function (sum, m) { return sum + m.notes.length; }, 0);
        openConfirmSheet({
          title: '恢复这份备份？',
          message: '将覆盖当前本机数据（备份内含 ' + matchCount + ' 位对象、' + noteCount + ' 条近况）。',
          confirmText: '确认恢复',
          danger: true,
          onConfirm: function () {
            state = nextState;
            currentTopicMode = state.ui ? state.ui.topicMode : 'personal';
            selectedScene = state.ui ? state.ui.selectedScene : getDefaultSceneByTime();
            historyFilterMatchId = 'all';
            notesExpanded = false;
            editingNoteId = null;
            editingNoteDraft = '';
            noteDrafts = {};
            saveState();
            renderSettings();
            showToast('备份已恢复');
          }
        });
      } catch (err) {
        showToast('这个文件不是有效的语桥备份，请选导出的 .json 文件');
      } finally {
        input.value = '';
      }
    };
    reader.onerror = function () {
      input.value = '';
      showToast('读取文件失败，请重试');
    };
    reader.readAsText(file, 'UTF-8');
  }

  function normalizeCity(raw) {
    return String(raw || '').trim().replace(/[省市]$/, '');
  }

  function normalizeDistrict(raw) {
    return String(raw || '').trim().replace(/[区县市旗]$/, '');
  }

  function formatPlaceLabel(city, district) {
    var c = (city || '').trim();
    var d = (district || '').trim();
    if (c && d) return c + '·' + d;
    return c || d || '未填城市';
  }

  function wmoToLabel(code) {
    if (code === 0) return '晴';
    if (code <= 2) return '多云';
    if (code === 3) return '阴';
    if (code === 45 || code === 48) return '雾';
    if (code >= 51 && code <= 57) return '毛毛雨';
    if (code === 61 || code === 80) return '小雨';
    if (code === 63 || code === 81) return '中雨';
    if (code >= 65 && code <= 67 || code === 82) return '大雨';
    if (code >= 71 && code <= 77 || code === 85 || code === 86) return '雪';
    if (code >= 95) return '雷阵雨';
    return '阴';
  }

  function loadWeatherCache() {
    try {
      return JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }

  function saveWeatherCache(cache) {
    try {
      localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(cache));
    } catch (e) {}
  }

  function loadGeoCache() {
    try {
      return JSON.parse(localStorage.getItem(GEO_CACHE_KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }

  function saveGeoCache(cache) {
    try {
      localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(cache));
    } catch (e) {}
  }

  function delayMs(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function fetchWithTimeout(url, options, timeoutMs) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, timeoutMs) : null;
    var opts = Object.assign({}, options || {});
    if (controller) opts.signal = controller.signal;
    return fetch(url, opts).finally(function () {
      if (timer) clearTimeout(timer);
    });
  }

  function geocodeDistrictNominatim(city, district) {
    var q = district + (city ? ', ' + city : '');
    function queryNominatim(withFeatureType) {
      var url = 'https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(q) +
        '&countrycodes=cn&format=json&limit=3' + (withFeatureType ? '&featuretype=settlement' : '');
      return fetchWithTimeout(url, null, 4500)
        .then(function (r) { return r.ok ? r.json() : []; })
        .catch(function () { return []; });
    }
    return queryNominatim(true)
      .then(function (list) {
        if (Array.isArray(list) && list.length) return list;
        return queryNominatim(false);
      })
      .then(function (list) {
        if (!Array.isArray(list) || !list.length) return null;
        var best = list[0];
        var goodTypes = ['administrative', 'suburb', 'district', 'county', 'city', 'town'];
        for (var i = 0; i < list.length; i++) {
          var item = list[i];
          if (item.class === 'boundary' || goodTypes.indexOf(item.type) !== -1) {
            best = item;
            break;
          }
        }
        return { lat: Number(best.lat), lon: Number(best.lon), level: 'district', hitRemote: true };
      })
      .catch(function () { return null; });
  }

  function geocodeCityOpenMeteo(city) {
    var trimmed = String(city || '').trim();
    if (!trimmed) return Promise.resolve(null);
    var stripped = normalizeCity(trimmed);
    function query(name) {
      var url = 'https://geocoding-api.open-meteo.com/v1/search?name=' +
        encodeURIComponent(name) + '&count=1&language=zh&format=json';
      return fetchWithTimeout(url, null, 4000)
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          if (data && Array.isArray(data.results) && data.results.length) {
            return { lat: data.results[0].latitude, lon: data.results[0].longitude, level: 'city', hitRemote: false };
          }
          return null;
        })
        .catch(function () { return null; });
    }
    return query(trimmed).then(function (loc) {
      if (!loc && stripped && stripped !== trimmed) return query(stripped);
      return loc;
    });
  }

  function resolveCoordinates(cityRaw, districtRaw) {
    var city = String(cityRaw || '').trim();
    var district = String(districtRaw || '').trim();
    if (!city && !district) return Promise.resolve(null);

    var cityKey = normalizeCity(city);
    var distKey = normalizeDistrict(district);
    var geoCache = loadGeoCache();
    var exactKey = cityKey + '|' + distKey;
    if (geoCache[exactKey]) {
      return Promise.resolve({
        lat: geoCache[exactKey].lat,
        lon: geoCache[exactKey].lon,
        level: geoCache[exactKey].level,
        hitRemote: false
      });
    }

    if (district) {
      return geocodeDistrictNominatim(city, district).then(function (loc) {
        if (loc) {
          var latestGeo = loadGeoCache();
          latestGeo[exactKey] = { lat: loc.lat, lon: loc.lon, level: 'district' };
          saveGeoCache(latestGeo);
          return loc;
        }
        if (!city) return null;
        var cityOnlyKey = cityKey + '|';
        if (geoCache[cityOnlyKey]) {
          return { lat: geoCache[cityOnlyKey].lat, lon: geoCache[cityOnlyKey].lon, level: 'city', hitRemote: true };
        }
        return geocodeCityOpenMeteo(city).then(function (cityLoc) {
          if (cityLoc) {
            var latest = loadGeoCache();
            latest[cityOnlyKey] = { lat: cityLoc.lat, lon: cityLoc.lon, level: 'city' };
            saveGeoCache(latest);
            cityLoc.hitRemote = true;
          }
          return cityLoc;
        });
      });
    }

    return geocodeCityOpenMeteo(city).then(function (cityLoc) {
      if (cityLoc) {
        var latest = loadGeoCache();
        latest[exactKey] = { lat: cityLoc.lat, lon: cityLoc.lon, level: 'city' };
        saveGeoCache(latest);
      }
      return cityLoc;
    });
  }

  function fetchLocationWeather(cityRaw, districtRaw) {
    var city = String(cityRaw || '').trim();
    var district = String(districtRaw || '').trim();
    if (!city && !district) return Promise.resolve(null);

    var cacheKey = normalizeCity(city) + '|' + normalizeDistrict(district);
    var cache = loadWeatherCache();
    var cached = cache[cacheKey];
    if (cached && (Date.now() - cached.ts < WEATHER_TTL_MS) && cached.data) {
      return Promise.resolve(Object.assign({}, cached.data, { hitNominatim: false }));
    }

    return resolveCoordinates(city, district)
      .then(function (loc) {
        if (!loc) return null;
        var wUrl = 'https://api.open-meteo.com/v1/forecast?latitude=' + loc.lat +
          '&longitude=' + loc.lon + '&current=temperature_2m,weather_code&timezone=auto';
        return fetchWithTimeout(wUrl, null, 4000)
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (wData) {
            if (!wData || !wData.current) return null;
            var temp = Math.round(wData.current.temperature_2m);
            var desc = wmoToLabel(wData.current.weather_code);
            var result = {
              city: city,
              district: district,
              level: loc.level,
              temp: temp,
              desc: desc,
              text: temp + '° ' + desc,
              hitNominatim: !!loc.hitRemote
            };
            var latestCache = loadWeatherCache();
            latestCache[cacheKey] = { ts: Date.now(), data: result };
            saveWeatherCache(latestCache);
            return result;
          });
      })
      .catch(function () {
        return null;
      });
  }

  function getDualLocationWeather(myCity, myDistrict, herCity, herDistrict) {
    var c1 = normalizeCity(myCity);
    var c2 = normalizeCity(herCity);
    var d1 = normalizeDistrict(myDistrict);
    var d2 = normalizeDistrict(herDistrict);
    var sameCity = !!(c1 && c1 === c2);
    var sameDistrict = d1 === d2;

    if (sameCity && sameDistrict) {
      return fetchLocationWeather(myCity, myDistrict).then(function (w) {
        return { myWeather: w, herWeather: w, sameCity: true, sameDistrict: true };
      });
    }

    return fetchLocationWeather(myCity, myDistrict).then(function (myW) {
      var needThrottle = myW && myW.hitNominatim && String(herDistrict || '').trim();
      var waitP = needThrottle ? delayMs(1100) : Promise.resolve();
      return waitP.then(function () {
        return fetchLocationWeather(herCity, herDistrict).then(function (herW) {
          return { myWeather: myW, herWeather: herW, sameCity: sameCity, sameDistrict: sameDistrict };
        });
      });
    });
  }

  function formatContextLine(myCity, myDistrict, herCity, herDistrict, myWeather, herWeather) {
    var timeLabel = getTimeContextLabel();
    var c1 = normalizeCity(myCity);
    var c2 = normalizeCity(herCity);
    var d1 = normalizeDistrict(myDistrict);
    var d2 = normalizeDistrict(herDistrict);
    var sameCity = !!(c1 && c1 === c2);
    var sameDistrict = d1 === d2;

    if (sameCity && sameDistrict) {
      var place = formatPlaceLabel(myCity, myDistrict);
      return timeLabel + ' · ' + place + (myWeather ? ' ' + myWeather.text : '');
    }

    if (sameCity && !sameDistrict) {
      var myDistLabel = (myDistrict || '').trim() || (myCity || '').trim() || '未填城市';
      var herDistLabel = (herDistrict || '').trim() || (herCity || '').trim() || '未填城市';
      return timeLabel + ' · 你：' + myDistLabel + (myWeather ? ' ' + myWeather.text : '') +
        ' / 她：' + herDistLabel + (herWeather ? ' ' + herWeather.text : '');
    }

    var myLabel = formatPlaceLabel(myCity, myDistrict);
    var herLabel = formatPlaceLabel(herCity, herDistrict);
    return timeLabel + ' · 你：' + myLabel + (myWeather ? ' ' + myWeather.text : '') +
      ' / 她：' + herLabel + (herWeather ? ' ' + herWeather.text : '');
  }

  function refreshWeatherForToday(expectedMatchId) {
    var match = getActiveMatch();
    if (!match || match.id !== expectedMatchId) return;
    var myCity = (state.me.city || '').trim();
    var myDistrict = (state.me.district || '').trim();
    var herCity = (match.city || '').trim();
    var herDistrict = (match.district || '').trim();
    if (!myCity && !myDistrict && !herCity && !herDistrict) return;

    getDualLocationWeather(myCity, myDistrict, herCity, herDistrict).then(function (w) {
      var currentMatch = getActiveMatch();
      if (!currentMatch || currentMatch.id !== expectedMatchId || currentTab !== 'today') return;
      var metaEl = document.getElementById('today-context-meta');
      if (metaEl) {
        metaEl.textContent = formatContextLine(myCity, myDistrict, herCity, herDistrict, w.myWeather, w.herWeather);
      }
    });
  }

  function getConfigDisplayLabel(cfg) {
    var provider = cfg && cfg.provider ? String(cfg.provider) : '';
    var url = cfg && cfg.baseUrl ? String(cfg.baseUrl).toLowerCase() : '';
    if (provider === 'deepseek' || url.indexOf('deepseek.com') !== -1) return 'DeepSeek';
    if (provider === 'qwen' || url.indexOf('dashscope.aliyuncs.com') !== -1) return '通义千问';
    if (provider === 'zhipu' || url.indexOf('open.bigmodel.cn') !== -1) return '智谱 GLM';
    if (provider === 'siliconflow' || url.indexOf('siliconflow.cn') !== -1) return '硅基流动';
    return 'AI 接口';
  }

  function mapApiError(status, err) {
    var prefix = (err && err.sourceLabel) ? '「' + err.sourceLabel + '」' : '';
    var detail = String((err && err.apiCode) || '') + ' ' + String((err && err.apiMessage) || '');
    if (err && err.name === 'AbortError') return prefix + '响应超时，请稍后再点一次重试';
    if (status === 401 || status === 403) return prefix + 'API Key 无效或无权限，请检查是否完整复制';
    if (status === 402 || /balance|arrearage|insufficient|overdue/i.test(detail)) {
      return prefix + '余额不足或账户欠费，请到对应服务商后台查看';
    }
    if (status === 429) {
      if (/free.?tier/i.test(detail)) {
        return prefix + '免费额度已用完，请在百炼后台关闭“仅使用免费额度”后再试';
      }
      return prefix + '并发请求太快触发限流，请等几秒再点';
    }
    if (status === 404) return prefix + '接口地址或模型名不对，请核对服务商配置';
    if (status && status >= 500) return prefix + '服务商暂时繁忙，请稍后再试';
    if (status) return prefix + '请求失败（状态码 ' + status + '），请检查服务商配置';
    return prefix + '网络连不上该接口，请检查网络或切换其他预设服务商';
  }

  function extractSearchSources(data) {
    var list = [];
    if (data && data.search_info && Array.isArray(data.search_info.search_results)) {
      list = data.search_info.search_results;
    } else if (data && Array.isArray(data.web_search)) {
      list = data.web_search;
    }
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var r = list[i] || {};
      var url = String(r.url || r.link || '').trim();
      if (!/^https?:\/\//i.test(url)) continue;
      out.push({
        title: String(r.title || '').trim(),
        url: url,
        site: String(r.site_name || r.media || '').trim(),
        date: String(r.publish_time || r.publish_date || '').trim(),
        snippet: String(r.snippet || r.content || '').trim()
      });
    }
    return out;
  }

  function cloneCallOptions(opts) {
    var next = {};
    for (var k in opts) {
      if (Object.prototype.hasOwnProperty.call(opts, k)) next[k] = opts[k];
    }
    return next;
  }

  function callChatCompletion(messages, options) {
    var opts = options || {};
    var cfg = opts.aiConfig || state.ai;
    var sourceLabel = opts.sourceLabel || getConfigDisplayLabel(cfg);
    var baseUrl = (cfg.baseUrl || '').trim().replace(/\/+$/, '');
    var model = (cfg.model || '').trim();
    var apiKey = (cfg.apiKey || '').trim();
    var endpoint = /\/chat\/completions$/i.test(baseUrl) ? baseUrl : baseUrl + '/chat/completions';

    var payload = {
      model: model,
      messages: messages,
      temperature: typeof opts.temperature === 'number' ? opts.temperature : 0.85
    };
    if (opts.maxTokens) payload.max_tokens = opts.maxTokens;

    var hasAdvancedSearch = false;
    if (opts.webSearchMode === 'qwen') {
      payload.enable_search = true;
      if (opts._minimalSearch) {
        payload.search_options = { forced_search: true };
      } else {
        hasAdvancedSearch = true;
        payload.search_options = {
          forced_search: true,
          enable_source: true,
          search_strategy: 'turbo'
        };
        if (opts.freshnessDays) {
          payload.search_options.freshness = opts.freshnessDays;
        }
      }
    } else if (opts.webSearchMode === 'zhipu') {
      if (opts._minimalSearch) {
        payload.tools = [{ type: 'web_search', web_search: { enable: true } }];
      } else {
        hasAdvancedSearch = true;
        var wsCfg = { enable: true, search_result: true };
        if (opts.freshnessDays) {
          wsCfg.search_recency_filter = opts.freshnessDays <= 7 ? 'oneWeek' : 'oneMonth';
        }
        payload.tools = [{ type: 'web_search', web_search: wsCfg }];
      }
    }

    return fetchWithTimeout(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey
      },
      body: JSON.stringify(payload)
    }, opts.timeoutMs || 45000).then(function (res) {
      if (!res.ok) {
        if (res.status === 400 && hasAdvancedSearch && !opts._isFallbackRetry) {
          var retryOpts = cloneCallOptions(opts);
          retryOpts._minimalSearch = true;
          retryOpts._isFallbackRetry = true;
          return callChatCompletion(messages, retryOpts);
        }
        return res.text().catch(function () { return ''; }).then(function (rawBody) {
          var apiCode = '';
          var apiMessage = '';
          try {
            var parsedErr = rawBody ? JSON.parse(rawBody) : null;
            if (parsedErr && typeof parsedErr === 'object') {
              apiCode = (parsedErr.error && parsedErr.error.code) || parsedErr.code || '';
              apiMessage = (parsedErr.error && parsedErr.error.message) || parsedErr.message || '';
            }
          } catch (ignore) {}
          var detailText = String(apiCode) + ' ' + String(apiMessage);
          var isBillingOrQuota = /balance|arrearage|insufficient|overdue|free.?tier/i.test(detailText);
          if (res.status === 429 && !opts._rateRetryDone && !isBillingOrQuota) {
            var rateRetryOpts = cloneCallOptions(opts);
            rateRetryOpts._rateRetryDone = true;
            return delayMs(1200).then(function () {
              return callChatCompletion(messages, rateRetryOpts);
            });
          }
          var e = new Error('HTTP ' + res.status);
          e.httpStatus = res.status;
          e.apiCode = String(apiCode || '');
          e.apiMessage = String(apiMessage || '');
          e.sourceLabel = sourceLabel;
          throw e;
        });
      }
      return res.json().then(function (data) {
        var choice = data && data.choices && data.choices[0];
        var content = choice && choice.message && choice.message.content;
        if (!content) throw new Error('Empty AI content');
        if (opts.returnMeta) {
          return {
            content: content,
            sources: extractSearchSources(data)
          };
        }
        return content;
      });
    }).catch(function (err) {
      if (err && err.isMappedApiError) throw err;
      if (err && !err.sourceLabel) err.sourceLabel = sourceLabel;
      var friendly = mapApiError(err && err.httpStatus, err);
      var mapped = new Error(friendly);
      mapped.httpStatus = err && err.httpStatus;
      mapped.apiCode = err && err.apiCode;
      mapped.apiMessage = err && err.apiMessage;
      mapped.sourceLabel = sourceLabel;
      mapped.isMappedApiError = true;
      throw mapped;
    });
  }

  function stripEmojis(text) {
    return String(text || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
  }

  function parseTopicsResponse(rawText) {
    var cleaned = String(rawText || '').trim();
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    var parsed = null;
    try {
      parsed = JSON.parse(cleaned);
    } catch (e) {
      var start = cleaned.indexOf('[');
      var end = cleaned.lastIndexOf(']');
      if (start !== -1 && end > start) {
        parsed = JSON.parse(cleaned.slice(start, end + 1));
      } else {
        throw new Error('AI 返回格式没解析出来，请再点一次换一批');
      }
    }

    var list = Array.isArray(parsed) ? parsed : (parsed && (parsed.topics || parsed.items || parsed.data));
    if (!Array.isArray(list) || !list.length) {
      throw new Error('AI 没有返回有效话题，请再点一次试试');
    }

    var results = [];
    for (var i = 0; i < Math.min(list.length, 3); i++) {
      var item = list[i] || {};
      var opener = stripEmojis(item.opener || item.opening || item.message || '');
      var followup = stripEmojis(item.followup || item.followUp || item.tip || '');
      if (!opener) continue;
      results.push({
        id: uid('t'),
        tag: TOPIC_TAGS[results.length] || stripEmojis(item.tag) || '轻松日常',
        opener: opener,
        followup: followup || '顺着她回的内容追问一个小细节，先别急着换话题',
        talked: false
      });
    }

    if (!results.length) {
      throw new Error('AI 返回内容为空，请再试一次');
    }
    return results;
  }

  function parseHotTopicsResponse(rawText, verifiedSourceMap) {
    var cleaned = String(rawText || '').trim();
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    var parsed = null;
    try {
      parsed = JSON.parse(cleaned);
    } catch (e) {
      var start = cleaned.indexOf('[');
      var end = cleaned.lastIndexOf(']');
      if (start !== -1 && end > start) {
        parsed = JSON.parse(cleaned.slice(start, end + 1));
      } else {
        throw new Error('热点内容格式没解析出来，请再点一次换一批');
      }
    }

    var list = Array.isArray(parsed) ? parsed : (parsed && (parsed.topics || parsed.items || parsed.data));
    if (!Array.isArray(list) || !list.length) {
      throw new Error('没有搜到有效热点话题，请再点一次试试');
    }

    var sourceMap = verifiedSourceMap || {};
    var results = [];
    for (var i = 0; i < Math.min(list.length, 3); i++) {
      var item = list[i] || {};
      var context = stripEmojis(item.context || item.background || item.summary || '');
      var opener = stripEmojis(item.opener || item.opening || item.message || '');
      var followup = stripEmojis(item.followup || item.followUp || item.tip || '');
      if (!opener) continue;

      var sourceId = String(item.sourceId || '').trim();
      var matchedSource = (sourceId && sourceMap[sourceId]) ? sourceMap[sourceId] : null;
      var sourceDate = stripEmojis(item.sourceDate || '');
      var sourceName = stripEmojis(item.sourceName || '');
      var sourceUrl = '';
      if (matchedSource && /^https?:\/\//i.test(matchedSource.url)) {
        sourceUrl = matchedSource.url;
        if (!sourceName) sourceName = stripEmojis(matchedSource.site || matchedSource.title || '来源');
      }

      results.push({
        id: uid('ht'),
        tag: HOT_TOPIC_TAGS[results.length] || stripEmojis(item.tag) || '热点新闻',
        context: context || '近期真实热门动态，可顺势自然开启聊天',
        sourceDate: sourceDate,
        sourceName: sourceName,
        sourceUrl: sourceUrl,
        opener: opener,
        followup: followup || '顺着她回的内容追问一个小细节，先别急着换话题',
        talked: false
      });
    }

    if (!results.length) {
      throw new Error('热点内容返回为空，请再试一次');
    }
    return results;
  }

  function collectAvoidOpenerList(match) {
    var avoidMap = {};
    var avoidList = [];
    var hist = (match.history || []).slice(0, 15);
    for (var i = 0; i < hist.length; i++) {
      if (hist[i].opener && !avoidMap[hist[i].opener]) {
        avoidMap[hist[i].opener] = true;
        avoidList.push(hist[i].opener);
      }
    }
    var curList = (match.todayTopics || []).concat(match.todayHotTopics || []);
    for (var j = 0; j < curList.length; j++) {
      if (curList[j].opener && !avoidMap[curList[j].opener]) {
        avoidMap[curList[j].opener] = true;
        avoidList.push(curList[j].opener);
      }
    }
    return avoidList;
  }

  function getPaceRule(match) {
    if (match.pace === '慢热简短') {
      return '慢热简短：降低对方回复压力，优先给轻松分享自己见闻或低压力二选一，不要连环追问。';
    }
    if (match.pace === '健谈爱分享') {
      return '健谈爱分享：可以抛有画面感的小问题或邀请她分享观点/日常细节。';
    }
    return '正常互动：自然口语开场，带一点轻松分享欲。';
  }

  var SHUORENHUA_CORE_RULES =
    '写作严格遵守“说人话”（shuorenhua）原则：\n' +
    '1. 保事实与限定：不编造不存在的事实、日期、地点、演出或店名；无来源依据不能写成裸事实；保留核心对象、条件与本来语气。\n' +
    '2. 写平实、去夸饰与口号：删除空洞宣传词和情绪口号（如“令人惊叹”“刷爆全网”“极致体验”“不可错过”“绝对值得”“天花板”），不替用户拔高热情或写成营销号公告。\n' +
    '3. 删伪转场、纯客套与口头填充：严禁出现“对了”“突然想起”“刚刚想到”“话说”“顺便”“听说”“听说最近”“看你之前说”“不知道你”“最近忙不忙”“辛苦啦”“注意保暖”“感觉挺有意思的”“不可否认”“值得一提的是”等 AI 味开头和模板词。\n' +
    '4. 去书面腔与名词化：直接写真人微信里随手发的一两句短口语，每条 opener 控制在 12-32 字，不要 Emoji，禁止查户口式连环提问。\n' +
    '5. followup（15-35 字）用大白话直接说“她回什么就怎么接”，禁用“展现同理心”“自然拉近距离”等说教腔。';

  function buildTopicMessages(match, weatherInfo) {
    var recentNotes = (match.notes || []).slice(0, 10);
    var notesText = recentNotes.length
      ? recentNotes.map(function (n) { return '- [' + n.date + '] ' + n.text; }).join('\n')
      : '暂无近期随手记';

    var avoidList = collectAvoidOpenerList(match);
    var avoidHistoryText = avoidList.length ? avoidList.map(function (s) { return '- ' + s; }).join('\n') : '暂无';

    var paceRule = getPaceRule(match);

    var myPlace = formatPlaceLabel(state.me.city, state.me.district);
    var herPlace = formatPlaceLabel(match.city, match.district);

    var weatherDesc = '未知';
    if (weatherInfo) {
      if (weatherInfo.sameCity && weatherInfo.sameDistrict) {
        weatherDesc = '双方同区域（' + myPlace + '）：' + (weatherInfo.myWeather ? weatherInfo.myWeather.text : '未获取到');
      } else if (weatherInfo.sameCity) {
        weatherDesc = '同城不同区——你（' + myPlace + '）：' + (weatherInfo.myWeather ? weatherInfo.myWeather.text : '未获取到') +
          '；她（' + herPlace + '）：' + (weatherInfo.herWeather ? weatherInfo.herWeather.text : '未获取到');
      } else {
        weatherDesc = '异地——你（' + myPlace + '）：' + (weatherInfo.myWeather ? weatherInfo.myWeather.text : '未获取到') +
          '；她（' + herPlace + '）：' + (weatherInfo.herWeather ? weatherInfo.herWeather.text : '未获取到');
      }
    }

    var sysPrompt =
      '你帮用户给相亲对象发微信开场白。\n' +
      SHUORENHUA_CORE_RULES + '\n' +
      '话题选取要求：\n' +
      '1. 单一自然切入点：每条只抓 1 个切入点（一条近期随手记、或当下天气时段、或一个共同兴趣），严禁把天气、她的兴趣、我的资料硬缝进同一句话；必须避开她的避雷点，并注意近期随手记的日期先后。\n' +
      '2. 风格参考：\n' +
      '   - 反例（禁写）：对了，突然想起你上周说想看胶片摄影展，不知道你周末去了没有呀？最近降温记得注意保暖哦。\n' +
      '   - 正例（照写）：城西那个胶片展你去了吗，看网上说周末排队挺久\n' +
      '3. 适配她的回应节奏：' + paceRule + '\n' +
      '4. 只输出纯 JSON 数组，不要 Markdown 代码块、不要多余解释。固定返回 3 条对象，tag 依次为 "轻松日常"、"兴趣深聊"、"推进关系"，每条字段为 {"tag": "...", "opener": "直接发微信的开场白", "followup": "接话建议"}。';

    var userPrompt =
      '【当前时刻】' + formatFullDate() + ' ' + getTimeContextLabel() + '\n' +
      '【当下场景】' + (selectedScene || '不限场景，贴合当前时段') + '\n' +
      '【双方所在区域天气】' + weatherDesc + '\n\n' +
      '【我的小档案】\n' +
      '- 地区：' + myPlace + '\n' +
      '- 职业：' + (state.me.job || '未填') + '\n' +
      '- 兴趣：' + (state.me.interests || '未填') + '\n' +
      '- 说话语气：' + (state.me.tone || '随和接地气') + '\n\n' +
      '【对方档案】\n' +
      '- 称呼：' + (match.name || '对方') + '\n' +
      '- 地区：' + herPlace + '\n' +
      '- 关系阶段：' + (match.stage || '初识破冰') + '\n' +
      '- 回应节奏：' + (match.pace || '正常互动') + '\n' +
      '- 兴趣与性格：' + (match.traits || '未填') + '\n' +
      '- 避雷点：' + (match.avoid || '无') + '\n\n' +
      '【最近随手记（最多10条，按时间倒序）】\n' + notesText + '\n\n' +
      '【已聊过或刚看过的开场白（本次务必换角度、勿重复）】\n' + avoidHistoryText;

    return [
      { role: 'system', content: sysPrompt },
      { role: 'user', content: userPrompt }
    ];
  }

  function resolveHotAiConfig() {
    var hotAi = state.hotAi || { provider: 'reuse', baseUrl: '', model: '', apiKey: '' };
    if (hotAi.provider === 'reuse') {
      var mainProvider = state.ai.provider;
      var mainUrl = (state.ai.baseUrl || '').toLowerCase();
      var searchMode = '';
      if (mainProvider === 'qwen' || mainUrl.indexOf('dashscope.aliyuncs.com') !== -1) {
        searchMode = 'qwen';
      } else if (mainProvider === 'zhipu' || mainUrl.indexOf('open.bigmodel.cn') !== -1) {
        searchMode = 'zhipu';
      } else if (mainProvider === 'custom') {
        searchMode = 'custom';
      } else {
        return {
          ok: false,
          reason: '当前主模型不支持联网，请在设置页「热点联网模型」中选通义千问或智谱 GLM'
        };
      }
      if (!(state.ai.apiKey || '').trim()) {
        return { ok: false, reason: '请先在设置页填好主模型 API Key' };
      }
      if (mainProvider === 'custom' && (!(state.ai.baseUrl || '').trim() || !(state.ai.model || '').trim())) {
        return { ok: false, reason: '请先补全自定义接口地址和模型名称' };
      }
      return { ok: true, aiConfig: state.ai, webSearchMode: searchMode };
    }

    if (!(hotAi.apiKey || '').trim()) {
      return { ok: false, reason: '请先在设置页「热点联网模型」中填好 API Key' };
    }
    if (hotAi.provider === 'custom' && (!(hotAi.baseUrl || '').trim() || !(hotAi.model || '').trim())) {
      return { ok: false, reason: '请补全热点联网模型的自定义接口地址和模型名称' };
    }
    return {
      ok: true,
      aiConfig: hotAi,
      webSearchMode: hotAi.provider === 'qwen' ? 'qwen' : (hotAi.provider === 'zhipu' ? 'zhipu' : 'custom')
    };
  }

  function resolveHotTargetLocation(match) {
    var herCity = (match && match.city || '').trim();
    var herDistrict = (match && match.district || '').trim();
    if (herCity) {
      return {
        city: herCity,
        district: herDistrict,
        label: herDistrict ? herCity + '·' + herDistrict : herCity,
        fallbackToMe: false
      };
    }
    var myCity = (state.me.city || '').trim();
    var myDistrict = (state.me.district || '').trim();
    if (myCity) {
      return {
        city: myCity,
        district: myDistrict,
        label: myDistrict ? myCity + '·' + myDistrict : myCity,
        fallbackToMe: true
      };
    }
    return null;
  }

  function resolveWriterAiConfig(hotCfg) {
    var mainOk = !!(state.ai.apiKey || '').trim();
    if (mainOk && state.ai.provider === 'custom') {
      mainOk = !!(state.ai.baseUrl || '').trim() && !!(state.ai.model || '').trim();
    }
    return mainOk ? state.ai : hotCfg.aiConfig;
  }

  function formatVerifiedSourcesBlock(prefix, sources, verifiedSourceMap) {
    if (!sources || !sources.length) return '（联网接口未附带结构化网页链接）';
    var lines = [];
    for (var i = 0; i < Math.min(sources.length, 5); i++) {
      var sid = prefix + (i + 1);
      var s = sources[i];
      verifiedSourceMap[sid] = s;
      lines.push('- [' + sid + '] ' + (s.title || '网页结果') +
        (s.site ? '（' + s.site + '）' : '') +
        (s.date ? ' [' + s.date + ']' : ''));
    }
    return lines.join('\n');
  }

  function readHotResearchCache(cacheKey) {
    try {
      var raw = localStorage.getItem(HOT_RESEARCH_CACHE_KEY);
      if (!raw) return null;
      var map = JSON.parse(raw);
      if (!map || typeof map !== 'object') return null;
      var entry = map[cacheKey];
      if (!entry || !entry.ts || !entry.bundle) return null;
      if (Date.now() - entry.ts > HOT_RESEARCH_TTL_MS) return null;
      return entry;
    } catch (e) {
      return null;
    }
  }

  function writeHotResearchCache(cacheKey, entry) {
    try {
      var raw = localStorage.getItem(HOT_RESEARCH_CACHE_KEY);
      var map = raw ? JSON.parse(raw) : {};
      if (!map || typeof map !== 'object') map = {};
      var now = Date.now();
      var keys = Object.keys(map);
      for (var i = 0; i < keys.length; i++) {
        if (!map[keys[i]] || !map[keys[i]].ts || (now - map[keys[i]].ts > HOT_RESEARCH_TTL_MS)) {
          delete map[keys[i]];
        }
      }
      map[cacheKey] = entry;
      var remain = Object.keys(map);
      if (remain.length > 6) {
        remain.sort(function (a, b) { return (map[a].ts || 0) - (map[b].ts || 0); });
        for (var j = 0; j < remain.length - 6; j++) {
          delete map[remain[j]];
        }
      }
      localStorage.setItem(HOT_RESEARCH_CACHE_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function buildHotResearchCacheKey(match, locationInfo) {
    return getTodayIsoDate() + '|' +
      normalizeCity(locationInfo.city) + '|' +
      normalizeDistrict(locationInfo.district) + '|' +
      String(match && match.traits || '').trim().slice(0, 20);
  }

  function fetchHotResearchBundle(match, hotCfg, locationInfo, onProgress) {
    var todayStr = formatFullDate();
    var areaScope = locationInfo.district
      ? locationInfo.city + '（优先' + locationInfo.district + '及周边）'
      : locationInfo.city;
    var traitsHint = (match.traits || '').trim();
    var avoidHint = (match.avoid || '').trim();

    var searchAiConfig = hotCfg.aiConfig;
    var usedTurboModel = false;
    if (hotCfg.webSearchMode === 'qwen' && String(hotCfg.aiConfig.model || '').trim() === 'qwen-plus') {
      usedTurboModel = true;
      searchAiConfig = {
        provider: hotCfg.aiConfig.provider,
        baseUrl: hotCfg.aiConfig.baseUrl,
        model: 'qwen-turbo',
        apiKey: hotCfg.aiConfig.apiKey
      };
    }

    var tasks = [
      {
        key: 'news',
        prefix: 'N',
        label: '热点新闻',
        freshnessDays: 7,
        messages: [
          {
            role: 'system',
            content: '你是真实信息检索助手。必须基于本次联网搜索结果整理，严禁编造。只输出 3-4 行极简要点，每行不超过 30 字，格式：日期｜核心事实｜媒体，不写开场白和总结。'
          },
          {
            role: 'user',
            content: '今天是 ' + todayStr + '。搜近 7 天国内国际 3-4 条轻松热点，只选科技、消费、影视文化、体育或生活趣闻；严禁政治会议、领导人活动、政策文件、灾难事故和争议事件。按“日期｜核心事实｜媒体”输出。'
          }
        ]
      },
      {
        key: 'show',
        prefix: 'S',
        label: '当地演出',
        freshnessDays: 30,
        messages: [
          {
            role: 'system',
            content: '你是本地演出核查助手。必须基于本次联网搜索结果回答；未搜到目标城市近期确切演出时直接写“未搜到确切本地演出”，严禁编造。只输出 3-4 行极简要点，每行不超过 30 字，格式：时间｜演出名｜场馆或来源，不写开场白和总结。'
          },
          {
            role: 'user',
            content: '今天是 ' + todayStr + '。搜「' + areaScope + '」近 30 天内正在或即将举办的真实演出、音乐会、话剧、展览或市集。' +
              (traitsHint ? '参考偏好：' + traitsHint + '。' : '') +
              '按“时间｜演出名｜场馆或来源”输出；搜不到确切本地排期就写“未搜到确切本地演出”并附 1-2 条近期热映电影。'
          }
        ]
      },
      {
        key: 'food',
        prefix: 'R',
        label: '热门餐厅',
        freshnessDays: 30,
        messages: [
          {
            role: 'system',
            content: '你是本地餐厅口碑核查助手。必须基于本次联网搜索结果回答，严禁编造店名。只输出 3-4 行极简要点，每行不超过 30 字，格式：商圈｜店名与特色｜来源，不写开场白和总结。'
          },
          {
            role: 'user',
            content: '今天是 ' + todayStr + '。搜「' + areaScope + '」近期口碑热门餐厅、新店或特色馆子。' +
              (traitsHint ? '偏好：' + traitsHint + '。' : '') +
              (avoidHint ? '避开：' + avoidHint + '。' : '') +
              '按“商圈｜店名与特色｜来源”输出。'
          }
        ]
      }
    ];

    var verifiedSourceMap = {};
    var bundle = { news: null, show: null, food: null, verifiedSourceMap: verifiedSourceMap, allOk: false };
    var firstError = null;
    var okCount = 0;
    var doneCount = 0;

    var searchSourceLabel = hotCfg.webSearchMode === 'qwen'
      ? '千问联网'
      : (hotCfg.webSearchMode === 'zhipu' ? '智谱联网' : '热点联网模型');

    function runSingleSearch(task, cfgToUse) {
      return callChatCompletion(task.messages, {
        aiConfig: cfgToUse,
        sourceLabel: searchSourceLabel,
        webSearchMode: hotCfg.webSearchMode,
        freshnessDays: task.freshnessDays,
        maxTokens: 280,
        temperature: 0.2,
        timeoutMs: 22000,
        returnMeta: true
      });
    }

    return Promise.all(tasks.map(function (task, idx) {
      var staggerMs = idx * 350;
      var startP = staggerMs ? delayMs(staggerMs) : Promise.resolve();
      return startP.then(function () {
        return runSingleSearch(task, searchAiConfig);
      }).catch(function (err) {
        var st = err && err.httpStatus;
        if (usedTurboModel && (st === 400 || st === 403 || st === 404 || st === 429)) {
          return runSingleSearch(task, hotCfg.aiConfig);
        }
        throw err;
      }).then(function (res) {
        okCount++;
        bundle[task.key] = {
          text: res.content,
          sourcesText: formatVerifiedSourcesBlock(task.prefix, res.sources, verifiedSourceMap)
        };
      }).catch(function (err) {
        if (!firstError) firstError = err;
        bundle[task.key] = {
          text: '（本路联网检索暂未成功：' + (err && err.message ? err.message : '请求失败') + '）',
          sourcesText: '无'
        };
      }).finally(function () {
        doneCount++;
        if (typeof onProgress === 'function') {
          onProgress(doneCount, tasks.length);
        }
      });
    })).then(function () {
      if (okCount === 0) {
        throw firstError || new Error('3 路联网检索均失败，请检查联网模型配置');
      }
      bundle.allOk = okCount === tasks.length;
      return bundle;
    });
  }

  function buildHotWriterMessages(match, locationInfo, researchBundle) {
    var recentNotes = (match.notes || []).slice(0, 6);
    var notesText = recentNotes.length
      ? recentNotes.map(function (n) { return '- [' + n.date + '] ' + n.text; }).join('\n')
      : '暂无近期随手记';

    var avoidList = collectAvoidOpenerList(match);
    var avoidHistoryText = avoidList.length ? avoidList.map(function (s) { return '- ' + s; }).join('\n') : '暂无';

    var paceRule = getPaceRule(match);
    var areaRule = locationInfo.district
      ? locationInfo.city + '全市范围，优先「' + locationInfo.district + '」及周边商圈/场馆'
      : locationInfo.city + '全市范围热门商圈与场馆';

    var sysPrompt =
      '你帮用户把联网查证后的真实热点素材，改写成发给相亲对象的 3 条微信开场白。\n' +
      SHUORENHUA_CORE_RULES + '\n' +
      '素材选用与真实性铁律：\n' +
      '1. 只能从下方【联网查证素材】里每类挑 1 条成稿，严禁编造素材里没有的新闻、演出名、餐厅名、时间或链接。\n' +
      '2. 若某类素材标注“未搜到确切本地演出/新店”或检索失败，必须在 context 里如实注明降级情况（例如“近期未搜到确切本地演出，改为近期热映新片：……”），绝不硬凑假本地信息。\n' +
      '3. 热点热聊专属风格对照：\n' +
      '   - 反例（禁写）：听说最近杭州大剧院有个超赞的音乐剧，感觉挺有意思的，不知道你周末有没有兴趣去看呀？\n' +
      '   - 正例（照写）：大剧院这周末加场了《剧院魅影》，你平时看音乐剧吗\n' +
      '   - 反例（禁写）：对了，最近西湖边新开了家超火的网红日料，据说排队很久，你想去尝尝吗？\n' +
      '   - 正例（照写）：西湖边新开那家山野日料最近排队挺夸张，你吃过没\n' +
      '4. 适配她的回应节奏：' + paceRule + ' 贴合当前聊天场景和关系阶段，并严格避开避雷点。\n' +
      '5. 只输出纯 JSON 数组，不要 Markdown 代码块、不要多余解释。固定返回 3 条对象，tag 依次为 "热点新闻"、"当地演出"、"热门餐厅"，每条字段为：' +
      '{"tag": "...", "context": "15-38字真实背景摘要", "sourceDate": "日期如12月8日或本周末，不确定留空", "sourceName": "来源媒体或平台名，不确定留空", "sourceId": "对应可验证来源编号如N1/S1/R1，无则留空", "opener": "12-32字微信开场白", "followup": "15-35字大白话接话建议"}。';

    var userPrompt =
      '【当前时刻】' + formatFullDate() + ' ' + getTimeContextLabel() + '\n' +
      '【当下场景】' + (selectedScene || '不限场景，贴合当前时段') + '\n' +
      '【目标地区】' + areaRule + '\n\n' +
      '【联网查证素材 1 · 热点新闻（近7天）】\n' + researchBundle.news.text + '\n可引用来源编号：\n' + researchBundle.news.sourcesText + '\n\n' +
      '【联网查证素材 2 · 当地演出（近30天）】\n' + researchBundle.show.text + '\n可引用来源编号：\n' + researchBundle.show.sourcesText + '\n\n' +
      '【联网查证素材 3 · 热门餐厅（近30天）】\n' + researchBundle.food.text + '\n可引用来源编号：\n' + researchBundle.food.sourcesText + '\n\n' +
      '【我的说话语气】' + (state.me.tone || '随和接地气') + '（地区：' + formatPlaceLabel(state.me.city, state.me.district) + '，职业：' + (state.me.job || '未填') + '，兴趣：' + (state.me.interests || '未填') + '）\n' +
      '【对方档案】称呼：' + (match.name || '对方') + '；地区：' + formatPlaceLabel(match.city, match.district) + '；阶段：' + (match.stage || '初识破冰') + '；节奏：' + (match.pace || '正常互动') + '；兴趣性格：' + (match.traits || '未填') + '；避雷点：' + (match.avoid || '无') + '\n' +
      '【最近随手记】\n' + notesText + '\n\n' +
      '【已聊过或刚看过的开场白（本次务必换角度、勿重复）】\n' + avoidHistoryText;

    return [
      { role: 'system', content: sysPrompt },
      { role: 'user', content: userPrompt }
    ];
  }

  function archiveTalkedTopics(match, mode) {
    if (!match) return;
    if (!Array.isArray(match.history)) match.history = [];
    var seen = {};
    for (var i = 0; i < match.history.length; i++) {
      if (match.history[i].opener) seen[match.history[i].opener] = true;
    }
    var list = mode === 'hot' ? (match.todayHotTopics || []) : (match.todayTopics || []);
    for (var j = list.length - 1; j >= 0; j--) {
      var t = list[j];
      if (t.talked && t.opener && !seen[t.opener]) {
        seen[t.opener] = true;
        match.history.unshift({
          id: t.id || uid('h'),
          date: formatShortDate(new Date()),
          ts: Date.now(),
          tag: t.tag,
          opener: t.opener,
          followup: t.followup
        });
      }
    }
  }

  function setGenerateLoading(loading, loadingLabel) {
    isGenerating = loading;
    var btn = document.getElementById('generate-topics-btn');
    var label = document.getElementById('generate-btn-label');
    var icon = btn ? btn.querySelector('svg') : null;
    var container = document.getElementById('topics-container');
    if (btn) btn.disabled = loading;
    if (icon) icon.classList.toggle('is-spinning', loading);
    if (container) container.classList.toggle('topics-loading', loading);
    if (loading && label) {
      label.textContent = loadingLabel || '生成中…';
    } else if (label) {
      var m = getActiveMatch();
      if (currentTopicMode === 'hot') {
        var hasHotToday = m && (m.todayHotTopics || []).length > 0 && m.todayHotDate === getTodayIsoDate();
        label.textContent = hasHotToday ? '换一批热点' : '生成今日热点';
      } else {
        var hasToday = m && (m.todayTopics || []).length > 0 && m.todayDate === getTodayIsoDate();
        label.textContent = hasToday ? '换一批话题' : '生成今日话题';
      }
    }
  }

  function generateHotTopicsForActiveMatch(match) {
    var hotCfg = resolveHotAiConfig();
    if (!hotCfg.ok) {
      switchTab('settings');
      showToast(hotCfg.reason);
      return;
    }
    var locationInfo = resolveHotTargetLocation(match);
    if (!locationInfo) {
      switchTab('matches');
      showToast('请先填写对象所在城市，再搜当地演出与热门餐厅');
      return;
    }

    var targetMatchId = match.id;
    if (locationInfo.fallbackToMe) {
      showToast('对象未填城市，暂按「' + locationInfo.label + '」搜演出和餐厅');
    }

    var writerCfg = resolveWriterAiConfig(hotCfg);
    var cacheKey = buildHotResearchCacheKey(match, locationInfo);
    var cached = readHotResearchCache(cacheKey);
    var useCache = !!(cached && (cached.useCount || 0) < 2 && cached.bundle && cached.bundle.allOk);

    var researchPromise;
    if (useCache) {
      setGenerateLoading(true, '说人话润色中…');
      writeHotResearchCache(cacheKey, {
        ts: cached.ts,
        useCount: (cached.useCount || 0) + 1,
        bundle: cached.bundle
      });
      researchPromise = Promise.resolve(cached.bundle);
    } else {
      setGenerateLoading(true, '联网查证中 (0/3)…');
      researchPromise = fetchHotResearchBundle(match, hotCfg, locationInfo, function (done, total) {
        if (isGenerating) {
          setGenerateLoading(true, '联网查证中 (' + done + '/' + total + ')…');
        }
      }).then(function (bundle) {
        if (bundle && bundle.allOk) {
          writeHotResearchCache(cacheKey, {
            ts: Date.now(),
            useCount: 0,
            bundle: bundle
          });
        }
        return bundle;
      });
    }

    var latestSourceMap = {};
    researchPromise
      .then(function (researchBundle) {
        latestSourceMap = researchBundle.verifiedSourceMap || {};
        setGenerateLoading(true, '说人话润色中…');
        var writerMessages = buildHotWriterMessages(match, locationInfo, researchBundle);
        return callChatCompletion(writerMessages, {
          aiConfig: writerCfg,
          sourceLabel: getConfigDisplayLabel(writerCfg) + '润色',
          maxTokens: 650,
          temperature: 0.7,
          timeoutMs: 30000
        });
      })
      .then(function (rawText) {
        var newHotTopics = parseHotTopicsResponse(rawText, latestSourceMap);
        var currentMatch = null;
        for (var i = 0; i < state.matches.length; i++) {
          if (state.matches[i].id === targetMatchId) {
            currentMatch = state.matches[i];
            break;
          }
        }
        if (!currentMatch) return;
        archiveTalkedTopics(currentMatch, 'hot');
        currentMatch.todayHotTopics = newHotTopics;
        currentMatch.todayHotDate = getTodayIsoDate();
        saveState();
        if (currentTab === 'today' && currentTopicMode === 'hot') renderToday();
        showToast('已生成 3 个热点话题');
      })
      .catch(function (err) {
        showToast(err && err.message ? err.message : '热点生成失败，请稍后重试');
      })
      .finally(function () {
        setGenerateLoading(false);
      });
  }

  function generateTopicsForActiveMatch() {
    if (isGenerating) return;
    var match = getActiveMatch();
    if (!match) {
      createNewMatchAndOpen();
      return;
    }
    if (currentTopicMode === 'hot') {
      generateHotTopicsForActiveMatch(match);
      return;
    }
    if (!(state.ai.apiKey || '').trim()) {
      switchTab('settings');
      var keyInput = document.getElementById('ai-apikey');
      if (keyInput) keyInput.focus();
      showToast('先填好 API Key，就能回首页一键生成话题');
      return;
    }
    if (state.ai.provider === 'custom' && (!(state.ai.baseUrl || '').trim() || !(state.ai.model || '').trim())) {
      switchTab('settings');
      showToast('请先补全自定义接口地址和模型名称');
      return;
    }

    var targetMatchId = match.id;
    setGenerateLoading(true);

    getDualLocationWeather(state.me.city, state.me.district, match.city, match.district)
      .then(function (weatherInfo) {
        var metaEl = document.getElementById('today-context-meta');
        if (metaEl && currentTab === 'today') {
          metaEl.textContent = formatContextLine(state.me.city, state.me.district, match.city, match.district, weatherInfo.myWeather, weatherInfo.herWeather);
        }
        var messages = buildTopicMessages(match, weatherInfo);
        return callChatCompletion(messages, { temperature: 0.85, timeoutMs: 45000 });
      })
      .then(function (rawText) {
        var newTopics = parseTopicsResponse(rawText);
        var currentMatch = null;
        for (var i = 0; i < state.matches.length; i++) {
          if (state.matches[i].id === targetMatchId) {
            currentMatch = state.matches[i];
            break;
          }
        }
        if (!currentMatch) return;
        archiveTalkedTopics(currentMatch, 'personal');
        currentMatch.todayTopics = newTopics;
        currentMatch.todayDate = getTodayIsoDate();
        saveState();
        if (currentTab === 'today') renderToday();
        showToast('已生成 3 个新话题');
      })
      .catch(function (err) {
        showToast(err && err.message ? err.message : '生成失败，请稍后重试');
      })
      .finally(function () {
        setGenerateLoading(false);
      });
  }

  function testHotAiConnection() {
    if (isTestingHotAi) return;
    var hotCfg = resolveHotAiConfig();
    if (!hotCfg.ok) {
      showToast(hotCfg.reason);
      var keyInput = document.getElementById('hot-ai-apikey');
      if (keyInput && state.hotAi && state.hotAi.provider !== 'reuse') keyInput.focus();
      return;
    }

    var btn = document.getElementById('test-hot-ai-btn');
    isTestingHotAi = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = '测试中…';
    }

    callChatCompletion([{ role: 'user', content: '联网查一下今天日期并回复OK' }], {
      aiConfig: hotCfg.aiConfig,
      webSearchMode: hotCfg.webSearchMode,
      maxTokens: 30,
      temperature: 0,
      timeoutMs: 25000
    })
      .then(function () {
        showToast('联网模型连接成功，可以回首页搜热点了');
      })
      .catch(function (err) {
        showToast(err && err.message ? err.message : '联网测试失败，请核对配置');
      })
      .finally(function () {
        isTestingHotAi = false;
        if (btn) {
          btn.disabled = false;
          btn.textContent = '测试联网';
        }
      });
  }

  function testAiConnection() {
    if (isTestingAi) return;
    if (!(state.ai.apiKey || '').trim()) {
      showToast('请先填写 API Key 再测试连接');
      var keyInput = document.getElementById('ai-apikey');
      if (keyInput) keyInput.focus();
      return;
    }
    if (state.ai.provider === 'custom' && (!(state.ai.baseUrl || '').trim() || !(state.ai.model || '').trim())) {
      showToast('自定义模式请填好接口地址和模型名称');
      return;
    }

    var btn = document.getElementById('test-ai-btn');
    isTestingAi = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = '测试中…';
    }

    callChatCompletion([{ role: 'user', content: '回复OK' }], { maxTokens: 10, temperature: 0, timeoutMs: 15000 })
      .then(function () {
        showToast('连接成功，可以回首页生成今日话题了');
      })
      .catch(function (err) {
        showToast(err && err.message ? err.message : '连接失败，请核对配置');
      })
      .finally(function () {
        isTestingAi = false;
        if (btn) {
          btn.disabled = false;
          btn.textContent = '测试连接';
        }
      });
  }

  function createNewMatchAndOpen() {
    var newMatch = {
      id: uid('match'),
      name: '新对象',
      city: '',
      district: '',
      stage: '初识破冰',
      pace: '正常互动',
      traits: '',
      avoid: '',
      notes: [],
      todayTopics: [],
      todayHotTopics: [],
      todayHotDate: '',
      history: []
    };
    state.matches.unshift(newMatch);
    state.activeMatchId = newMatch.id;
    notesExpanded = false;
    editingNoteId = null;
    editingNoteDraft = '';
    saveState();
    closeMatchSheet();
    tabScrollTop.matches = 0;
    switchTab('matches');
    var focusNewName = function () {
      var nameInput = document.getElementById('match-name-input');
      if (nameInput) {
        nameInput.focus();
        nameInput.select();
      }
    };
    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(focusNewName);
    } else {
      focusNewName();
    }
  }

  function openMatchSheet() {
    var listEl = document.getElementById('sheet-match-list');
    var active = getActiveMatch();
    if (!state.matches.length) {
      listEl.innerHTML = '<p class="empty-box__text">暂无对象档案</p>';
    } else {
      listEl.innerHTML = state.matches.map(function (m) {
        var sel = active && m.id === active.id ? ' is-selected' : '';
        var placeTxt = m.city ? (m.district ? m.city + '·' + m.district : m.city) : (m.district || '');
        var sub = (m.stage || '初识破冰') + (placeTxt ? ' · ' + placeTxt : '') + ' · ' + m.notes.length + ' 条近况';
        return (
          '<button class="sheet-option' + sel + '" type="button" data-sheet-match="' + escapeHtml(m.id) + '">' +
            '<span class="sheet-option__main">' +
              '<span class="sheet-option__name">' + escapeHtml(m.name || '未命名对象') + '</span>' +
              '<span class="sheet-option__sub">' + escapeHtml(sub) + '</span>' +
            '</span>' +
            (sel ? '<svg class="icon icon--sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>' : '') +
          '</button>'
        );
      }).join('');
    }
    document.getElementById('match-sheet-backdrop').classList.add('is-open');
    syncSheetBodyLock();
  }

  function closeMatchSheet() {
    document.getElementById('match-sheet-backdrop').classList.remove('is-open');
    syncSheetBodyLock();
  }

  function bindEvents() {
    // Bottom navigation
    var navBtns = document.querySelectorAll('.nav-item');
    for (var i = 0; i < navBtns.length; i++) {
      navBtns[i].addEventListener('click', function () {
        var targetTab = this.getAttribute('data-tab');
        if (targetTab === currentTab) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        switchTab(targetTab);
      });
    }

    // Today view actions
    document.getElementById('today-match-btn').addEventListener('click', openMatchSheet);
    document.getElementById('goto-match-btn').addEventListener('click', function () {
      switchTab('matches');
    });

    document.getElementById('topic-mode-tabs').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-topic-mode]');
      if (!btn || isGenerating) return;
      var mode = btn.getAttribute('data-topic-mode');
      if (mode && mode !== currentTopicMode) {
        currentTopicMode = mode;
        state.ui = { topicMode: currentTopicMode, selectedScene: selectedScene };
        saveState();
        renderToday();
      }
    });

    document.getElementById('scene-pills').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-scene]');
      if (!btn) return;
      var scene = btn.getAttribute('data-scene');
      selectedScene = selectedScene === scene ? '' : scene;
      state.ui = { topicMode: currentTopicMode, selectedScene: selectedScene };
      saveState();
      renderToday();
    });

    document.getElementById('topics-container').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-action]');
      if (!btn) return;
      var match = getActiveMatch();
      if (!match) return;
      var topicId = btn.getAttribute('data-topic-id');
      var action = btn.getAttribute('data-action');
      var topicList = currentTopicMode === 'hot' ? (match.todayHotTopics || []) : (match.todayTopics || []);
      var topic = null;
      for (var k = 0; k < topicList.length; k++) {
        if (topicList[k].id === topicId) {
          topic = topicList[k];
          break;
        }
      }
      if (!topic) return;

      if (action === 'copy') {
        copyText(topic.opener);
        var copyLabel = btn.querySelector('span');
        if (copyLabel) {
          copyLabel.textContent = '已复制';
          if (btn._copyTimer) clearTimeout(btn._copyTimer);
          btn._copyTimer = setTimeout(function () {
            copyLabel.textContent = '复制开场白';
          }, 1200);
        }
      } else if (action === 'talked') {
        topic.talked = !topic.talked;
        saveState();
        renderToday();
        showToast(topic.talked ? '已标为聊过，后续生成会自动避开' : '已取消“已聊过”标记');
      }
    });

    document.getElementById('generate-topics-btn').addEventListener('click', generateTopicsForActiveMatch);

    // Sheet modal
    document.getElementById('close-sheet-btn').addEventListener('click', closeMatchSheet);
    document.getElementById('match-sheet-backdrop').addEventListener('click', function (e) {
      if (e.target === this) closeMatchSheet();
    });
    document.getElementById('sheet-new-match-btn').addEventListener('click', createNewMatchAndOpen);
    document.getElementById('sheet-match-list').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-sheet-match]');
      if (!btn) return;
      state.activeMatchId = btn.getAttribute('data-sheet-match');
      notesExpanded = false;
      editingNoteId = null;
      editingNoteDraft = '';
      saveState();
      closeMatchSheet();
      renderToday();
    });

    // Matches view delegation
    document.getElementById('match-switcher-pills').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-match-id]');
      if (!btn) return;
      state.activeMatchId = btn.getAttribute('data-match-id');
      notesExpanded = false;
      editingNoteId = null;
      editingNoteDraft = '';
      saveState();
      renderMatches();
    });

    document.getElementById('add-match-btn').addEventListener('click', createNewMatchAndOpen);

    var matchesBody = document.getElementById('matches-body');
    matchesBody.addEventListener('input', function (e) {
      var match = getActiveMatch();
      if (!match) return;
      if (e.target.id === 'new-note-input') {
        noteDrafts[match.id] = e.target.value;
        return;
      }
      if (e.target.hasAttribute('data-edit-note-input')) {
        editingNoteDraft = e.target.value;
        return;
      }
      var field = e.target.getAttribute('data-match-field');
      if (!field) return;
      match[field] = e.target.value;
      saveState();
      if (field === 'name') {
        var pill = document.querySelector('#match-switcher-pills [data-match-id="' + match.id + '"]');
        if (pill) pill.textContent = match.name || '未命名';
      }
    });

    matchesBody.addEventListener('click', function (e) {
      var match = getActiveMatch();
      if (!match) return;

      var pillBtn = e.target.closest('[data-field]');
      if (pillBtn) {
        var f = pillBtn.getAttribute('data-field');
        match[f] = pillBtn.getAttribute('data-val');
        saveState();
        renderMatches();
        return;
      }

      if (e.target.closest('#add-note-btn')) {
        var noteInput = document.getElementById('new-note-input');
        var text = (noteInput.value || '').trim();
        if (!text) {
          showToast('先写一句她的近况再点“记一笔”');
          noteInput.focus();
          return;
        }
        match.notes.unshift({
          id: uid('note'),
          date: formatShortDate(new Date()),
          ts: Date.now(),
          text: text
        });
        delete noteDrafts[match.id];
        notesExpanded = true;
        saveState();
        renderMatches();
        showToast('已记一笔，生成话题时会自动参考');
        return;
      }

      if (e.target.closest('#toggle-notes-btn')) {
        notesExpanded = !notesExpanded;
        if (!notesExpanded) {
          editingNoteId = null;
          editingNoteDraft = '';
        }
        renderMatches();
        return;
      }

      var editNoteBtn = e.target.closest('[data-edit-note]');
      if (editNoteBtn) {
        var targetNoteId = editNoteBtn.getAttribute('data-edit-note');
        editingNoteId = targetNoteId;
        editingNoteDraft = '';
        for (var eIdx = 0; eIdx < match.notes.length; eIdx++) {
          if (match.notes[eIdx].id === targetNoteId) {
            editingNoteDraft = match.notes[eIdx].text || '';
            break;
          }
        }
        renderMatches();
        var editInput = matchesBody.querySelector('[data-edit-note-input="' + targetNoteId + '"]');
        if (editInput) {
          editInput.focus();
          var len = editInput.value.length;
          try { editInput.setSelectionRange(len, len); } catch (err) {}
        }
        return;
      }

      if (e.target.closest('[data-cancel-edit-note]')) {
        editingNoteId = null;
        editingNoteDraft = '';
        renderMatches();
        return;
      }

      var saveEditBtn = e.target.closest('[data-save-edit-note]');
      if (saveEditBtn) {
        var saveNoteId = saveEditBtn.getAttribute('data-save-edit-note');
        var saveInput = matchesBody.querySelector('[data-edit-note-input="' + saveNoteId + '"]');
        var newText = saveInput ? (saveInput.value || '').trim() : '';
        if (!newText) {
          showToast('内容不能为空，如需移除请点删除');
          if (saveInput) saveInput.focus();
          return;
        }
        for (var nIdx = 0; nIdx < match.notes.length; nIdx++) {
          if (match.notes[nIdx].id === saveNoteId) {
            match.notes[nIdx].text = newText;
            break;
          }
        }
        editingNoteId = null;
        editingNoteDraft = '';
        saveState();
        renderMatches();
        showToast('已保存修改');
        return;
      }

      var delNoteBtn = e.target.closest('[data-delete-note]');
      if (delNoteBtn) {
        var noteId = delNoteBtn.getAttribute('data-delete-note');
        var targetNote = null;
        for (var dIdx = 0; dIdx < match.notes.length; dIdx++) {
          if (match.notes[dIdx].id === noteId) {
            targetNote = match.notes[dIdx];
            break;
          }
        }
        if (!targetNote) return;
        var targetMatchId = match.id;
        openConfirmSheet({
          title: '删除这条近况？',
          message: '删除后无法恢复，生成话题时将不再参考这条记录。',
          preview: targetNote.text,
          confirmText: '删除',
          danger: true,
          onConfirm: function () {
            var active = null;
            for (var mFind = 0; mFind < state.matches.length; mFind++) {
              if (state.matches[mFind].id === targetMatchId) {
                active = state.matches[mFind];
                break;
              }
            }
            if (!active) return;
            active.notes = active.notes.filter(function (n) { return n.id !== noteId; });
            if (editingNoteId === noteId) {
              editingNoteId = null;
              editingNoteDraft = '';
            }
            if (!active.notes.length) notesExpanded = false;
            saveState();
            renderMatches();
            showToast('已删除这条近况');
          }
        });
        return;
      }

      if (e.target.closest('#delete-match-btn')) {
        var label = match.name || '这位对象';
        var deletingMatchId = match.id;
        var noteTotal = match.notes.length;
        openConfirmSheet({
          title: '删除「' + label + '」？',
          message: '档案与 ' + noteTotal + ' 条近况记录将被清空，删除后无法恢复。',
          confirmText: '删除对象',
          danger: true,
          onConfirm: function () {
            state.matches = state.matches.filter(function (m) { return m.id !== deletingMatchId; });
            delete noteDrafts[deletingMatchId];
            state.activeMatchId = state.matches.length ? state.matches[0].id : '';
            notesExpanded = false;
            editingNoteId = null;
            editingNoteDraft = '';
            saveState();
            renderMatches();
            showToast('已删除对象档案');
          }
        });
      }
    });

    // Settings view
    var meFields = [
      { id: 'me-city', key: 'city' },
      { id: 'me-district', key: 'district' },
      { id: 'me-job', key: 'job' },
      { id: 'me-interests', key: 'interests' }
    ];
    for (var mIdx = 0; mIdx < meFields.length; mIdx++) {
      (function (item) {
        document.getElementById(item.id).addEventListener('input', function () {
          state.me[item.key] = this.value;
          saveState();
        });
      })(meFields[mIdx]);
    }

    document.getElementById('me-tone-pills').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-me-tone]');
      if (!btn) return;
      state.me.tone = btn.getAttribute('data-me-tone');
      saveState();
      renderSettings();
    });

    document.getElementById('ai-provider-pills').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-ai-provider]');
      if (!btn) return;
      var pid = btn.getAttribute('data-ai-provider');
      state.ai.provider = pid;
      for (var pIdx = 0; pIdx < PROVIDERS.length; pIdx++) {
        if (PROVIDERS[pIdx].id === pid && pid !== 'custom') {
          state.ai.baseUrl = PROVIDERS[pIdx].baseUrl;
          state.ai.model = PROVIDERS[pIdx].model;
          break;
        }
      }
      saveState();
      renderSettings();
    });

    document.getElementById('ai-baseurl').addEventListener('input', function () {
      state.ai.baseUrl = this.value;
      saveState();
    });
    document.getElementById('ai-model').addEventListener('input', function () {
      state.ai.model = this.value;
      saveState();
    });
    document.getElementById('ai-apikey').addEventListener('input', function () {
      state.ai.apiKey = this.value;
      saveState();
    });

    document.getElementById('toggle-key-btn').addEventListener('click', function () {
      toggleSecretInput('ai-apikey', 'toggle-key-btn');
    });

    document.getElementById('test-ai-btn').addEventListener('click', testAiConnection);

    document.getElementById('hot-ai-provider-pills').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-hot-ai-provider]');
      if (!btn) return;
      if (!state.hotAi) state.hotAi = { provider: 'reuse', baseUrl: '', model: '', apiKey: '' };
      var pid = btn.getAttribute('data-hot-ai-provider');
      state.hotAi.provider = pid;
      for (var pIdx = 0; pIdx < HOT_PROVIDERS.length; pIdx++) {
        if (HOT_PROVIDERS[pIdx].id === pid && pid !== 'custom' && pid !== 'reuse') {
          state.hotAi.baseUrl = HOT_PROVIDERS[pIdx].baseUrl;
          state.hotAi.model = HOT_PROVIDERS[pIdx].model;
          break;
        }
      }
      saveState();
      renderSettings();
    });

    document.getElementById('hot-ai-baseurl').addEventListener('input', function () {
      if (!state.hotAi) state.hotAi = { provider: 'reuse', baseUrl: '', model: '', apiKey: '' };
      state.hotAi.baseUrl = this.value;
      saveState();
    });
    document.getElementById('hot-ai-model').addEventListener('input', function () {
      if (!state.hotAi) state.hotAi = { provider: 'reuse', baseUrl: '', model: '', apiKey: '' };
      state.hotAi.model = this.value;
      saveState();
    });
    document.getElementById('hot-ai-apikey').addEventListener('input', function () {
      if (!state.hotAi) state.hotAi = { provider: 'reuse', baseUrl: '', model: '', apiKey: '' };
      state.hotAi.apiKey = this.value;
      saveState();
    });

    document.getElementById('toggle-hot-key-btn').addEventListener('click', function () {
      toggleSecretInput('hot-ai-apikey', 'toggle-hot-key-btn');
    });

    document.getElementById('test-hot-ai-btn').addEventListener('click', testHotAiConnection);
    document.getElementById('history-row-btn').addEventListener('click', openHistorySheet);
    document.getElementById('close-history-btn').addEventListener('click', closeHistorySheet);
    document.getElementById('history-sheet-backdrop').addEventListener('click', function (e) {
      if (e.target === this) closeHistorySheet();
    });
    document.getElementById('history-filter-pills').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-history-filter]');
      if (!btn) return;
      historyFilterMatchId = btn.getAttribute('data-history-filter');
      renderHistorySheet();
    });
    document.getElementById('history-list').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-history-action]');
      if (!btn) return;
      var action = btn.getAttribute('data-history-action');
      var matchId = btn.getAttribute('data-history-match');
      var opener = btn.getAttribute('data-history-opener');
      if (action === 'copy') {
        copyText(opener);
      } else if (action === 'delete') {
        openConfirmSheet({
          title: '移除这条已聊记录？',
          message: '移除后该话题可能会在后续生成时重新出现。',
          preview: opener,
          confirmText: '移除',
          danger: true,
          onConfirm: function () {
            deleteHistoryItem(matchId, opener);
          }
        });
      }
    });
    document.getElementById('confirm-sheet-cancel').addEventListener('click', closeConfirmSheet);
    document.getElementById('confirm-sheet-backdrop').addEventListener('click', function (e) {
      if (e.target === this) closeConfirmSheet();
    });
    document.getElementById('confirm-sheet-ok').addEventListener('click', function () {
      var action = confirmSheetAction;
      closeConfirmSheet();
      if (action) action();
    });
    document.getElementById('export-backup-btn').addEventListener('click', exportBackup);
    document.getElementById('import-backup-btn').addEventListener('click', function () {
      var fileInput = document.getElementById('import-backup-file');
      if (fileInput) fileInput.click();
    });
    document.getElementById('import-backup-file').addEventListener('change', handleImportFileChange);

    // 原生单行输入框按 Enter 收起手机键盘
    document.addEventListener('keydown', function (e) {
      var target = e.target;
      if (target && target.tagName === 'INPUT' && target.classList && target.classList.contains('input') && e.key === 'Enter') {
        e.preventDefault();
        target.blur();
      }
    });

    document.addEventListener('input', function (e) {
      var target = e.target;
      if (target && target.classList && target.classList.contains('textarea--auto')) {
        autoResizeTextarea(target);
      }
    }, true);

    // 软键盘聚焦时自动隐藏底部悬浮栏，避免顶起遮挡输入区域
    function isTextInputElement(el) {
      if (!el || !el.tagName) return false;
      if (el.tagName === 'TEXTAREA') return true;
      if (el.tagName === 'INPUT') {
        var t = (el.type || 'text').toLowerCase();
        return t !== 'file' && t !== 'checkbox' && t !== 'radio' && t !== 'button' && t !== 'submit';
      }
      return false;
    }

    document.addEventListener('focusin', function (e) {
      if (keyboardSyncTimer) clearTimeout(keyboardSyncTimer);
      if (isTextInputElement(e.target)) {
        document.body.classList.add('is-keyboard-open');
      }
    });

    document.addEventListener('focusout', function () {
      if (keyboardSyncTimer) clearTimeout(keyboardSyncTimer);
      keyboardSyncTimer = setTimeout(function () {
        if (!isTextInputElement(document.activeElement)) {
          document.body.classList.remove('is-keyboard-open');
        }
      }, 80);
    });

    // iOS 弹层开启时禁止背板穿透滚动，只放行内部可滚动区域
    document.addEventListener('touchmove', function (e) {
      var openBackdrop = document.querySelector('.sheet-backdrop.is-open');
      if (!openBackdrop) return;
      var scrollable = e.target.closest('.sheet-list, .history-list, .pill-row, .confirm-sheet__body');
      if (!scrollable) {
        e.preventDefault();
      }
    }, { passive: false });

    // 为长单行 <input> 补充手指左右滑动查看支持（如长网址、API Key）
    var swipeScrollState = { el: null, startX: 0, startY: 0, scrollLeft: 0 };
    document.addEventListener('touchstart', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('input.input') : null;
      if (!el || !e.touches || e.touches.length !== 1) return;
      swipeScrollState.el = el;
      swipeScrollState.startX = e.touches[0].clientX;
      swipeScrollState.startY = e.touches[0].clientY;
      swipeScrollState.scrollLeft = el.scrollLeft;
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      var el = swipeScrollState.el;
      if (!el || !e.touches || e.touches.length !== 1) return;
      if (el.scrollWidth <= el.clientWidth) return;
      var dx = swipeScrollState.startX - e.touches[0].clientX;
      var dy = swipeScrollState.startY - e.touches[0].clientY;
      if (Math.abs(dx) > Math.abs(dy)) {
        el.scrollLeft = swipeScrollState.scrollLeft + dx;
        e.preventDefault();
      }
    }, { passive: false });
    document.addEventListener('touchend', function () {
      swipeScrollState.el = null;
    }, { passive: true });

    window.addEventListener('scroll', syncTopBarScroll, { passive: true });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var confirmBackdrop = document.getElementById('confirm-sheet-backdrop');
        if (confirmBackdrop && confirmBackdrop.classList.contains('is-open')) {
          closeConfirmSheet();
          return;
        }
        closeMatchSheet();
        closeHistorySheet();
      }
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      });
    }
  }

  bindEvents();
  syncNavIndicator(currentTab);
  syncTopBarScroll();
  renderToday();
  registerServiceWorker();
})();
