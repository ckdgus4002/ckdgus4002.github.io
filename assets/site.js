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
	// 완성된 기술명은 같은 표식으로 바꾼다. AR이 Artificial Intelligence 같은 별칭에 잘못 걸리지 않는다.
	let normalized = normalize(query);
	technologyQueryAliases.forEach(({ pattern, token }) => {
		normalized = normalized.replace(pattern, (_, boundary) => boundary + token);
	});
	return normalized.split(/\s+/).filter(Boolean).map((term) => hangul.test(term)
		? { pattern: new RegExp(hangulPattern(term)), isHangul: true }
		: { pattern: new RegExp("(^|[^a-z0-9])" + escapeRegExp(term)), isHangul: false });
}

// 한국어는 띄어쓰기를 뺀 글(compactKey)에서 찾는다
function matchesTerms(terms, key, compactKey) {
	return terms.every((term) => term.pattern.test(term.isHangul ? compactKey : key));
}

// 같은 기술의 한글 표기와 영문 이름을 함께 색인한다. 별칭을 추가할 때는 같은 줄에 적는다.
const technologyAliases = [
	["Unity", "유니티"],
	["C#", "CSharp", "C Sharp", "씨샵", "씨샤프", "시샵", "시샤프"],
	["Python", "파이썬"],
	["Java", "자바"],
	["Objective-C", "Objective C", "오브젝티브씨", "오브젝티브C"],
	["JavaScript", "Java Script", "자바스크립트"],
	["UGUI", "유지유아이", "유니티 UI"],
	["Addressables", "어드레서블", "어드레서블스", "어드레셔블", "어드레서블즈"],
	["Asset Bundle", "AssetBundle", "에셋 번들", "애셋 번들"],
	["Localization", "로컬라이제이션", "현지화", "다국어"],
	["Spine", "스파인"],
	["DOTween", "두트윈", "닷트윈", "도트윈"],
	["UniRx", "유니알엑스", "유니Rx"],
	["UniTask", "유니태스크", "유니테스크"],
	["AVPro", "에이브이프로"],
	["Mobile Notifications", "모바일 알림", "모바일 노티피케이션"],
	["Unity IAP", "유니티 인앱결제", "인앱 결제"],
	["Unity Ads", "유니티 애즈", "유니티 광고"],
	["Custom Editor", "커스텀 에디터", "에디터 확장"],
	["Universal Render Pipeline", "URP", "유니버설 렌더 파이프라인", "유알피"],
	["Shader Graph", "셰이더 그래프", "쉐이더 그래프"],
	["VFX Graph", "비주얼 이펙트 그래프", "브이에프엑스 그래프"],
	["XR", "엑스알", "확장현실"],
	["VR", "브이알", "가상현실"],
	["AR", "에이알", "증강현실"],
	["XR Interaction Toolkit", "XRI", "엑스알 인터랙션 툴킷", "XR 인터랙션 툴킷"],
	["Meta Quest", "메타 퀘스트", "메타퀘스트"],
	["Meta OVR", "메타 OVR", "메타 오브이알"],
	["Hand Tracking", "핸드 트래킹", "핸드트래킹", "손 추적"],
	["Mixed Reality", "MR", "혼합현실", "혼합 현실"],
	["Vuforia", "뷰포리아", "부포리아"],
	["Maxst", "맥스트"],
	["ARCore", "AR Core", "에이알코어", "AR 코어"],
	["Google VR", "구글 VR", "구글 브이알"],
	["Unity as a Library", "UaaL", "유니티 애즈 어 라이브러리", "유니티 라이브러리"],
	["Android", "안드로이드"],
	["iOS", "아이오에스"],
	["Native Plugin", "네이티브 플러그인"],
	["Gyro Sensor", "Gyroscope", "자이로 센서", "자이로스코프"],
	["Speech Recognition", "음성 인식", "스피치 레코그니션"],
	["PostProcessBuild", "포스트프로세스빌드", "빌드 후처리"],
	["Firebase", "파이어베이스"],
	["Firebase Authentication", "파이어베이스 인증", "파이어베이스 어센티케이션"],
	["Firestore", "파이어스토어"],
	["Firebase Realtime Database", "파이어베이스 실시간 데이터베이스", "파이어베이스 리얼타임 데이터베이스"],
	["Firebase Storage", "파이어베이스 스토리지"],
	["Firebase Hosting", "파이어베이스 호스팅"],
	["Firebase Functions", "파이어베이스 펑션", "파이어베이스 펑션스", "파이어베이스 함수"],
	["Firebase Admin SDK", "파이어베이스 어드민 SDK", "파이어베이스 어드민 에스디케이"],
	["Firebase Cloud Messaging", "FCM", "파이어베이스 클라우드 메시징"],
	["Unity Cloud Content Delivery", "CCD", "유니티 클라우드 콘텐츠 딜리버리"],
	["AWS S3", "에이더블유에스 에스쓰리", "아마존 S3"],
	["REST API", "레스트 API", "레스트 에이피아이"],
	["Unity Profiler", "유니티 프로파일러"],
	["Memory Profiler", "메모리 프로파일러"],
	["Firebase Crashlytics", "Crashlytics", "파이어베이스 크래시리틱스", "크래시리틱스"],
	["Google Analytics", "구글 애널리틱스", "구글 어낼리틱스", "구글 분석"],
	["Google Play Games Services", "GPGS", "구글 플레이 게임 서비스"],
	["Xcode", "엑스코드"],
	["mLogcat", "엠로그캣"],
	["Jenkins", "젠킨스"],
	["CI/CD", "씨아이씨디", "지속적 통합", "지속적 배포"],
	["Git", "깃"],
	["GitHub", "깃허브", "깃헙"],
	["CLI", "씨엘아이", "명령줄"],
	["SVN", "Subversion", "에스브이엔", "서브버전"],
	["AI", "Artificial Intelligence", "에이아이", "인공지능"],
	["Generative AI", "생성형 AI", "생성형 인공지능"],
	["vLLM", "브이엘엘엠"],
	["Ollama", "올라마", "오라마"],
	["n8n", "엔에이트엔"],
	["Supabase", "수파베이스", "슈파베이스"],
	["Docker", "도커"],
	["Ubuntu", "우분투"],
	["Vector RAG", "벡터 RAG", "벡터 래그", "벡터 검색증강생성"],
	["RAG", "Retrieval Augmented Generation", "래그", "검색증강생성"],
	["LCHFramework", "LCH Framework", "LCH 프레임워크", "엘씨에이치 프레임워크", "엘시에이치 프레임워크"],
	["OpenUPM", "오픈유피엠"],
].map((aliases, index) => {
	const names = [...new Set(aliases.map(normalize))];
	return {
		names,
		token: "__technology_" + index + "__",
		patterns: names.map((name) => hangul.test(name)
			// 자바스크립트를 자바로, 깃허브를 깃으로 확장하지 않는다. 한글 조사와 띄어쓰기는 허용한다.
			? new RegExp("(^|[^a-z0-9가-힣])" + escapeRegExp(name).replace(/\s+/g, "\\s*")
				+ "(?=$|[^a-z0-9가-힣]|(?:으로|에서|로|을|를|은|는|이|가|와|과|의|에|용)(?=$|[^a-z0-9가-힣]))")
			: new RegExp("(^|[^a-z0-9])" + escapeRegExp(name).replace(/\s+/g, "\\s+") + "(?![a-z0-9])")),
	};
});

