window.portfolioData = (() => {
  function parseCSV(text) {
    const rows = []; let row = [], cell = '', quoted = false;
    text = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '"') {
        if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = !quoted;
      } else if (c === ',' && !quoted) { row.push(cell); cell = ''; }
      else if ((c === '\n' || c === '\r') && !quoted) {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); if (row.some(v => v.trim())) rows.push(row);
        row = []; cell = '';
      } else cell += c;
    }
    if (quoted) throw new Error('CSV 따옴표가 닫히지 않았습니다.');
    row.push(cell); if (row.some(v => v.trim())) rows.push(row);
    return rows;
  }
  const schemas = { skills: ['분류', '기술'], career: ['기간', '회사', '직책', '프로젝트', '프로젝트 URL'], certificates: ['취득일', '자격증', '발급기관'], projectSkills: ['기술'] };
  // 프로젝트 상세 페이지의 기술은 그 페이지 폴더의 skills.csv 에 있다
  const csvUrls = { projectSkills: 'skills.csv' };
  async function read(name) {
    const response = await fetch(csvUrls[name] || `/kr/ko/portpolios/${name}/${name}.csv`, {cache: 'no-store'});
    if (!response.ok) throw new Error(name + ' CSV를 읽지 못했습니다.');
    const [headers, ...rows] = parseCSV(await response.text());
    if (!headers || schemas[name].some(h => !headers.includes(h))) throw new Error(name + ' CSV 열 이름을 확인해 주세요.');
    return rows.map(row => {
      if (row.length !== headers.length) throw new Error(name + ' CSV 열 개수를 확인해 주세요.');
      return Object.fromEntries(headers.map((h, i) => [h, row[i].trim()]));
    });
  }
  function element(doc, tag, cls, text) {
    const el = doc.createElement(tag); if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function render(doc, name, rows) {
    const target = doc.querySelector('[data-csv="' + name + '"]');
    if (!target) return;
    const fragment = doc.createDocumentFragment();
    if (name === 'skills') {
      const groups = new Map();
      rows.forEach(row => {
        if (!row['분류'] || !row['기술']) throw new Error('기술 CSV의 분류와 기술은 필수입니다.');
        if (!groups.has(row['분류'])) groups.set(row['분류'], []);
        groups.get(row['분류']).push(row['기술']);
      });
      for (const [group, skills] of groups) {
        const wrapper = element(doc, 'div', 'skill-row'); wrapper.dataset.skillGroup = group;
        const dd = element(doc, 'dd'), list = element(doc, 'ul', 'tag-list');
        for (const skill of skills) {
          const li = element(doc, 'li'), button = element(doc, 'button', 'skill-button', skill);
          button.type = 'button'; button.setAttribute('aria-pressed', 'false');
          li.dataset.skill = ''; li.append(button); list.append(li);
        }
        dd.append(list); wrapper.append(element(doc, 'dt', '', group), dd); fragment.append(wrapper);
      }
      const filters = doc.querySelector('.filter-list[aria-label="기술 분류"]');
      if (filters) {
        filters.replaceChildren();
        for (const group of ['all', ...groups.keys()]) {
          const button = element(doc, 'button', 'filter-button', group === 'all' ? '전체' : group);
          button.type = 'button'; button.dataset.skillFilter = group; button.setAttribute('aria-pressed', String(group === 'all')); filters.append(button);
        }
      }
    } else if (name === 'projectSkills') {
      rows.forEach(row => { if (row['기술']) fragment.append(element(doc, 'li', '', row['기술'])); });
    } else if (name === 'career') {
      rows.forEach(row => {
        const li = element(doc, 'li', 'career'), info = element(doc, 'div'), projects = element(doc, 'ul', 'pill-list career__projects');
        info.append(element(doc, 'h3', 'career__name', row['회사']), element(doc, 'p', 'career__role', row['직책']));
        const urls = row['프로젝트 URL'].split('|');
        row['프로젝트'].split('|').filter(Boolean).forEach((name, i) => {
          const item = element(doc, 'li'), url = urls[i]?.trim();
          const safe = url && (/^\/(?!\/)/.test(url) || /^https?:\/\//i.test(url));
          const label = element(doc, safe ? 'a' : 'span', 'project-pill', name.trim()); if (safe) label.setAttribute('href', url);
          item.append(label); projects.append(item);
        });
        li.append(element(doc, 'p', 'career__period', row['기간']), info, projects); fragment.append(li);
      });
    } else {
      rows.forEach(row => {
        const li = element(doc, 'li', 'credential');
        li.append(element(doc, 'span', 'credential__date', row['취득일']), element(doc, 'span', 'credential__name', row['자격증']), element(doc, 'span', 'credential__issuer', row['발급기관'])); fragment.append(li);
      });
    }
    target.replaceChildren(fragment);
  }
  async function load(doc = document) {
    await Promise.all(Object.keys(schemas).filter(name => doc.querySelector('[data-csv="' + name + '"]')).map(async name => {
      render(doc, name, await read(name));
    }));
  }
  return {parseCSV, read, render, load};
})();
window.contentReady = window.portfolioData.load().catch(error => {
  const message = document.createElement('p'); message.className = 'container'; message.setAttribute('role', 'alert');
  message.textContent = '목록을 불러오지 못했습니다. 새로고침해 주세요. ' + error.message;
  document.querySelector('main')?.prepend(message);
});
