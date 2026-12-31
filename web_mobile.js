// ==UserScript==
// @name         web_mobile
// @namespace    http://tampermonkey.net/
// @version      1.0.5
// @description  for personal use
// @author       You
// @include     *://*.google.*/search*
// @include     *://*.qidian.com/chapter/*
// @include        https://m.xsw.tw/*
// @include      *
// @grant        GM_xmlhttpRequest
// @connect      githubusercontent.com
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @require      https://cdn.jsdelivr.net/npm/opencc-js@1.0.5/dist/umd/full.js
// @license      GPL-3.0
// ==/UserScript==

// Match type： host
// Match value: xsw.tw@@m.qidian.com
// run at: DOMContentLoaded


(function () {

    console.info("============== mobile脚本启动 =================")

    if (window.self !== window.top) {
        console.info('❌ 当前页面运行在 iframe 中，自用mobile脚本不继续执行');
        return;
    }

    const url =  document.URL;
    const host = location.hostname;
    const path = location.pathname;
    const search = location.search;
    const inDebug = true;

    //=============== 通用方法 ==============
    const getRandomId = (i = 100) => 1 + Math.floor(Math.random() * i);

    /**
     * 等待元素加载（最多检测20次）
     * @param {string,element,function} selector - CSS选择器,元素，function
     * @param {Function} callback(element) - 找到元素后执行的回调函数，在回调函数内部先验证’传递的元素‘是否满足需要
     * @param {number} timeout - 延迟启动时间
     * @param {number} additionalCount - 找到元素后，是否需要额外 internal 循环次数
     * @param {Function} checkBeforeCallback - 执行callback前，检查元素是否符合要求
     * @param currentDocument - 如果元素处于iframe中，需要传递 element.ownerDocument
     */
    function loadElement(selector, callback, timeout = 0,
                         additionalCount = 0, checkBeforeCallback = () => true,
                         currentDocument = document) {

        const randomId = getRandomId();
        const logPrefix = `loadElement[${randomId}]:`;
        // 入口调试：打印所有参数
        console.debug(`${logPrefix}`, { selector, timeout, additionalCount, currentDocument: !!currentDocument });

        let checkCount = 1;
        const maxChecks = 20;
        const checkInterval = 100;


        const getElement = (param, context = document) => {
            if (param === null || param === undefined) { return param }
            else if (typeof param === 'string') { return context.querySelector(param);}
            else if (param instanceof Element || (param && param.nodeType === 1)) { return param }
            else if (typeof param === 'function') { return param(); }

            return null;
        }


        // timeout 计时
        console.debug(`${logPrefix} setTimeout, delay ${timeout}ms` );
        setTimeout(() => {

            console.debug(`${logPrefix} setInterval, total ${maxChecks} times, internal ${checkInterval}ms`);
            // internal 循环
            const intervalId = setInterval(() => {

                console.debug(`${logPrefix} query element`)
                const element = getElement(selector, currentDocument);

                if (element) {

                    console.debug(`${logPrefix} checkBeforeCallback`)
                    const accepted = checkBeforeCallback(element, randomId);
                    if (accepted === true) {

                        if (additionalCount === 0){
                            console.debug(`${logPrefix} callback`);
                            const callbackResult = callback(element, randomId);

                            if (callbackResult === true || callbackResult === undefined) {
                                clearInterval(intervalId);
                                console.info(`${logPrefix} ============== callback, check times ${checkCount} ==============`);
                                return;
                            }

                        }else {
                            clearInterval(intervalId);

                            // 规则匹配通过，业务未执行，需要延迟执行
                            console.debug(`${logPrefix} check ok, delay ${additionalCount}*${checkInterval}ms`);
                            setTimeout(() => {
                                console.debug(`${logPrefix} callback`);
                                const callbackResult = callback(element, randomId);
                                if (callbackResult == null) {
                                    console.info(`${logPrefix} ==============  callback success,  checkCounts ${checkCount}, additionally delay ${additionalCount}*${checkInterval}ms ==============`);
                                    return;
                                }

                                throw new Error(`${logPrefix} got an unexpected result from callback  callbackResult=${callbackResult}`);

                            }, additionalCount * checkInterval);
                            return;
                        }


                    }
                    console.debug(`${logPrefix} check fail,  continue query`);
                }

                // element is not found

                if (checkCount === maxChecks) {
                    clearInterval(intervalId);
                    throw new Error(`${logPrefix} element is not found, reached max checks (${maxChecks}), stopping`);
                }
                checkCount++;
            }, checkInterval);
        }, timeout);
    }
    function loadElement_By_selector_callback_timeout_additionalCount_iframe() {
    }

    /**
     *
     * @param container
     * @param callback 回调函数，在回调函数内部先验证’传递的元素‘是否满足需要; callback如果返回true或undefined（沉默=同意），则代表结果满意，终止循环，false则继续循环
     *
     * */
    function observeChildCreation(container = document, callback) {
        console.info(`observeChildCreation: 监听子元素创建  container:${container}`);

        const observer = new MutationObserver((mutationsList) => {
            for (const mutation of mutationsList) {
                if (mutation.type === 'childList') {
                    for (const node of mutation.addedNodes) {

                        // 只处理元素节点
                        if (node.nodeType !== Node.ELEMENT_NODE) continue;

                        // 调用callback
                        console.debug('observeChildCreation: callback')
                        let result
                        result = callback(node);

                        if (result === true || result === undefined) {
                            console.info('observeChildCreation: callback success, 关闭监听器');
                            observer.disconnect();
                            return;
                        }
                    }

                }
            }
        });

        const config = {childList: true, subtree: false, attributes: false, characterData: false};
        observer.observe(container, config);
    }

    // ==================== 转换繁体字 ====================

    // 等待 DOM 就绪
    function whenDomReady() {
        if (document.readyState === 'loading') {
            return new Promise(resolve => {
                document.addEventListener('DOMContentLoaded', resolve, { once: true });
            });
        }
        return Promise.resolve();
    }

    // ==================== 纯转换函数 ====================
    function convertToSimpleChinese(paragraphs) {
        const converter = OpenCC.Converter({ from: 'tw', to: 'cn' });
        if (Array.isArray(paragraphs)) {
            return paragraphs.map(p => converter(p));
        } else {
            return converter(paragraphs);
        }
    }

    // ==================== 核心通用方法 ====================

    // ============================================================
// 1. 获取过滤规则（带缓存，5分钟过期）
// ============================================================
    const FILTER_CACHE_KEY = 'NOVEL_FILTER';
    const FILTER_URL = 'https://github.com/touch-feel/web/raw/refs/heads/main/novel-filter.txt';
    const FILTER_UPDATE_INTERVAL = 10 * 60 * 1000; // 10 分钟

    // 外部可变的正则：首次同步从缓存构建
    let filterRegex = (() => {
        try {
            const cached = GM_getValue(FILTER_CACHE_KEY, null);
            if (cached && Array.isArray(cached.rules) && cached.rules.length > 0) {
                return buildRegex(cached.rules);
            }
        } catch (e) {
            console.error('[NOVEL_FILTER] 读取缓存失败:', e);
        }
        return null; // 无缓存时不做过滤，等异步更新完成后生效
    })();

    function buildRegex(rules) {
        if (!rules || rules.length === 0) return null;
        // 对每条规则做正则转义，避免规则中的特殊字符破坏正则
        const escaped = rules.map(r => r.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
        return new RegExp(`^[\\s\\[({【［（｛]*(?:${escaped.join('|')})`);
    }

    function fetchFilterRules() {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'GET',
                url: FILTER_URL,
                responseType: 'text',
                onload: (response) => {
                    if (response.status === 200) {
                        const rules = response.responseText
                            .split('\n')
                            .map(line => line.trim())
                            .filter(line => line.length > 0);
                        resolve(rules);
                    } else {
                        reject(new Error(`HTTP ${response.status}`));
                    }
                },
                onerror: (err) => reject(err)
            });
        });
    }

