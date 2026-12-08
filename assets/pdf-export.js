// 다운로드할 때 원본 HTML과 CSV를 읽어 검색/분류와 무관한 전체 문서를 만든다.
(() => {
  let library;
  function loadLibrary() {
    if (!library) library = new Promise((resolve, reject) => {
      const script = document.createElement('script'); script.src = '/assets/vendor/jspdf.umd.min.js';
      script.onload = resolve; script.onerror = () => { library = null; script.remove(); reject(new Error('PDF 도구를 불러오지 못했습니다.')); }; document.head.append(script);
    });
    return library;
  }
  async function createPDF() {
    const [source, font] = await Promise.all([
      fetch('/kr/ko/portpolios/', {cache: 'no-store'}), fetch('/assets/fonts/Pretendard-Regular.ttf')
    ]);
    if (!source.ok || !font.ok) throw new Error('PDF 자료를 불러오지 못했습니다.');
    const doc = new DOMParser().parseFromString(await source.text(), 'text/html');
    await window.portfolioData.load(doc);
    await loadLibrary();
    const bytes = new Uint8Array(await font.arrayBuffer()); let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    const pdf = new window.jspdf.jsPDF({unit: 'mm', format: 'a4', putOnlyUsedFonts: true});
    pdf.addFileToVFS('Pretendard-Regular.ttf', btoa(binary));
    pdf.addFont('Pretendard-Regular.ttf', 'Pretendard', 'normal');
    pdf.setFont('Pretendard', 'normal');
    pdf.setProperties({title: '이창현 포트폴리오', author: '이창현'});
    let y = 23;
    function write(text, size = 10, gap = 3) {
      if (!text) return;
      pdf.setFontSize(size); const lines = pdf.splitTextToSize(text.replace(/\s+/g, ' ').trim(), 170);
      const height = size * 0.52;
      if (y + Math.min(lines.length, 3) * height > 275) { pdf.addPage(); y = 23; }
      for (const line of lines) {
        if (y + height > 278) { pdf.addPage(); y = 23; }
        pdf.text(line, 20, y); y += height;
      }
      y += gap;
    }
    const text = (el, selector) => el.querySelector(selector)?.textContent.trim() || '';
    write('이창현 포트폴리오', 25, 7);
    for (const el of doc.querySelectorAll('#profile .hero__role, #profile .hero__lead')) write(el.textContent, 11, 5);
    write('lch.kr  |  lch@lch.kr  |  +82-10-2857-5208', 10, 9);
    const intro = doc.querySelector('#introduction');
    if (intro) { write('자기소개', 17, 6); for (const el of intro.querySelectorAll('p, li')) { if (el.tagName === 'P' && el.closest('li')) continue; write(el.textContent); } }
    for (const [selector, heading] of [['#projects','프로젝트'], ['#openSource','오픈소스'], ['#career','경력'], ['#skills','기술'], ['#certificates','자격증']]) {
      pdf.addPage(); y = 23; write(heading, 20, 8);
      const section = doc.querySelector(selector); if (!section) continue;
      if (selector === '#projects' || selector === '#openSource') {
        for (const card of section.querySelectorAll('.project-card')) {
          if (y > 230) {pdf.addPage(); y = 23;}
          write(text(card,'.project-card__name'),14,3);
          write(text(card,'.project-card__meta'),9,2); write(text(card,'.project-card__summary'),10,3);
          write([...card.querySelectorAll('.tag-list li')].map(e=>e.textContent.trim()).join(', '),9,2);
          const href = new URL(card.getAttribute('href'), 'https://lch.kr').href;
          pdf.setTextColor(50,85,130); write(href,8,7); pdf.setTextColor(0);
        }
      } else if (selector === '#career') {
        for (const item of section.querySelectorAll('.career')) {
          write(text(item,'.career__name')+' / '+text(item,'.career__role'),14,3);
          write(text(item,'.career__period'),10,2);
          write([...item.querySelectorAll('.career__projects li')].map(e=>e.textContent.trim()).join(', '),10,8);
        }
      } else if (selector === '#skills') {
        for (const item of section.querySelectorAll('[data-skill-group]')) {
          write(item.dataset.skillGroup,13,3);
          write([...item.querySelectorAll('[data-skill]')].map(e=>e.textContent.trim()).join(', '),10,6);
        }
      } else {
        for (const item of section.querySelectorAll('.credential')) {
          write(text(item,'.credential__name'),14,3);
          write(text(item,'.credential__date')+' / '+text(item,'.credential__issuer'),10,8);
        }
      }
    }
    const pages = pdf.getNumberOfPages();
    for(let i=1;i<=pages;i++){ pdf.setPage(i); pdf.setFontSize(8); pdf.setTextColor(110); pdf.text('LCH  /  '+i+' / '+pages,20,288); }
    return pdf;
  }
  window.createPortfolioPDF = createPDF;
  document.querySelectorAll('[data-download-pdf]').forEach(button => button.addEventListener('click', async () => {
    const status = document.querySelector('[data-pdf-status]');
    button.disabled = true; if(status) status.textContent = 'PDF를 준비하고 있습니다.';
    try { const pdf = await createPDF(); pdf.save('이창현-포트폴리오.pdf'); if(status) status.textContent = 'PDF 다운로드를 시작했습니다.'; }
    catch(error){ if(status) status.textContent = '다운로드하지 못했습니다. 다시 시도해 주세요. '+error.message; }
    finally{ button.disabled = false; }
  }));
})();
