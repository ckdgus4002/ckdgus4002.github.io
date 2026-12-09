// 공용 바닥글(/kr/ko/footer.html: 저작권, 맨 위로)을 가져와 페이지의 바닥글 자리에 넣는다. 문구를 바꿀 때는 footer.html 만 고친다.
// 색은 바닥글 자리를 감싼 요소가 정한다: .site-footer 는 검정, .site-footer--light 는 흰색.
async function loadSiteFooter() {
	const target = document.querySelector("[data-site-footer]");
	if (!target) return;
	const response = await fetch("/kr/ko/footer.html");
	if (!response.ok) throw new Error("공용 바닥글을 불러오지 못했습니다.");
	target.innerHTML = await response.text();
}

// 실패하면 바닥글 줄 없이 둔다.
loadSiteFooter().catch(error => console.warn(error.message));
