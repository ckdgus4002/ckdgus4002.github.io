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
	siteHeader.classList.toggle("is-menu-open", isOpen);
	menuButton.setAttribute("aria-expanded", String(isOpen));
}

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

function appendHighlighted(element, text, terms) {
	const key = normalize(text);
	const ranges = terms
		.map((term) => term.pattern.exec(key))
		.filter(Boolean)
		.map((match) => [match.index + (match[1] || "").length, match.index + match[0].length])
		.sort((a, b) => a[0] - b[0]);
	let position = 0;
	ranges.forEach(([start, end]) => {
		if (end <= position) return;
		const from = Math.max(start, position);
		const mark = document.createElement("mark");
		mark.textContent = text.slice(from, end);
		element.append(text.slice(position, from), mark);
		position = end;
	});
	element.append(text.slice(position));
}

// 사이트 검색
const searchDialog = document.querySelector("[data-search-dialog]");
const searchInput = document.querySelector("[data-search-input]");
const searchResults = document.querySelector("[data-search-results]");
const searchStatus = document.querySelector("[data-search-status]");
const searchSuggestions = document.querySelector("[data-search-suggestions]");
const searchTypes = ["프로젝트", "오픈소스", "기술"];
// 기술은 가짓수가 많아서 다른 결과가 밀려나지 않도록 몇 개만 보여 준다
const searchLimitByType = { "기술": 8 };
let searchEntries = null;
let searchOptions = [];
let activeOptionIndex = -1;

async function loadSearchEntries() {
	if (!searchEntries) {
		const response = await fetch("/assets/search-index.json");
		if (!response.ok) throw new Error(response.status);
		searchEntries = (await response.json()).map((entry) => {
			const key = normalize([entry.title, ...entry.meta, ...entry.tags, entry.description, entry.text].join(" "));
			const titleKey = normalize(entry.title);
			return { ...entry, key, compactKey: key.replace(/\s+/g, ""), titleKey, compactTitleKey: titleKey.replace(/\s+/g, "") };
		});
	}
	return searchEntries;
}

function setActiveOption(index, shouldScroll = true) {
	searchOptions[activeOptionIndex]?.setAttribute("aria-selected", "false");
	activeOptionIndex = index;
	const option = searchOptions[index];
	if (!option) {
		searchInput.removeAttribute("aria-activedescendant");
		return;
	}
	option.setAttribute("aria-selected", "true");
	searchInput.setAttribute("aria-activedescendant", option.id);
	if (shouldScroll) option.scrollIntoView({ block: "nearest" });
}

function createSearchOption(entry, terms) {
	const option = document.createElement("a");
	const title = document.createElement("span");
	option.className = "search-result";
	option.id = "search-option-" + searchOptions.length;
	option.href = entry.url;
	option.tabIndex = -1;
	option.setAttribute("role", "option");
	option.setAttribute("aria-selected", "false");
	title.className = "search-result__title";
	appendHighlighted(title, entry.title, terms);
	option.append(title);
	if (entry.meta.length) {
		const meta = document.createElement("span");
		meta.className = "search-result__meta";
		entry.meta.forEach((value) => {
			const item = document.createElement("span");
			item.textContent = value;
			meta.append(item);
		});
		option.append(meta);
	}
	if (entry.description) {
		const description = document.createElement("span");
		description.className = "search-result__description";
		description.textContent = entry.description;
		option.append(description);
	}
	searchOptions.push(option);
	return option;
}

async function renderSearch() {
	const query = searchInput.value;
	const terms = createTerms(query);
	setActiveOption(-1);
	searchOptions = [];
	searchResults.replaceChildren();
	searchInput.setAttribute("aria-expanded", "false");
	searchStatus.classList.remove("visually-hidden");
	searchSuggestions.hidden = terms.length > 0;
	if (!terms.length) {
		searchStatus.textContent = "프로젝트 이름, 회사, 기술로 찾을 수 있습니다.";
		return;
	}

	let entries;
	try {
		entries = await loadSearchEntries();
	} catch {
		searchStatus.textContent = "검색 목록을 불러오지 못했습니다. 잠시 뒤 다시 찾아 주세요.";
		return;
	}
	// 목록을 불러오는 사이에 검색어가 바뀌었으면 새 검색어 쪽이 그린다
	if (query !== searchInput.value) return;

	const matches = entries.filter((entry) => matchesTerms(terms, entry.key, entry.compactKey));
	const isTitleMatch = (entry) => matchesTerms(terms, entry.titleKey, entry.compactTitleKey);
	searchTypes.forEach((type, typeIndex) => {
		// 이름에서 찾은 결과를 앞에 둔다
		const typeMatches = matches.filter((entry) => entry.type === type).sort((a, b) => isTitleMatch(b) - isTitleMatch(a));
		if (!typeMatches.length) return;
		const group = document.createElement("div");
		const title = document.createElement("p");
		group.className = "search-group";
		group.setAttribute("role", "group");
		group.setAttribute("aria-labelledby", "search-group-" + typeIndex);
		title.className = "search-group__title";
		title.id = "search-group-" + typeIndex;
		title.setAttribute("role", "presentation");
		title.textContent = type;
		group.append(title, ...typeMatches.slice(0, searchLimitByType[type] || typeMatches.length).map((entry) => createSearchOption(entry, terms)));
		searchResults.append(group);
	});

	const count = searchOptions.length;
	searchInput.setAttribute("aria-expanded", String(count > 0));
	searchStatus.classList.toggle("visually-hidden", count > 0);
	searchStatus.textContent = count ? "결과 " + count + "개" : "‘" + query.trim() + "’에 맞는 결과가 없습니다. 다른 낱말로 찾아 보세요.";
}