// 긴 이름부터 찾아 Unity Ads와 Unity, 자바스크립트와 자바를 구분한다.
const technologyQueryAliases = technologyAliases.flatMap(({ names, token }) => names.map((name) => ({
	name,
	token,
	pattern: new RegExp("(^|[^a-z0-9가-힣])" + escapeRegExp(name).replace(/\s+/g, hangul.test(name) ? "\\s*" : "\\s+") + "(?![a-z0-9가-힣])", "g"),
}))).sort((a, b) => b.name.length - a.name.length);

function createSearchIndex(value) {
	const source = normalize(value);
	const aliases = technologyAliases.filter((group) => group.patterns.some((pattern) => pattern.test(source)));
	// 제품 이름의 명시적인 상위 기술도 찾을 수 있게 한다 (ARCore → AR).
	const parentNames = aliases.flatMap((group) => group.names[0] === "arcore" ? ["ar"] : group.names[0] === "meta ovr" ? ["vr"] : []);
	const parents = technologyAliases.filter((group) => parentNames.includes(group.names[0]));
	// 원래 글에서 발견한 기술에만 별칭을 붙여, 별칭끼리 연결되며 무관한 기술까지 늘어나지 않게 한다.
	const key = [source, ...[...aliases, ...parents].flatMap((group) => [...group.names, group.token])].join(" ");
	return { key, compactKey: key.replace(/\s+/g, "") };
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

// CSV 로딩 뒤 최신 목록을 색인한다.
(window.contentReady || Promise.resolve()).then(() => {
// 기술 검색과 분류
const skillToolbar = document.querySelector("[data-skill-toolbar]");
const skillSearch = document.querySelector("[data-skill-search]");
const skillSummary = document.querySelector("[data-skill-summary]");
const skillReset = document.querySelector("[data-skill-reset]");
const skillTable = document.querySelector("[data-skill-table]");
const skillEmpty = document.querySelector("[data-skill-empty]");
const skillRows = [...document.querySelectorAll("[data-skill-group]")].map((element) => {
	const group = element.dataset.skillGroup;
	const items = [...element.querySelectorAll("[data-skill]")].map((item) => ({
		element: item,
		...createSearchIndex(item.textContent + " " + group),
	}));
	return { element, group, items };
});
const skillFilterButtons = [...document.querySelectorAll("[data-skill-filter]")];
let selectedSkillGroup = "all";

function filterSkills() {
	const terms = createTerms(skillSearch.value);
	let total = 0;
	let shown = 0;
	skillRows.forEach((row) => {
		const isGroupSelected = selectedSkillGroup === "all" || row.group === selectedSkillGroup;
		let rowShown = 0;
		row.items.forEach((item) => {
			const isShown = isGroupSelected && matchesTerms(terms, item.key, item.compactKey);
			item.element.hidden = !isShown;
			total += 1;
			if (isShown) rowShown += 1;
		});
		row.element.hidden = rowShown === 0;
		shown += rowShown;
	});
	skillTable.hidden = shown === 0;
	skillEmpty.hidden = shown > 0;
	skillSummary.textContent = shown ? "기술 목록이 갱신되었습니다." : "검색 결과가 없습니다.";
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

});

// 서브메뉴와 같은 프로젝트 → 오픈소스 순서로 표시하고, 기본 분류는 전체보기로 둔다
const portfolioToolbar = document.querySelector("[data-portfolio-toolbar]");

if (portfolioToolbar) {
	const search = portfolioToolbar.querySelector("[data-portfolio-search]");
	const filter = portfolioToolbar.querySelector("[data-portfolio-filter]");
	const reset = portfolioToolbar.querySelector("[data-portfolio-reset]");
	const summary = portfolioToolbar.querySelector("[data-portfolio-summary]");
	const empty = document.querySelector("[data-portfolio-empty]");
	const categories = [...portfolioToolbar.querySelectorAll("[data-portfolio-category]")];
	let category = "all";
	const groups = [...document.querySelectorAll("[data-portfolio-panel]")].map((panel) => {
		const items = [...panel.querySelectorAll(".project-grid > li")].map((element) => {
			const card = element.querySelector(".project-card");
			const tags = [...card.querySelectorAll(".tag-list li")].map((tag) => tag.textContent.trim());
			return { element, ...createSearchIndex(card.textContent), tags };
		});
		return { panel, items, id: panel.id, count: panel.querySelector(".portfolio-group__count") };
	});
	const allTags = [...new Set(groups.flatMap((group) => group.items.flatMap((item) => item.tags)))];

	allTags.sort((a, b) => a.localeCompare(b, "ko")).forEach((tag) => {
		const option = document.createElement("option");
		option.value = tag;
		option.textContent = tag;
		filter.append(option);
	});


	function renderPortfolio() {
		const terms = createTerms(search.value);
		let total = 0;
		let visible = 0;
		let matched = 0;
		groups.forEach((group) => {
			let shown = 0;
			group.items.forEach((item) => {
				const isShown = (filter.value === "all" || item.tags.includes(filter.value))
					&& matchesTerms(terms, item.key, item.compactKey);
				item.element.hidden = !isShown;
				if (isShown) shown += 1;
			});
			portfolioToolbar.querySelector('[data-portfolio-tab-count="' + group.id + '"]').textContent = shown;
			if (group.count) {
				const unit = document.createElement("span");
				unit.className = "visually-hidden";
				unit.textContent = "개";
				group.count.replaceChildren(String(shown), unit);
			}
			const isActive = category === "all" || category === group.id;
			group.panel.hidden = !isActive || shown === 0;
			matched += shown;
			if (isActive) {
				total += group.items.length;
				visible += shown;
			}
		});
		portfolioToolbar.querySelector('[data-portfolio-tab-count="all"]').textContent = matched;
		categories.forEach((button) => {
			button.setAttribute("aria-pressed", String(button.dataset.portfolioCategory === category));
		});
		const label = category === "all" ? "전체" : category === "projects" ? "프로젝트" : "오픈소스";
		summary.textContent = visible === total
			? label + " " + visible + "개"
			: label + " " + total + "개 중 " + visible + "개";
		empty.hidden = visible > 0;
		empty.textContent = "조건에 맞는 항목이 없습니다. 분류, 검색어, 기술 필터를 바꾸거나 초기화해 보세요.";
		reset.disabled = !search.value && filter.value === "all" && category === "all";
	}

	categories.forEach((button) => {
		button.addEventListener("click", () => {
			category = button.dataset.portfolioCategory;
			renderPortfolio();
		});
	});

	search.addEventListener("input", renderPortfolio);
	filter.addEventListener("change", renderPortfolio);
	reset.addEventListener("click", () => {
		search.value = "";
		filter.value = "all";
		category = "all";
		renderPortfolio();
		search.focus();
	});


	renderPortfolio();
	portfolioToolbar.hidden = false;
}

// GitHub가 렌더링한 README에서 첫 이미지를 찾아 저장소의 기본 브랜치를 기준으로 표시한다.
async function refreshRepositoryCover(image) {
	const card = image.closest("a.project-card");
	const repository = new URL(card.href).pathname;
	try {
		const response = await fetch("https://api.github.com/repos" + repository + "/readme", {
			headers: { Accept: "application/vnd.github.html+json" },
			cache: "no-cache"
		});
		if (!response.ok) return;
		const template = document.createElement("template");
		template.innerHTML = await response.text();
		const readme = template.content.querySelector("#readme");
		const source = readme?.querySelector("img[src]")?.getAttribute("src");
		if (!source) return;
		const root = "https://raw.githubusercontent.com" + repository + "/HEAD/";
		const base = new URL(readme.dataset.path || "README.md", root);
		const url = source.startsWith("/") && !source.startsWith("//")
			? new URL(source.slice(1), root) : new URL(source, base);
		if (url.protocol === "https:") image.src = url.href;
	} catch {
		// GitHub 연결에 실패해도 카드의 제목과 링크는 사용할 수 있다.
	}
}

document.querySelectorAll("img[data-repository-cover]").forEach(refreshRepositoryCover);