// 从 URL 拉取并更新缓存与正则变量
    async function updateFilterCache() {
        try {
            const rules = await fetchFilterRules();
            GM_setValue(FILTER_CACHE_KEY, {
                rules: rules,
                timestamp: Date.now()
            });
            filterRegex = buildRegex(rules);
            console.log('[NOVEL_FILTER] 过滤规则已更新，共', rules.length, '条');
        } catch (e) {
            console.error('[NOVEL_FILTER] 更新过滤规则失败:', e);
        }
    }

    // 异步任务：立即更新一次，之后每 10 分钟更新一次
    updateFilterCache();
    setInterval(updateFilterCache, FILTER_UPDATE_INTERVAL);




    // 记录已绑定监听的父容器，防止重复绑定
    const observedContainers = new WeakSet();

    /**
     * 将指定章节内的所有段落从繁体转为简体，并自动监听新增章节
     * @param {string} chapterSelector   - 章节容器的选择器（例如 '.content'）
     * @param {string} paragraphSelector - 段落标签的选择器（例如 'p'）
     * @param {object} [options]         - 可选配置
     * @param {boolean} [options.observe=true] - 是否开启监听（默认 true）
     * @param {string} [options.attrMark='data-simplified'] - 用于标记已转换章节的属性名
     * @returns {Promise<MutationObserver|null>}
     */
    function applySimplifiedChinese(chapterSelector, paragraphSelector, options = {}) {
        const { observe = true, attrMark = 'data-simplified', containerSelector = '' } = options;

        // 内部异步执行函数
        async function run() {
            await whenDomReady();

            // 1. 获取所有现有章节
            const chapters = document.querySelectorAll(chapterSelector);
            if (chapters.length === 0) {
                console.warn(`applySimplifiedChinese: 未找到任何章节 "${chapterSelector}"`);
                return null;
            }

            // 2. 辅助函数：转换元素内的所有文本节点（保留标签）

            function convertTextNodes(element) {
                // 1. 收集所有文本节点
                const walker = document.createTreeWalker(
                    element,
                    NodeFilter.SHOW_TEXT,
                    null,
                    false
                );
                const textNodes = [];
                let node;
                while ((node = walker.nextNode())) {
                    textNodes.push(node);
                }
                if (textNodes.length === 0) return;

                // 2. 获取原始文本并转换为简体中文
                const texts = textNodes.map(n => n.nodeValue);
                let converted = convertToSimpleChinese(texts);

                // 3. 应用额外替换（来自第二部分）
                //    定义所有替换规则（复制自原 m.xsw.tw 专用代码）
                const unicodeCodes2847 = new RegExp(String.fromCodePoint(...[0x4ED6, 0x5AB6, 0x7684]));
                const unicodeCodes2848 = new RegExp(String.fromCodePoint(...[0x5AB6, 0x7684]));
                const unicodeCodes2849 = new RegExp(String.fromCodePoint(...[0x4F60, 0x4ED6, 0x5AB6]));
                const unicodeCodes2850 = new RegExp(String.fromCodePoint(...[0x6211, 0x5C3F]));
                const unicodeCodes2851 = String.fromCodePoint(...[0x6211, 0x9760]);
                const unicodeCodes2852 = new RegExp(String.fromCodePoint(...[0x7279, 0x4E48]));
                const unicodeCodes2853 = String.fromCodePoint(...[0x7279, 0x55B5]);
                const unicodeCodes2854 = new RegExp(String.fromCodePoint(...[0x72D7, 0x6771, 0x897F]));
                const unicodeCodes2855 = new RegExp(String.fromCodePoint(...[0x72D7, 0x65E5, 0x7684]));
                const unicodeCodes2856 = new RegExp(String.fromCodePoint(...[0x72D7, 0x904B, 0x6C23]));
                const unicodeCodes2857 = new RegExp(String.fromCodePoint(...[0x8001, 0x72D7]));
                const unicodeCodes2858 = new RegExp(String.fromCodePoint(...[0x4F60, 0x99AA, 0x7684]));
                const unicodeCodes2859 = new RegExp(String.fromCodePoint(...[0x72D7, 0x72D7, 0x795F, 0x795F]));
                const unicodeCodes2860 = new RegExp(String.fromCodePoint(0x6EFE));
                const unicodeCodes2861 = new RegExp(String.fromCodePoint(...[0x8349, 0x6CE5, 0x99AC]));
                const unicodeCodes2862 = String.fromCodePoint(...[0x904B, 0x6C23]);
                const unicodeCodes2863 = String.fromCodePoint(...[0x5751, 0x8CA8]);
                const unicodeCodes2864 = String.fromCodePoint(...[0x9B3C, 0x9B3C, 0x5C48, 0x5C48]);
                const unicodeCodes2865 = new RegExp(String.fromCodePoint(...[0x7279, 0x9EBD, 0x7684]));
                const unicodeCodes2866 = new RegExp(String.fromCodePoint(...[0x7279, 0x9EBD]));
                const unicodeCodes2867 = new RegExp(String.fromCodePoint(...[0x8349, 0xFF0C]));
                const unicodeCodes2868 = new RegExp(String.fromCodePoint(...[0x8FD9, 0x4E2A]));
                const unicodeCodes2869 = new RegExp(String.fromCodePoint(...[0x8349, 0x3002]));
                const unicodeCodes2870 = new RegExp(String.fromCodePoint(...[0x4F60, 0x4ED6, 0x5AB6]));
                const unicodeCodes2871 = new RegExp(String.fromCodePoint(...[0x72D7, 0x7B56, 0x5212]));
                //替换后的内容不要用regex
                const unicodeCodes2872 = String.fromCodePoint(...[0x7B56, 0x5212]);
                const unicodeCodes2873 = new RegExp(String.fromCodePoint(...[0x72D7, 0x66F0, 0x7684]));
                const unicodeCodes2874 = new RegExp(String.fromCodePoint(...[0x72D7, 0x4E1C, 0x897F]));
                const unicodeCodes2875 = new RegExp(String.fromCodePoint(...[0x6EDA, 0x5F00]), 'g');
                const unicodeCodes2876 = new RegExp(String.fromCodePoint(...[0x201C, 0x6EDA]), 'g');
                const unicodeCodes2877 = new RegExp(String.fromCodePoint(...[0x6EDA, 0x3002]), 'g');
                const unicodeCodes2878 = new RegExp(String.fromCodePoint(...[0x6EDA, 0x201D]), 'g');
                const unicodeCodes2879 = new RegExp(String.fromCodePoint(...[0x6EDA, 0xFF01]), 'g');
                const unicodeCodes2880 = new RegExp('干竹岭', 'g');

                // 对每个转换后的文本依次执行替换
                converted = converted.map(text =>
                    text
                        .replace(unicodeCodes2847, '')
                        .replace(unicodeCodes2848, '')
                        .replace(unicodeCodes2849, '')
                        .replace(unicodeCodes2850, unicodeCodes2851)
                        .replace(unicodeCodes2852, unicodeCodes2853)
                        .replace(unicodeCodes2854, '')
                        .replace(unicodeCodes2855, '')
                        .replace(unicodeCodes2856, unicodeCodes2862)
                        .replace(unicodeCodes2857, unicodeCodes2863)
                        .replace(unicodeCodes2858, '')
                        .replace(unicodeCodes2859, unicodeCodes2864)
                        .replace(unicodeCodes2860, '')
                        .replace(unicodeCodes2861, '')
                        .replace(unicodeCodes2865, '')
                        .replace(unicodeCodes2866, '')
                        .replace(unicodeCodes2867, '')
                        .replace(unicodeCodes2868, '')
                        .replace(unicodeCodes2869, '')
                        .replace(unicodeCodes2870, '')
                        .replace(unicodeCodes2871, unicodeCodes2872)
                        .replace(unicodeCodes2873, '')
                        .replace(unicodeCodes2874, '')
                        .replace(unicodeCodes2875, '')
                        .replace(unicodeCodes2876, '')
                        .replace(unicodeCodes2877, '')
                        .replace(unicodeCodes2878, '')
                        .replace(unicodeCodes2879, '')
                        .replace(unicodeCodes2880, '乾竹岭')
                );

                // 4. 将处理后的文本写回 DOM
                /*textNodes.forEach((n, idx) => {
                    if (/^\s*(?:【记住|台湾小|【写到|GOOGLE|（请记住|本书由|记住首发|请记住本|本书首发|追台湾|找台湾|看台湾|读台湾|天天看小说|（由于缓存|【由于缓存)/.test(converted[idx])) {
                        n.nodeValue = "";
                        return;
                    }
                    n.nodeValue = converted[idx];
                });*/

                // 同步使用 filterRegex（无需 await）
                textNodes.forEach((n, idx) => {
                    if (filterRegex && filterRegex.test(converted[idx])) {
                        n.nodeValue = "";
                        return;
                    }
                    n.nodeValue = converted[idx];
                });
            }

            // 3. 转换单个章节（仅当未标记）
            function convertChapter(chapterElement) {
                if (chapterElement.hasAttribute(attrMark)) return;

                let paragraphs;
                if (paragraphSelector == ''){
                    paragraphs = [chapterElement];
                }else {
                    paragraphs = chapterElement.querySelectorAll(paragraphSelector);
                }
                if (paragraphs.length === 0) return;

                // 对每个段落，仅转换其文本节点
                paragraphs.forEach(p => convertTextNodes(p));

                chapterElement.setAttribute(attrMark, 'true');
                console.log(`转换章节，包含 ${paragraphs.length} 个段落`);
            }

            // 4. 转换所有已有章节
            chapters.forEach(convertChapter);

            // 5. 获取父容器（所有章节的共同父节点）
            const container = containerSelector !== '' ? document.querySelector(containerSelector) : chapters[0].parentNode;
            if (!container) {
                console.warn('无法获取章节的父容器，监听功能失效');
                return null;
            }

            // 6. 设置 MutationObserver 监听父容器的子节点变化
            let observer = null;
            if (observe) {
                // 防止同一父容器被重复绑定
                if (observedContainers.has(container)) {
                    console.log('父容器已绑定监听，跳过');
                    return null;
                }

                observer = new MutationObserver((mutations) => {
                    for (const mutation of mutations) {
                        if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                            for (const node of mutation.addedNodes) {
                                if (node.nodeType === Node.ELEMENT_NODE) {
                                    // 翻页脚本（ Pagetual）会一次性将新章节内容整体直接添加
                                    const el = node.matches(chapterSelector)? node : node.querySelector(chapterSelector);
                                    if (el) {
                                        convertChapter(el);

                                    }

                                }
                            }
                        }
                    }
                });

                observer.observe(container, {
                    childList: true,
                    subtree: true
                });

                observedContainers.add(container);
                console.log('已启动监听父容器，等待新章节加入');
            }

            return observer;
        }

        // 返回 Promise，以便外部可以等待
        return run();
    }



    //=============== main方法 ==============
    if (navigator.userAgent !== "Mozilla/5.0 (Linux; Android 10; HLK-AL00 Build/HONORHLK-AL00) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.200 Mobile Safari/537.36") {
        // 非 Alook Browser， 启动触屏翻页
        let container = document;
        if  (host.endsWith('69shuba.com')){
            //阻止原本 touchend 触发的匿名事件（显示/隐藏菜单）
            window.addEventListener('touchend', e => e.stopImmediatePropagation(),{ capture: true, passive: false });
        }
        if (host === 'twkan.com') {
            //阻止原本 touchend 触发的匿名事件（显示/隐藏菜单）
            window.addEventListener('mousedown', e => e.stopImmediatePropagation(),{ capture: true, passive: false });
        }

        container.addEventListener('click', function (e) {
            // 排除交互元素（按钮、链接、输入框、下拉框、文本域等）
            const tag = e.target.tagName.toLowerCase();
            if (['a', 'button', 'input', 'textarea', 'select'].includes(tag)) return;
            if (e.target.closest('a, button, input, textarea, select')) return;

            const step = window.innerHeight - 20;     // 每次滚动像素
            const halfHeight = window.innerHeight / 2;     // 屏幕中线

            if (e.clientY < halfHeight) {
                // 点击上半屏 → 向上翻页
                window.scrollBy(0, -step);
            } else {
                // 点击下半屏 → 向下翻页
                window.scrollBy(0, step);
            }
        });

    }

    if (host === 'm.qidian.com' && path.startsWith('/chapter')) {
        const chapterWrapperSelector = '.chapter-wrapper';
        let chapterWrapperContainer;

        function clearChapter(chapterWrapper) {
            console.info('clearChapter: 开始');

            // chapter selector id
            // const parts = location.pathname.split('/');
            // const chapterSelector = '#c-' + parts[parts.length - 2];
            // console.info('章节元素ID:', chapterSelector);   // 打印构造的选择器

            // 查找章节主体 <main> 元素
            let chapter = chapterWrapper.querySelector('main');
            chapter.parentNode.querySelector('.title > .review').remove();

            chapterWrapper.querySelector('[class^="_moreComment"]').remove();
            chapterWrapper.querySelector('#r-recommends')?.remove();

            // 查找所有 .review-content 并逐个移除
            let reviewContents = chapter.querySelectorAll('.review-content');
            console.debug('找到 .review-content 数量:', reviewContents.length);
            reviewContents.forEach(function (element) {
                element.parentNode.removeChild(element);
                console.debug('已移除 .review-content 元素'); // 每移除一个打印一次
            });

            // 移除作者发言区域
            console.debug('移除 #r-authorSay');          // 打印移除操作完成
            document.getElementById('r-authorSay').remove();

            // 查找所有 .review 并逐个移除
            let reviews = chapter.querySelectorAll('* .review');
            console.debug('找到 .review 数量:', reviews.length);
            reviews.forEach(function (element) {
                element.parentNode.removeChild(element);
            });

            console.info('clearChapter: 执行完成');
        }

        const clearChapterAdditionalDelay = 5;

        loadElement(chapterWrapperSelector, (chapterWrapper, randomId) => {

            // 删除弹窗 #teleported
            console.info(`main[${randomId}: 移除 #teleported`);           // 打印弹窗移除
            document.getElementById('teleported').remove();
            document.querySelector('nav').remove();

            let existingChapters = document.querySelectorAll(chapterWrapperSelector);
            console.info(`main[${randomId}: check existing chapterWrapper,  numbers: ${existingChapters?.length}`);

            for (let i = 0; i < existingChapters.length; i++) {
                let chapterWrapper = existingChapters[i];
                loadElement('.review > .review-count', (a, randomId) => {
                    console.debug(`callback[${randomId}]: clear existing chapter[${i + 1}]`)
                    clearChapter(chapterWrapper);
                }, 0, 1, null);
            }

            // 保存父容器以便后续监听
            chapterWrapperContainer = chapterWrapper.parentNode;

            // 监听父容器内新增的子节点（新章节）
            observeChildCreation(chapterWrapperContainer, (chapterWrapper) => {
                console.info('监听回调触发，新节点:', chapterWrapper); // 打印新节点

                if (!chapterWrapper || !chapterWrapper.className.startsWith(chapterWrapperSelector.substr(1))) {
                    return false;
                }

                // 延迟 2 秒后清理新章节
                loadElement('.review > .review-count', (a, randomId) => {
                    console.debug(`callback[${randomId}]: clear new chapter`)
                    clearChapter(chapterWrapper);
                }, 0)

                // 监听器持续监听，不关闭
                return false;
            })

            console.debug(`callback[${randomId}]: end`)
        }, 500);

        // 脚本主体结束
        return;
    }



    if (host === 'm.xsw.tw') {
        applySimplifiedChinese('.content', '#nr1');

        function nextChapterId() {
            'use strict';

            const XSW_STORAGE_KEY = 'xsw_chapter_ids_';
            const XSW_LAST_READ_KEY = 'xsw_last_read_';
            const XSW_PENDING_SCROLL_KEY = 'xsw_pending_scroll_';

            let trackerInitialized = false;
            let allowRecord = false;

            const DLOG = (...args) => console.log('%c[XSW-DEBUG]', 'color:#f60;font-weight:bold', ...args);

            // ---------- 工具函数 ----------
            function getChapterIdFromUrl(url) {
                const match = url.match(/\/\d+\/(\d+)\.html/);
                return match ? match[1] : null;
            }

            function getNovelIdFromUrl(url) {
                const match = url.match(/\/\d+\//);
                return match ? match[0].replace(/\//g, '') : null;
            }

            function toAbsoluteUrl(href) {
                if (!href) return null;
                try {
                    return new URL(href, window.location.href).href;
                } catch (e) {
                    return href;
                }
            }

            function getMaxScroll() {
                const h = Math.max(
                    document.documentElement.scrollHeight,
                    document.body ? document.body.scrollHeight : 0
                );
                return Math.max(0, h - window.innerHeight);
            }

            // 双保险滚动，绕过 scroll-behavior 影响
            function forceScroll(y) {
                const html = document.documentElement;
                const oldBehavior = html.style.scrollBehavior;
                html.style.scrollBehavior = 'auto';
                try {
                    window.scrollTo(0, y);
                    html.scrollTop = y;
                    if (document.body) document.body.scrollTop = y;
                } finally {
                    html.style.scrollBehavior = oldBehavior;
                }
                DLOG(`forceScroll(${y}) 后 window.scrollY =`, window.scrollY,
                    'html.scrollTop =', html.scrollTop);
            }

            // ---------- 存储 ----------
            function saveChapterIds(ids) {
                const novelId = getNovelIdFromUrl(window.location.href);
                GM_setValue(XSW_STORAGE_KEY + novelId, JSON.stringify(ids));
            }

            function loadChapterIds() {
                const novelId = getNovelIdFromUrl(window.location.href);
                const data = GM_getValue(XSW_STORAGE_KEY + novelId);
                return data ? JSON.parse(data) : [];
            }

            function getNovelId() {
                return getNovelIdFromUrl(window.location.href);
            }

            // ---------- 章节名 ----------
            function getChapterTitle() {
                const titleEl = document.querySelector('#nr_title, .nr_title');
                if (titleEl) {
                    const t = titleEl.textContent.trim();
                    if (t) return t;
                }

                const re = /第[零一二三四五六七八九十百千万两\d]+[章節节回]/;
                const selectors = ['.readtitle', '.chapter-title', '.title', '.bookname h1', 'h1'];
                for (const sel of selectors) {
                    const el = document.querySelector(sel);
                    if (el) {
                        const t = el.textContent.trim();
                        if (t && re.test(t)) return t;
                    }
                }

                const title = document.title || '';
                const m = title.match(/(第[零一二三四五六七八九十百千万两\d]+[章節节回][^_|]*)/);
                if (m) return m[1].trim();

                const parts = title.split('_').map(s => s.trim()).filter(Boolean);
                for (const p of parts) {
                    if (re.test(p)) return p;
                }
                return parts[0] || title.trim();
            }

            // ---------- 阅读记录 ----------
            function saveLastReadRecord(record) {
                const novelId = getNovelId();
                if (!novelId) return;
                GM_setValue(XSW_LAST_READ_KEY + novelId, JSON.stringify(record));
            }

            function loadLastReadRecord() {
                const novelId = getNovelId();
                if (!novelId) return null;
                const data = GM_getValue(XSW_LAST_READ_KEY + novelId);
                return data ? JSON.parse(data) : null;
            }

            // ---------- 替换 1：setPendingScroll ----------
            function setPendingScroll(scrollY, scrollPercent) {
                const novelId = getNovelId();
                if (!novelId) {
                    DLOG('setPendingScroll: novelId 为空，放弃');
                    return;
                }
                const key = XSW_PENDING_SCROLL_KEY + novelId;
                const payload = JSON.stringify({
                    scrollY: Number(scrollY) || 0,
                    scrollPercent: Number(scrollPercent) || 0
                });

                try {
                    sessionStorage.setItem(key, payload);
                    DLOG('setPendingScroll sessionStorage 写入:', payload);
                } catch (e) {
                    DLOG('sessionStorage 写入失败:', e);
                }

                GM_setValue(key, payload);
                DLOG('setPendingScroll GM 写入:', payload);
            }

// ---------- 替换 2：consumePendingScroll ----------
            function consumePendingScroll() {
                const novelId = getNovelId();
                if (!novelId) {
                    DLOG('consumePendingScroll: novelId 为空');
                    return null;
                }
                const key = XSW_PENDING_SCROLL_KEY + novelId;

                let val = null;

                // 读 sessionStorage
                try {
                    const sVal = sessionStorage.getItem(key);
                    DLOG(`consumePendingScroll sessionStorage(${key}):`, sVal);
                    if (sVal !== null) {
                        val = sVal;
                        sessionStorage.removeItem(key);
                    }
                } catch (e) {
                    DLOG('sessionStorage 读取失败:', e);
                }

                // 无论 sessionStorage 是否有值，GM 都要读并删除，防止残留
                const gVal = GM_getValue(key);
                DLOG(`consumePendingScroll GM(${key}):`, gVal);
                if (gVal !== undefined && gVal !== null && gVal !== '') {
                    GM_deleteValue(key);
                    if (val === null || val === '') {
                        val = gVal;
                    }
                }

                if (val === undefined || val === null || val === '') {
                    DLOG('consumePendingScroll 无有效值');
                    return null;
                }

                if (/^\d+$/.test(String(val))) {
                    return { scrollY: Number(val), scrollPercent: 0 };
                }
                try {
                    const obj = JSON.parse(val);
                    return {
                        scrollY: Number(obj.scrollY) || 0,
                        scrollPercent: Number(obj.scrollPercent) || 0
                    };
                } catch (e) {
                    DLOG('consumePendingScroll 解析失败:', e);
                    return { scrollY: Number(val) || 0, scrollPercent: 0 };
                }
            }
            function clearPendingScroll() {
                const novelId = getNovelId();
                if (!novelId) return;
                const key = XSW_PENDING_SCROLL_KEY + novelId;
                try {
                    sessionStorage.removeItem(key);
                    DLOG('clearPendingScroll sessionStorage 已清除');
                } catch (e) {}
                GM_deleteValue(key);
                DLOG('clearPendingScroll GM 已清除');
            }

// ---------- 替换 3：renderLastReadRecord 里的点击逻辑 ----------
// 把 a.addEventListener('click', ...) 整段替换为：


            function updateReadingRecord() {
                const currentUrl = window.location.href;
                if (!/^https:\/\/m\.xsw\.tw\/\d+\/\d+\.html$/.test(currentUrl)) return;
                if (!allowRecord) {
                    DLOG('updateReadingRecord: allowRecord=false，跳过');
                    return;
                }

                const chapterTitle = getChapterTitle();
                const scrollY = window.scrollY || window.pageYOffset || 0;
                const maxScroll = getMaxScroll();
                const scrollPercent = maxScroll > 0
                    ? Math.min(100, Math.max(0, Math.round((scrollY / maxScroll) * 100)))
                    : 0;

                const nextEl = document.querySelector("[id^='pb_next']");
                const nextChapterUrl = nextEl ? toAbsoluteUrl(nextEl.getAttribute('href')) : null;

                const record = {
                    chapterUrl: currentUrl,
                    chapterTitle,
                    scrollY,
                    scrollPercent,
                    nextChapterUrl,
                    timestamp: Date.now()
                };
                saveLastReadRecord(record);
                DLOG('updateReadingRecord 保存:', record);
            }

            // ---------- 恢复 + 记录 ----------
            function initReadingTracker() {
                if (trackerInitialized) {
                    DLOG('initReadingTracker 已初始化，跳过');
                    return;
                }
                trackerInitialized = true;

                DLOG('initReadingTracker 开始, readyState =', document.readyState,
                    'URL =', location.href);
                DLOG('初始状态: scrollY =', window.scrollY,
                    'scrollHeight =', document.documentElement.scrollHeight,
                    'innerHeight =', window.innerHeight,
                    'max =', getMaxScroll());

                // 禁用浏览器自动恢复滚动，避免覆盖我们的 scrollTo
                if ('scrollRestoration' in history) {
                    history.scrollRestoration = 'manual';
                    DLOG('已设置 history.scrollRestoration = manual');
                }

                const pending = consumePendingScroll();
                DLOG('pending =', pending);

                if (pending && (pending.scrollY > 0 || pending.scrollPercent > 0)) {
                    DLOG('有 pending，1 秒后滚动');
                    setTimeout(() => {
                        const max = getMaxScroll();
                        let target;
                        if (pending.scrollPercent > 0 && max > 0) {
                            target = Math.min(max, Math.round(max * pending.scrollPercent / 100));
                        } else {
                            target = Math.min(max, pending.scrollY);
                        }
                        DLOG('定时器触发: max =', max, 'target =', target,
                            '滚动前 scrollY =', window.scrollY);

                        forceScroll(target);

                        // 监控 2 秒，位置被重置就重新滚
                        let checkCount = 0;
                        const monitor = setInterval(() => {
                            checkCount++;
                            const cur = window.scrollY;
                            DLOG(`监控第 ${checkCount} 次: scrollY = ${cur}, target = ${target}`);
                            if (Math.abs(cur - target) > 50) {
                                DLOG('位置被重置，重新滚到', target);
                                forceScroll(target);
                            }
                            if (checkCount >= 1) {
                                clearInterval(monitor);
                                allowRecord = true;
                                updateReadingRecord();
                                DLOG('监控结束，最终 scrollY =', window.scrollY);
                            }
                        }, 200);
                    }, 500);
                } else {
                    DLOG('无 pending，直接记录当前位置');
                    allowRecord = true;
                    updateReadingRecord();
                }

                let timer = null;
                window.addEventListener('scroll', () => {
                    if (!allowRecord) return;
                    if (timer) clearTimeout(timer);
                    timer = setTimeout(updateReadingRecord, 500);
                });
                window.addEventListener('beforeunload', () => {
                    if (allowRecord) updateReadingRecord();
                });
                document.addEventListener('visibilitychange', () => {
                    if (document.visibilityState === 'hidden' && allowRecord) {
                        updateReadingRecord();
                    }
                });
            }

            // ---------- 目录页：展示记录 ----------
            function renderLastReadRecord() {
                const record = loadLastReadRecord();
                DLOG('renderLastReadRecord, record =', record);
                if (!record) return;
                if (document.getElementById('xsw-last-read-record')) {
                    DLOG('记录块已存在，跳过');
                    return;
                }

                const chapterList = document.querySelector('.chapter');
                if (!chapterList) {
                    DLOG('未找到 .chapter，无法插入记录块');
                    return;
                }

                const div = document.createElement('div');
                div.id = 'xsw-last-read-record';
                div.style.cssText = 'padding:10px;margin:10px 0;background:#f5f5f5;border:1px solid #ddd;border-radius:5px;font-size:14px;';

                const label = document.createTextNode('上次阅读：');
                const a = document.createElement('a');
                a.href = record.chapterUrl;
                a.textContent = record.chapterTitle || '未知章节';
                a.style.cssText = 'color:#0066cc;cursor:pointer;';

                a.addEventListener('click', function (e) {
                    e.preventDefault();
                    DLOG('点击记录, record =', record);
                    const threshold = 95;
                    if (record.scrollPercent >= threshold && record.nextChapterUrl) {
                        DLOG('进度 >= 95%，先清除残留 pending，再跳转下一章:', record.nextChapterUrl);
                        clearPendingScroll(); // 关键：防止旧 pending 在新章节页误触发滚动
                        window.location.href = record.nextChapterUrl;
                    } else {
                        DLOG('跳回原章节并恢复位置:', record.chapterUrl,
                            'scrollY =', record.scrollY, 'scrollPercent =', record.scrollPercent);
                        setPendingScroll(record.scrollY || 0, record.scrollPercent || 0);
                        setTimeout(() => {
                            window.location.href = record.chapterUrl;
                        }, 100);
                    }
                });

                const span = document.createElement('span');
                span.textContent = ` 阅读进度 ${record.scrollPercent}%`;
                span.style.cssText = 'color:#666;margin-left:8px;';

                div.appendChild(label);
                div.appendChild(a);
                div.appendChild(span);

                chapterList.parentNode.insertBefore(div, chapterList);
                DLOG('记录块已插入');
            }

            // ---------- 最新十章 ----------
            function fetchLatestChapters() {
                const currentUrl = window.location.href;
                if (!/^https:\/\/m\.xsw\.tw\/\d+\/$/.test(currentUrl)) return;

                const links = document.querySelectorAll('.chapter > li > a');
                const chapterIds = [];
                const count = Math.min(links.length, 10);

                for (let i = 0; i < count; i++) {
                    const id = getChapterIdFromUrl(links[i].getAttribute('href'));
                    if (id) chapterIds.push(id);
                }

                chapterIds.reverse();

                if (chapterIds.length > 0) {
                    saveChapterIds(chapterIds);
                    DLOG('已保存最新十章 chapterId（升序）:', chapterIds);
                } else {
                    DLOG('未提取到 chapterId');
                }
            }

            // ---------- 修正下一页 ----------
            function fixNextChapterLink() {
                const currentUrl = window.location.href;
                if (!/^https:\/\/m\.xsw\.tw\/\d+\/\d+\.html$/.test(currentUrl)) return;

                const currentChapterId = getChapterIdFromUrl(currentUrl);
                if (!currentChapterId) return;

                const chapterIds = loadChapterIds();
                if (chapterIds.length === 0) {
                    DLOG('尚无 chapterId 列表，请先访问目录页');
                    return;
                }

                const index = chapterIds.indexOf(currentChapterId);
                if (index === -1) {
                    DLOG('当前章节不在列表中，无需修正');
                    return;
                }

                const nextIndex = index + 1;
                if (nextIndex >= chapterIds.length) {
                    DLOG("it's the latest chapter, no more");
                    return;
                }

                const nextChapterId = chapterIds[nextIndex];
                const novelId = getNovelIdFromUrl(currentUrl);
                const nextElements = document.querySelectorAll("[id^='pb_next']");
                if (nextElements.length === 0) {
                    DLOG('未找到 pb_next 元素');
                    return;
                }

                for (let i = 0; i < nextElements.length; i++) {
                    const nextEl = nextElements[i];
                    const currentHref = nextEl.getAttribute('href');
                    const expectedHref = `/${novelId}/${nextChapterId}.html`;
                    if (currentHref === expectedHref) {
                        DLOG('下一页链接已是正确的');
                    } else {
                        nextEl.setAttribute('href', expectedHref);
                        DLOG(`已修正下一页链接: ${currentHref} -> ${expectedHref}`);
                    }
                }
            }

            // ---------- 初始化 ----------
            function init() {
                const isIndex = /^https:\/\/m\.xsw\.tw\/\d+\/$/.test(window.location.href);
                const isChapter = /^https:\/\/m\.xsw\.tw\/\d+\/\d+\.html$/.test(window.location.href);
                DLOG('init 被调用, URL =', location.href,
                    'readyState =', document.readyState,
                    'isIndex =', isIndex, 'isChapter =', isChapter);

                if (isIndex) {
                    fetchLatestChapters();
                    renderLastReadRecord();
                }

                if (isChapter) {
                    const run = () => {
                        DLOG('章节页 run() 执行');
                        fixNextChapterLink();
                        initReadingTracker();
                    };
                    if (document.readyState === 'loading') {
                        DLOG('等待 DOMContentLoaded');
                        document.addEventListener('DOMContentLoaded', run, { once: true });
                    } else {
                        run();
                    }
                }
            }

            init();

            let lastUrl = window.location.href;
            setInterval(() => {
                if (window.location.href !== lastUrl) {
                    DLOG('SPA URL 变化:', lastUrl, '->', window.location.href);
                    lastUrl = window.location.href;
                    trackerInitialized = false;
                    allowRecord = false;
                    init();
                }
            }, 3000);
        }
        nextChapterId();

        return;
    }
    if (window.location.host === 'ttks.tw' || window.location.host === 'www.wa01.com') {
        // 只需一行，传入章节选择器和段落选择器
        applySimplifiedChinese('.content', 'p');
    }

    if (host === 'czbooks.net') {
        applySimplifiedChinese('.content', '');
    }
    if (host === 'twkan.com') {
        // 网页会检测简体繁体，如何与设置不符合会自动转换
        // 章节嵌套在第三层，监听到的时第一层元素添加
        setTimeout(() => applySimplifiedChinese('[id^="txtcontent"]', '', {containerSelector: "#container"}), 1000)

    }
    if (host.endsWith('69shuba.com')){
        applySimplifiedChinese('.txtnav', '');

    }

    if (host === 'www.youtube.com') {

        if (!path.endsWith("/playlists") && path.startsWith('/@') && !path.endsWith("/videos")) {
            window.location.replace(url + "/videos");
            return;
        }

        if (path.startsWith('/watch')) {
            loadElement('video.video-stream', (video) => {
                if (!video) {
                    console.warn('[yt] video element not found');
                    return;
                }
                console.log('[yt] video element loaded:', video);

                let onPlay = () => {
                    console.log('[yt] onPlay triggered');

                    skipStart(video);
                };

                let isPlaying = !video.paused && !video.ended && video.readyState > 0;
                console.log('[yt] isPlaying check =>', {
                    paused: video.paused,
                    ended: video.ended,
                    readyState: video.readyState,
                    isPlaying,
                });

                if (isPlaying || true) {
                    console.log('[yt] already playing, run onPlay immediately');
                    onPlay();
                } else {
                    console.log('[yt] not playing, add once play listener');
                    video.addEventListener("play", onPlay, { once: true });
                }
            });


        }

        function skipStart(video) {
            // ========== 配置区：自定义规则列表 ==========
            // 规则说明：
            // youtuber: UP主名称（需和页面上 a.yt-formatted-string 显示的文本完全一致）
            // type: 规则类型，可选值：
            //   - 'skip_start'：跳过视频开头，直接跳转到指定秒数位置
            //   - 'pause_remain'：视频播放到结尾剩余指定秒数时，自动暂停
            // seconds：时间数值（单位：秒）
            const videoRules = [
                // { youtuber: '丹牛食', type: 'pause_remain', seconds: 10 },
                { youtuber: 'IC实验室', type: 'pause_remain', seconds: 7 }
            ];

            // ========== 核心逻辑区 ==========

            /**
             * 获取当前视频的 UP 主名称
             */
            function getCurrentYoutuber() {
                return document.querySelector('span[itemprop="author"] > link[itemprop="name"]')?.getAttribute('content')
                    || document.querySelector('a.yt-formatted-string')?.textContent?.trim();
            }

            /**
             * 匹配当前UP主对应的规则
             * @param {string} youtuberName - UP主名称
             * @returns {object|undefined} 匹配到的规则
             */
            function matchRule(youtuberName) {
                return videoRules.find(rule => rule.youtuber === youtuberName);
            }

            /**
             * 初始化视频控制逻辑
             */
            function initVideoControl() {
                // 获取视频元素, 参数传入
                // const video = document.querySelector('video.video-stream');
                if (!video) {
                    console.warn('[视频控制脚本] 未找到视频元素 video.video-stream');
                    return;
                }

                // 获取当前UP主并匹配规则
                const currentYoutuber = getCurrentYoutuber();
                const matchedRule = matchRule(currentYoutuber);

                if (!matchedRule) {
                    console.log(`[视频控制脚本] 当前UP主「${currentYoutuber}」无匹配规则`);
                    return;
                }

                console.log(`[视频控制脚本] 匹配规则：${currentYoutuber} - ${matchedRule.type} ${matchedRule.seconds}秒`);

                // 1. 处理「跳过视频开头」规则
                if (matchedRule.type === 'skip_start') {
                    const skipSeconds = matchedRule.seconds;

                    const applySkip = () => {
                        // 防护：视频总时长小于跳过时间时不执行
                        if (video.duration > skipSeconds) {
                            video.currentTime = skipSeconds;
                            console.log(`[视频控制脚本] 已跳过开头 ${skipSeconds} 秒`);
                        }
                    };

                    // 元数据已加载则直接执行，未加载则等待加载完成后执行一次
                    if (video.readyState >= 1) {
                        applySkip();
                    } else {
                        video.addEventListener('loadedmetadata', applySkip, { once: true });
                    }
                }

                // 2. 处理「剩余固定秒数后暂停」规则
                if (matchedRule.type === 'pause_remain') {
                    let hasPaused = false; // 防重复触发标记

                    const checkRemainTime = () => {
                        if (hasPaused || !video.duration) return;

                        const remainTime = video.duration - video.currentTime;
                        // 剩余时间小于等于设定值，且视频处于播放状态时暂停
                        if (remainTime <= matchedRule.seconds && !video.paused) {
                            video.pause();
                            hasPaused = true;
                            console.log(`[视频控制脚本] 剩余 ${remainTime.toFixed(1)} 秒，已自动暂停`);
                        }
                    };

                    // 监听播放进度更新
                    video.addEventListener('timeupdate', checkRemainTime);

                    // 视频播放结束后重置标记，重播时可再次触发
                    video.addEventListener('ended', () => {
                        hasPaused = false;
                    });
                }
            }
            initVideoControl();
        }



        loadElement('.ytp-size-button', (button) => {


            const tryClick = () => {
                console.info("点击 theater mode")
                if (document.body.id === "" && button.getAttribute('data-tooltip-title') === 'Theater mode (t)') {
                    button.click();
                }
            };

            // 1. 先检查一次当前状态（关键：否则进入页面时不会触发）
            tryClick();

            // 2. 监听属性变化
            // maximize, 进入全屏时 body.id 变为
            const observer = new MutationObserver(tryClick);
            observer.observe(document.body, {
                attributes: true,
                attributeFilter: ['id'],
            });
        });


        return;
    }



})();
