// 구글 태그 관리자 컨테이너 ID (예: GTM-XXXXXXX). 비어 있으면 불러오지 않는다
const googleTagManagerId = "";

if (googleTagManagerId) {
	window.dataLayer = window.dataLayer || [];
	window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
	const script = document.createElement("script");
	script.async = true;
	script.src = "https://www.googletagmanager.com/gtm.js?id=" + googleTagManagerId;
	document.head.append(script);
}

// 영상 미리보기를 누를 때만 YouTube 플레이어를 불러온다
const previewByPlayer = new Map();

function stopOtherVideos(currentPlayer) {
	previewByPlayer.forEach((preview, player) => {
		if (player === currentPlayer) return;
		player.replaceWith(preview);
		previewByPlayer.delete(player);
	});
}

function playVideo(preview) {
	const player = document.createElement("div");
	const iframe = document.createElement("iframe");
	player.className = "video__player";
	iframe.src = "https://www.youtube-nocookie.com/embed/" + preview.dataset.videoId + "?autoplay=1&rel=0";
	iframe.title = preview.dataset.videoTitle + " 영상";
	iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
	// 리퍼러가 없으면 YouTube 가 재생을 막으므로(오류 153) 출처를 보낸다
	iframe.referrerPolicy = "strict-origin-when-cross-origin";
	iframe.allowFullscreen = true;
	player.appendChild(iframe);
	preview.replaceWith(player);
	previewByPlayer.set(player, preview);
	stopOtherVideos(player);
	iframe.focus();
}

document.addEventListener("click", (event) => {
	const preview = event.target.closest("[data-video-id]");
	if (!preview) return;
	event.preventDefault();
	playVideo(preview);
});

// 창 바깥(뒤 배경)을 누르면 닫는다. 창 안에서 끌다가 바깥에서 뗀 것은 닫지 않는다
function closeOnBackdropClick(dialog) {
	let isPressedOutside = false;
	const isOutside = (event) => {
		const rect = dialog.getBoundingClientRect();
		return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom);
	};
	dialog.addEventListener("pointerdown", (event) => {
		isPressedOutside = isOutside(event);
	});
	dialog.addEventListener("click", (event) => {
		if (isPressedOutside && isOutside(event)) dialog.close();
	});
}

// 좁은 화면의 메뉴
const siteHeader = document.querySelector("[data-site-header]");
const menuButton = document.querySelector("[data-menu-button]");

function setMenuOpen(isOpen) {
	if (!siteHeader || !menuButton) return;
	siteHeader.classList.toggle("is-menu-open", isOpen);
	menuButton.setAttribute("aria-expanded", String(isOpen));
}

if (siteHeader && menuButton) {
	menuButton.addEventListener("click", () => setMenuOpen(!siteHeader.classList.contains("is-menu-open")));

	document.addEventListener("click", (event) => {
		if (!siteHeader.classList.contains("is-menu-open")) return;
		// 메뉴 안의 링크를 누르거나 메뉴 바깥을 누르면 닫는다
		if (event.target.closest(".site-navigation a") || !siteHeader.contains(event.target)) setMenuOpen(false);
	});

	document.addEventListener("keydown", (event) => {
		if (event.key !== "Escape" || !siteHeader.classList.contains("is-menu-open")) return;
		setMenuOpen(false);
		menuButton.focus();
	});

	// 넓은 화면으로 바뀌면 메뉴 버튼이 사라지므로 펼친 상태도 되돌린다
	matchMedia("(min-width: 721px)").addEventListener("change", (event) => {
		if (event.matches) setMenuOpen(false);
	});
}

// 검색어 비교
// 영어는 낱말 첫머리부터 맞아야 찾고(AR 로 Library 가 찾아지지 않도록), 한국어는 띄어쓰기가 달라도 찾는다(스마트구몬 → 스마트 구몬)
const hangul = /[ㄱ-ㆎ가-힣]/;
const initials = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const finals = " ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";
const splitFinals = { "ㄳ": "ㄱㅅ", "ㄵ": "ㄴㅈ", "ㄶ": "ㄴㅎ", "ㄺ": "ㄹㄱ", "ㄻ": "ㄹㅁ", "ㄼ": "ㄹㅂ", "ㄽ": "ㄹㅅ", "ㄾ": "ㄹㅌ", "ㄿ": "ㄹㅍ", "ㅀ": "ㄹㅎ", "ㅄ": "ㅂㅅ" };

function normalize(value) {
	return value.normalize("NFC").toLowerCase();
}

function escapeRegExp(value) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function syllablesStartingWith(initial) {
	const first = 0xac00 + initials.indexOf(initial) * 588;
	return "[" + String.fromCharCode(first) + "-" + String.fromCharCode(first + 587) + "]";
}