function openSearch() {
	if (searchDialog.open) return;
	setMenuOpen(false);
	searchDialog.showModal();
	searchInput.select();
	renderSearch();
}

document.querySelectorAll("[data-search-open]").forEach((button) => button.addEventListener("click", openSearch));
searchDialog.querySelector("[data-search-close]").addEventListener("click", () => searchDialog.close());
closeOnBackdropClick(searchDialog);
searchInput.addEventListener("input", renderSearch);

searchInput.addEventListener("keydown", (event) => {
	// 한글을 조합하는 중에 누른 Enter·방향키는 글자를 마무리하는 키이므로 넘긴다
	if (event.isComposing || event.keyCode === 229) return;
	if (event.key === "Escape") {
		// 검색 칸은 Esc 를 누르면 글자만 지우고 창은 닫지 않으므로 바로 닫는다
		event.preventDefault();
		searchDialog.close();
	} else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
		if (!searchOptions.length) return;
		event.preventDefault();
		const step = event.key === "ArrowDown" ? 1 : -1;
		const start = activeOptionIndex === -1 ? (step === 1 ? -1 : 0) : activeOptionIndex;
		setActiveOption((start + step + searchOptions.length) % searchOptions.length);
	} else if (event.key === "Enter") {
		const option = searchOptions[activeOptionIndex] || searchOptions[0];
		if (!option) return;
		event.preventDefault();
		option.click();
	}
});

searchResults.addEventListener("pointermove", (event) => {
	const option = event.target.closest("[role=option]");
	if (option) setActiveOption(searchOptions.indexOf(option), false);
});

searchResults.addEventListener("click", (event) => {
	const option = event.target.closest("[role=option]");
	if (!option) return;
	const url = new URL(option.href);
	// 기술 목록이 있는 페이지에서 기술을 고르면 새로 불러오지 않고 바로 거른다
	if (!skillToolbar || url.pathname !== location.pathname || !url.searchParams.has("skill")) return;
	event.preventDefault();
	searchDialog.close();
	showSkill(url.searchParams.get("skill"));
});

searchSuggestions.addEventListener("click", (event) => {
	const button = event.target.closest("[data-search-suggestion]");
	if (!button) return;
	searchInput.value = button.textContent;
	searchInput.focus();
	renderSearch();
});

// 뒤로 가기로 돌아왔을 때 검색 창이 열린 채로 남지 않게 한다
window.addEventListener("pagehide", () => searchDialog.close());

document.addEventListener("keydown", (event) => {
	if (event.defaultPrevented || event.isComposing || document.querySelector("dialog[open]")) return;
	const isTyping = event.target.closest("input, textarea, select, [contenteditable]");
	const isShortcut = event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey);
	const isSlash = event.key === "/" && !isTyping && !event.metaKey && !event.ctrlKey && !event.altKey;
	if (!isShortcut && !isSlash) return;
	event.preventDefault();
	openSearch();
});

// 카카오톡으로 연락하기
// 안드로이드에서는 QR 주소가 카카오톡을 바로 열어 주지만 아이폰에서는 카카오톡 소개 페이지로 넘어가므로,
// 카카오톡이 QR 주소를 받았을 때 여는 주소(kakaotalkqrcode://)로 바로 연다. 컴퓨터에서는 휴대폰으로 찍을 QR 코드를 보여 준다
const kakaoTalkDialog = document.querySelector("[data-kakao-talk-dialog]");
const isAndroid = /Android/i.test(navigator.userAgent);
// 아이패드는 컴퓨터용 Safari 와 같은 이름을 쓰므로 터치 지원 여부로 가린다
const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

document.addEventListener("click", (event) => {
	const link = event.target.closest("[data-kakao-talk]");
	if (!link || isAndroid) return;
	event.preventDefault();
	if (isAppleMobile) location.href = "kakaotalkqrcode://" + new URL(link.href).pathname.split("/").pop();
	else kakaoTalkDialog.showModal();
});

kakaoTalkDialog.querySelector("[data-kakao-talk-close]").addEventListener("click", () => kakaoTalkDialog.close());
closeOnBackdropClick(kakaoTalkDialog);

// 기술 검색과 분류
const skillToolbar = document.querySelector("[data-skill-toolbar]");
const skillSearch = document.querySelector("[data-skill-search]");
const skillSummary = document.querySelector("[data-skill-summary]");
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
}

function selectSkillGroup(group) {
	selectedSkillGroup = group;
	skillFilterButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.skillFilter === group)));
	filterSkills();
}

function showSkill(name) {
	skillSearch.value = name;
	selectSkillGroup("all");
	document.getElementById("skills").scrollIntoView();
}

if (skillToolbar) {
	skillToolbar.hidden = false;
	// 사이트 검색에서 기술을 골라 들어오면 주소의 ?skill= 값으로 거른다
	skillSearch.value = new URLSearchParams(location.search).get("skill") || "";
	skillSearch.addEventListener("input", filterSkills);
	skillFilterButtons.forEach((button) => button.addEventListener("click", () => selectSkillGroup(button.dataset.skillFilter)));
	filterSkills();
}
