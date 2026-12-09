// 공용 헤더(/kr/ko/header.html)를 가져와 페이지의 헤더 자리에 넣는다. 메뉴를 바꿀 때는 header.html 만 고친다.
async function loadSiteHeader() {
	const target = document.querySelector("header.site-header");
	if (!target) return;
	const response = await fetch("/kr/ko/header.html");
	if (!response.ok) throw new Error("공용 헤더를 불러오지 못했습니다.");
	target.innerHTML = await response.text();
}

// 실패하면 페이지에 적힌 기본 헤더(홈 버튼)를 그대로 둔다.
loadSiteHeader().catch(error => console.warn(error.message));