// 한글을 입력하는 도중에는 마지막 글자의 받침이 다음 글자의 첫소리가 될 수 있으므로(스맡 → 스마트) 그 경우도 찾는다
function hangulPattern(term) {
	const head = escapeRegExp(term.slice(0, -1));
	const last = term.slice(-1);
	if (initials.includes(last)) return head + syllablesStartingWith(last);
	const code = last.charCodeAt(0) - 0xac00;
	const final = finals[code % 28];
	if (code < 0 || code > 11171 || final === " ") return escapeRegExp(term);
	const [rest, next] = splitFinals[final] || " " + final;
	const withoutFinal = String.fromCharCode(last.charCodeAt(0) - (code % 28) + finals.indexOf(rest));
	return head + "(?:" + last + "|" + withoutFinal + syllablesStartingWith(next) + ")";
}

function createTerms(query) {
	return normalize(query).split(/\s+/).filter(Boolean).map((term) => hangul.test(term)
		? { pattern: new RegExp(hangulPattern(term)), isHangul: true }
		: { pattern: new RegExp("(^|[^a-z0-9])" + escapeRegExp(term)), isHangul: false });
}

// 한국어는 띄어쓰기를 뺀 글(compactKey)에서 찾는다
function matchesTerms(terms, key, compactKey) {
	return terms.every((term) => term.pattern.test(term.isHangul ? compactKey : key));
}

// 카카오톡으로 연락하기
// 안드로이드에서는 QR 주소가 카카오톡을 바로 열어 주지만 아이폰에서는 카카오톡 소개 페이지로 넘어가므로,
// 카카오톡이 QR 주소를 받았을 때 여는 주소(kakaotalkqrcode://)로 바로 연다. 컴퓨터에서는 휴대폰으로 찍을 QR 코드를 보여 준다
const kakaoTalkDialog = document.querySelector("[data-kakao-talk-dialog]");
const isAndroid = /Android/i.test(navigator.userAgent);
// 아이패드는 컴퓨터용 Safari 와 같은 이름을 쓰므로 터치 지원 여부로 가린다
const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

document.addEventListener("click", (event) => {
	const link = event.target.closest("[data-kakao-talk]");
	if (!link || isAndroid || (!isAppleMobile && !kakaoTalkDialog)) return;
	event.preventDefault();
	if (isAppleMobile) location.href = "kakaotalkqrcode://" + new URL(link.href).pathname.split("/").pop();
	else kakaoTalkDialog.showModal();
});

if (kakaoTalkDialog) {
	kakaoTalkDialog.querySelector("[data-kakao-talk-close]")?.addEventListener("click", () => kakaoTalkDialog.close());
	closeOnBackdropClick(kakaoTalkDialog);
}

// 기술 검색과 분류
const skillToolbar = document.querySelector("[data-skill-toolbar]");
const skillSearch = document.querySelector("[data-skill-search]");
const skillSummary = document.querySelector("[data-skill-summary]");
const skillReset = document.querySelector("[data-skill-reset]");
const skillTable = document.querySelector("[data-skill-table]");
const skillEmpty = document.querySelector("[data-skill-empty]");
const skillRows = [...document.querySelectorAll("[data-skill-group]")];
const skillFilterButtons = [...document.querySelectorAll("[data-skill-filter]")];
let selectedSkillGroup = "all";

function filterSkills() {
	const terms = createTerms(skillSearch.value);
	let total = 0;
	let shown = 0;
	skillRows.forEach((row) => {
		const group = row.dataset.skillGroup;
		const isGroupSelected = selectedSkillGroup === "all" || group === selectedSkillGroup;
		let rowShown = 0;
		row.querySelectorAll("[data-skill]").forEach((item) => {
			// 분류 이름으로도 찾을 수 있게 한다 (예: AI)
			const key = normalize(item.textContent + " " + group);
			const isShown = isGroupSelected && matchesTerms(terms, key, key.replace(/\s+/g, ""));
			item.hidden = !isShown;
			total += 1;
			if (isShown) rowShown += 1;
		});
		row.hidden = rowShown === 0;
		shown += rowShown;
	});
	skillTable.hidden = shown === 0;
	skillEmpty.hidden = shown > 0;
	skillSummary.textContent = shown === total ? "기술 " + total + "개" : "기술 " + total + "개 중 " + shown + "개";
	if (skillReset) skillReset.disabled = !skillSearch.value && selectedSkillGroup === "all";
}

function selectSkillGroup(group) {
	selectedSkillGroup = group;
	skillFilterButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.skillFilter === group)));
	filterSkills();
}

if (skillToolbar && skillSearch && skillSummary && skillTable && skillEmpty) {
	// 기존에 공유한 기술 링크의 ?skill= 값도 계속 지원한다
	skillSearch.value = new URLSearchParams(location.search).get("skill") || "";
	skillSearch.addEventListener("input", filterSkills);
	skillFilterButtons.forEach((button) => button.addEventListener("click", () => selectSkillGroup(button.dataset.skillFilter)));
	skillReset?.addEventListener("click", () => {
		skillSearch.value = "";
		selectSkillGroup("all");
		skillSearch.focus();
	});
	filterSkills();
	skillToolbar.hidden = false;
}

// 포트폴리오 안에서만 검색하고, 프로젝트와 오픈소스를 탭으로 나눈다
const portfolioToolbar = document.querySelector("[data-portfolio-toolbar]");

