(() => {
    'use strict';

    const appList = document.getElementById('appList');
    const detail = document.getElementById('detail');
    const searchInput = document.getElementById('searchInput');
    const themeBtn = document.getElementById('themeBtn');
    const shareLabel = '📋 共有URLをコピー';

    function asText(value) {
        return typeof value === 'string' ? value : '';
    }

    function asArray(value) {
        return Array.isArray(value) ? value : [];
    }

    function isRecord(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    }

    function readApps(data) {
        return data.filter(app => isRecord(app) && /^[a-z0-9_]+$/.test(asText(app.id)))
            .map(app => ({
                id: app.id,
                name: asText(app.name),
                shortDescription: asText(app.shortDescription),
                tags: asArray(app.tags).filter(tag => typeof tag === 'string'),
                searchKeywords: asArray(app.searchKeywords).filter(word => typeof word === 'string'),
                manual: asText(app.manual),
                author: asText(app.author),
                aiInfo: (Array.isArray(app.aiInfo) ? app.aiInfo : [app.aiInfo])
                    .filter(isRecord)
                    .map(ai => ({ model: asText(ai.model), version: asText(ai.version) }))
                    .filter(ai => ai.model.trim()),
                promptUrl: asText(app.promptUrl).trim(),
                promptLicense: asText(app.promptLicense).trim(),
                referencedOSS: asArray(app.referencedOSS).filter(oss =>
                    isRecord(oss) && asText(oss.name).trim() &&
                    typeof oss.url === 'string' && typeof oss.license === 'string'),
                referenceArticles: asArray(app.referenceArticles).filter(article =>
                    isRecord(article) && asText(article.title).trim() && typeof article.url === 'string'),
                screenshots: asArray(app.screenshots).filter(name =>
                    typeof name === 'string' && /^[a-z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(name)),
            }));
    }

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function button(className, text) {
        const node = element('button', className, text);
        node.type = 'button';
        return node;
    }

    function safeUrl(raw) {
        if (!raw.trim()) return null;
        try {
            const url = new URL(raw.trim(), location.href);
            if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
            if (url.protocol === 'file:' && location.protocol === 'file:') return url.href;
        } catch {
            return null;
        }
        return null;
    }

    function newTabLink(href, label, className) {
        const link = element('a', className, label);
        link.href = href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        return link;
    }

    function metadataLink(raw, label) {
        const url = safeUrl(raw);
        return url ? newTabLink(url, label, 'link-badge') : element('span', '', label);
    }

    function appPath(app, file = 'index.html') {
        return './apps/' + app.id + '/' + file;
    }

    function appUrl(app) {
        return new URL('?app=' + encodeURIComponent(app.id), location.href);
    }

    function setActive(item, active) {
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', String(active));
    }

    function renderAppList(apps, selectedApp) {
        const keyword = searchInput.value.toLowerCase().trim();
        const matches = apps.filter(app =>
            [app.name, app.shortDescription, ...app.tags, ...app.searchKeywords]
                .some(value => value.toLowerCase().includes(keyword)));
        appList.replaceChildren();
        for (const app of matches) {
            const item = button('app-item');
            const description = Array.from(app.shortDescription);
            item.append(
                element('span', 'app-title', app.name),
                element('span', 'app-description',
                    description.length > 45 ? description.slice(0, 45).join('') + '…' : app.shortDescription),
            );
            if (app.tags.length) {
                const tags = element('span', 'tag-container');
                tags.append(...app.tags.map(tag => element('span', 'tag', tag)));
                item.append(tags);
            }
            setActive(item, app === selectedApp);
            item.addEventListener('click', () => {
                const previous = appList.querySelector('.active');
                if (previous) setActive(previous, false);
                setActive(item, true);
                selectApp(app);
            });
            appList.append(item);
        }
        if (!matches.length) appList.append(element('p', 'list-message', '該当なし'));
    }

    function infoSection(parent, title, content) {
        const section = element('div', 'info-section');
        section.append(element('h4', 'section-label', title), content);
        parent.append(section);
    }

    function renderManual(text) {
        const manual = element('div', 'manual-box');
        for (const [index, line] of text.split(/\r\n|\r|\n|<br(?: ?\/)?>/i).entries()) {
            if (index) manual.append(element('br'));
            manual.append(element('span', '', line));
        }
        return manual;
    }

    function renderReferences(entries, renderEntry) {
        const list = element('ul', 'section-body reference-list');
        for (const entry of entries) {
            const item = element('li');
            renderEntry(item, entry);
            list.append(item);
        }
        return list;
    }

    function renderLicenses(app) {
        const box = element('div', 'license-box');
        const source = element('div', 'license-sub-section');
        source.append(
            element('strong', 'box-sub-title', '【ソースコード】'),
            element('span', '', '・AI が生成した部分：著作権を主張しません（法律で認められる範囲で、CC0・パブリックドメインと同じ扱い）'),
            element('br'),
            element('span', '', '・人間手直し部分：'),
            element('strong', '', '0BSD ライセンス'),
        );
        if (app.referencedOSS.length) {
            source.append(element('p', 'oss-notice',
                '※上記の参考OSSに依拠するコード部分には、該当するOSSのライセンスが優先して適用されます。'));
        }
        box.append(source);

        if (app.promptUrl) {
            const prompt = element('div', 'license-sub-section');
            const license = app.promptLicense.toUpperCase();
            let licenseLabel = element('span', '', app.promptLicense);
            if (license.includes('CC BY 4.0')) {
                licenseLabel = newTabLink('https://creativecommons.org/licenses/by/4.0/',
                    'Licensed under CC BY 4.0', 'link-badge');
            } else if (license.includes('CC0')) {
                licenseLabel = newTabLink('https://creativecommons.org/publicdomain/zero/1.0/',
                    'Licensed under CC0 1.0', 'link-badge');
            }
            prompt.append(
                element('strong', 'box-sub-title', '【プロンプト】'),
                element('span', '', '©' + (app.author || 'NameOfLicenser') + ' ('),
                licenseLabel,
                element('span', '', ')'),
            );
            box.append(prompt);
        }
        return box;
    }

    function renderInformation(app) {
        const info = element('section', 'information');
        info.append(element('h3', 'info-title', 'Information'));
        if (app.manual.trim()) infoSection(info, 'マニュアル', renderManual(app.manual));
        if (app.author.trim()) infoSection(info, '作者', element('p', 'section-body', app.author));
        if (app.aiInfo.length) {
            const models = app.aiInfo.map(ai =>
                ai.model + (ai.version.trim() ? ' (' + ai.version + ')' : ''));
            infoSection(info, 'AIモデル', element('p', 'section-body', models.join('、')));
        }
        if (app.promptUrl) {
            infoSection(info, 'プロンプト', metadataLink(app.promptUrl, '🔗 プロンプトと対話リンク'));
        }
        if (app.referencedOSS.length) {
            const list = renderReferences(app.referencedOSS, (item, oss) => {
                item.append(metadataLink(oss.url, oss.name), element('span', '', ' (' + oss.license + ')'));
            });
            infoSection(info, '参考OSS (ライセンス準拠)', list);
        }
        if (app.referenceArticles.length) {
            const list = renderReferences(app.referenceArticles, (item, article) => {
                item.append(metadataLink(article.url, article.title));
            });
            infoSection(info, '参考記事・ブログ', list);
        }
        infoSection(info, '権利・ライセンス表記', renderLicenses(app));
        return info;
    }

    function renderScreenshots(app) {
        const gallery = element('div', 'screenshots');
        for (const name of app.screenshots) {
            const path = appPath(app, name);
            const link = newTabLink(path);
            const image = element('img');
            image.src = path;
            image.alt = app.name + ' のスクリーンショット';
            image.loading = 'lazy';
            link.append(image);
            gallery.append(link);
        }
        return gallery;
    }

    async function copyShareUrl(app, control) {
        try {
            await navigator.clipboard.writeText(appUrl(app).href);
            control.textContent = '✅ コピーしました！';
            control.classList.add('copied');
            clearTimeout(control.copyResetTimer);
            control.copyResetTimer = setTimeout(() => {
                control.textContent = shareLabel;
                control.classList.remove('copied');
            }, 2000);
        } catch (error) {
            console.error('URLのコピーに失敗しました:', error);
            alert('URLのコピーに失敗しました。');
        }
    }

    async function downloadApp(app) {
        if (location.protocol === 'file:') {
            alert('【ブラウザの安全制限】\nPC上で直接HTMLを開いている状態（file:///）では、ダウンロードボタンは動作しません。\n' +
                'GitHub Pages（https://...）に公開されたWebサイト上では、何も設定をせずとも正常にダウンロードが可能です。');
            return;
        }

        try {
            const response = await fetch(appPath(app));
            if (!response.ok) throw new Error('ネットワーク応答が正常ではありません。');
            const htmlText = await response.text();
            const url = URL.createObjectURL(new Blob([htmlText], { type: 'text/html' }));
            const link = element('a');
            link.href = url;
            link.download = app.id + '.html';
            document.body.append(link);
            try {
                link.click();
            } finally {
                link.remove();
                URL.revokeObjectURL(url);
            }
        } catch (error) {
            console.error('ダウンロードに失敗しました:', error);
            alert('アプリケーションのダウンロードに失敗しました。');
        }
    }

    function renderDetail(app) {
        detail.replaceChildren();
        if (!app) {
            detail.append(element('p', 'empty-detail', '左の一覧からアプリを選んでください。'));
            return;
        }

        const notice = element('p', 'app-notice');
        const beforeUse = element('a', '', 'ご利用の前に');
        beforeUse.href = '#before-use';
        notice.append(
            element('span', '', '新しいタブで開きます。外部との通信は、ブラウザの機能でできる限り制限しています（詳しくは「'),
            beforeUse,
            element('span', '', '」）。'),
        );
        detail.append(
            element('h2', '', app.name),
            element('p', '', app.shortDescription),
            newTabLink(appPath(app), 'アプリを開く', 'open-app-btn'),
            notice,
        );
        if (app.screenshots.length) detail.append(renderScreenshots(app));
        detail.append(renderInformation(app));

        const actions = element('div', 'detail-actions');
        const share = button('share-url-btn', shareLabel);
        share.addEventListener('click', () => copyShareUrl(app, share));
        const download = button('download-btn', '📥 ダウンロード');
        download.addEventListener('click', () => downloadApp(app));
        actions.append(share, download);
        detail.append(actions);
    }

    let selectedApp;
    function selectApp(app) {
        selectedApp = app;
        renderDetail(app);
        if (location.protocol !== 'file:') {
            const url = appUrl(app);
            history.replaceState({ path: url.href }, '', url.href);
        }
    }

    if (!Array.isArray(window.globalAppsData)) {
        appList.append(element('p', 'list-message', 'アプリの一覧を読み込めませんでした。'));
        console.error('Error: apps/apps-index.js did not provide an app array.');
        return;
    }

    const apps = readApps(window.globalAppsData);
    const initialId = new URLSearchParams(location.search).get('app');
    const initialApp = apps.find(app => app.id === initialId);
    if (initialApp) selectApp(initialApp);
    else renderDetail();

    renderAppList(apps, selectedApp);
    searchInput.addEventListener('input', () => renderAppList(apps, selectedApp));
    themeBtn.addEventListener('click', () => {
        const root = document.documentElement;
        const dark = root.getAttribute('data-theme') === 'dark';
        if (dark) root.removeAttribute('data-theme');
        else root.setAttribute('data-theme', 'dark');
        themeBtn.textContent = dark ? '🌙 ダークテーマ' : '☀️ ライトテーマ';
    });
})();