if (portfolioToolbar) {
	const search = portfolioToolbar.querySelector("[data-portfolio-search]");
	const filter = portfolioToolbar.querySelector("[data-portfolio-filter]");
	const reset = portfolioToolbar.querySelector("[data-portfolio-reset]");
	const summary = portfolioToolbar.querySelector("[data-portfolio-summary]");
	const empty = document.querySelector("[data-portfolio-empty]");
	const tabs = [...portfolioToolbar.querySelectorAll("[data-portfolio-tab]")];
	const groups = [...document.querySelectorAll("[data-portfolio-panel]")].map((panel) => {
		const items = [...panel.querySelectorAll(".project-grid > li")].map((element) => {
			const card = element.querySelector(".project-card");
			const key = normalize(card.textContent);
			const tags = [...card.querySelectorAll(".tag-list li")].map((tag) => tag.textContent.trim());
			return { element, key, compactKey: key.replace(/\s+/g, ""), tags };
		});
		return { panel, items, id: panel.id, count: panel.querySelector(".portfolio-group__count") };
	});
	const allTags = [...new Set(groups.flatMap((group) => group.items.flatMap((item) => item.tags)))];
	let selectedTab = location.hash === "#open-source" ? "open-source" : "projects";

	allTags.sort((a, b) => a.localeCompare(b, "ko")).forEach((tag) => {
		const option = document.createElement("option");
		option.value = tag;
		option.textContent = tag;
		filter.append(option);
	});

	groups.forEach(({ panel, id }) => {
		panel.setAttribute("role", "tabpanel");
		panel.setAttribute("aria-labelledby", id + "-tab");
		panel.tabIndex = 0;
	});

	function renderPortfolio() {
		const terms = createTerms(search.value);
		groups.forEach((group) => {
			let shown = 0;
			group.items.forEach((item) => {
				const isShown = (filter.value === "all" || item.tags.includes(filter.value))
					&& matchesTerms(terms, item.key, item.compactKey);
				item.element.hidden = !isShown;
				if (isShown) shown += 1;
			});
			const tab = tabs.find((button) => button.dataset.portfolioTab === group.id);
			const isActive = group.id === selectedTab;
			tab.setAttribute("aria-selected", String(isActive));
			tab.tabIndex = isActive ? 0 : -1;
			tab.querySelector("[data-portfolio-tab-count]").textContent = shown;
			group.panel.hidden = !isActive;
			if (group.count) {
				const unit = document.createElement("span");
				unit.className = "visually-hidden";
				unit.textContent = "개";
				group.count.replaceChildren(String(shown), unit);
			}
			if (isActive) {
				const label = group.id === "projects" ? "프로젝트" : "오픈소스";
				summary.textContent = shown === group.items.length
					? label + " " + shown + "개"
					: label + " " + group.items.length + "개 중 " + shown + "개";
				empty.hidden = shown > 0;
				empty.textContent = "조건에 맞는 " + label + "가 없습니다. 검색어나 기술 필터를 바꾸거나 초기화해 보세요.";
			}
		});
		reset.disabled = !search.value && filter.value === "all";
	}

	function selectPortfolioTab(id, updateAddress = false) {
		if (!groups.some((group) => group.id === id)) return;
		selectedTab = id;
		renderPortfolio();
		if (updateAddress) {
			const url = new URL(location.href);
			url.hash = id;
			history.replaceState(history.state, "", url);
		}
	}

	tabs.forEach((tab, index) => {
		tab.addEventListener("click", () => selectPortfolioTab(tab.dataset.portfolioTab, true));
		tab.addEventListener("keydown", (event) => {
			if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
			let nextIndex;
			if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
			else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
			else if (event.key === "Home") nextIndex = 0;
			else if (event.key === "End") nextIndex = tabs.length - 1;
			else return;
			event.preventDefault();
			selectPortfolioTab(tabs[nextIndex].dataset.portfolioTab, true);
			tabs[nextIndex].focus();
		});
	});
	search.addEventListener("input", renderPortfolio);
	filter.addEventListener("change", renderPortfolio);
	reset.addEventListener("click", () => {
		search.value = "";
		filter.value = "all";
		renderPortfolio();
		search.focus();
	});

	// 같은 해시를 다시 눌러도, 숨겨진 탭을 먼저 펼친 뒤 브라우저가 해당 구역으로 이동하게 한다
	document.addEventListener("click", (event) => {
		if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		const link = event.target.closest("a[href]");
		if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
		const url = new URL(link.href);
		if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search) return;
		selectPortfolioTab(url.hash.slice(1));
	});
	window.addEventListener("hashchange", () => {
		const group = groups.find((item) => "#" + item.id === location.hash);
		if (!group) return;
		const wasHidden = group.panel.hidden;
		selectPortfolioTab(group.id);
		if (wasHidden) group.panel.scrollIntoView({ block: "start" });
	});

	renderPortfolio();
	portfolioToolbar.hidden = false;
}
