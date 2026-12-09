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

function createAndTerms(query) {
	// 기술명을 표식으로 먼저 바꿔 두어야 AR 이 Artificial Intelligence 같은 별칭에 잘못 걸리지 않는다
	let normalized = normalize(query);
	technologyQueryAliases.forEach(({ pattern, token }) => {
		normalized = normalized.replace(pattern, (_, boundary) => boundary + token);
	});
	return normalized.split(/\s+/).filter(Boolean).map((term) => hangul.test(term)
		? { pattern: new RegExp(hangulPattern(term)), isHangul: true }
		: { pattern: new RegExp("(^|[^a-z0-9])" + escapeRegExp(term)), isHangul: false });
}

// 쉼표는 또는(OR), + 와 띄어쓰기는 그리고(AND). + 가 쉼표보다 먼저 묶인다: "C#, AR+Firebase" 는 C# 또는 (AR 그리고 Firebase)
// + 가 두 개 이상 붙은 곳은 C++ 같은 이름이므로 나누지 않는다
const andSeparator = /(?<!\+)\+(?!\+)/;

function createTerms(query) {
	return query.split(",")
		.map((orPart) => orPart.split(andSeparator).flatMap(createAndTerms))
		.filter((andTerms) => andTerms.length);
}

function matchesTerms(terms, key, compactKey) {
	return !terms.length || terms.some((andTerms) => andTerms.every((term) => term.pattern.test(term.isHangul ? compactKey : key)));
}

const koreanParticle = "(?:으로|에서|로|을|를|은|는|이|가|와|과|의|에|용)";

const technologyAliases = [
	["Unity", "유니티"],
	["C#", "CSharp", "C Sharp", "씨샵", "씨샤프", "시샵", "시샤프"],
	["Python", "파이썬"],
	["Java", "자바"],
	["Objective-C", "Objective C", "오브젝티브씨", "오브젝티브C"],
	["JavaScript", "Java Script", "자바스크립트"],
	["Kotlin", "코틀린"],
	["Swift", "스위프트"],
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
	["Unity 에디터 확장", "Custom Editor", "커스텀 에디터", "에디터 확장"],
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
	["WebGL", "Web GL", "웹지엘", "웹GL"],
	["Mac", "macOS", "Mac OS", "맥", "맥OS", "맥오에스"],
	["Windows", "윈도우", "윈도우즈", "윈도"],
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
			// 앞뒤 글자를 막아 자바스크립트가 자바로, 깃허브가 깃으로 잡히지 않게 한다
			? new RegExp("(^|[^a-z0-9가-힣])" + escapeRegExp(name).replace(/\s+/g, "\\s*")
				+ "(?=$|[^a-z0-9가-힣]|" + koreanParticle + "(?=$|[^a-z0-9가-힣]))")
			: new RegExp("(^|[^a-z0-9])" + escapeRegExp(name).replace(/\s+/g, "\\s+") + "(?![a-z0-9])")),
	};
});

const byLongestNameFirst = (a, b) => b.name.length - a.name.length;

const technologyQueryAliases = technologyAliases.flatMap(({ names, token }) => names.map((name) => ({
	name,
	token,
	pattern: new RegExp("(^|[^a-z0-9가-힣])" + escapeRegExp(name).replace(/\s+/g, hangul.test(name) ? "\\s*" : "\\s+") + "(?![a-z0-9가-힣])", "g"),
}))).sort(byLongestNameFirst);

const parentTechnologyByProduct = { "arcore": "ar", "meta ovr": "vr" };

function createSearchIndex(value) {
	const source = normalize(value);
	const aliases = technologyAliases.filter((group) => group.patterns.some((pattern) => pattern.test(source)));
	const parentNames = aliases.map((group) => parentTechnologyByProduct[group.names[0]]).filter(Boolean);
	const parents = technologyAliases.filter((group) => parentNames.includes(group.names[0]));
	// 원래 글에서 찾은 기술에만 별칭을 붙인다. 별칭의 별칭까지 붙이면 무관한 기술로 번진다
	const key = [source, ...[...aliases, ...parents].flatMap((group) => [...group.names, group.token])].join(" ");
	return { key, compactKey: key.replace(/\s+/g, "") };
}

function readSearchText(element) {
	return [...element.children].map((field) => field.innerText || field.textContent).join(" ");
}

// 프로젝트 카드는 상세 페이지 폴더의 skills.csv, 외부로 가는 오픈소스 카드는 data-skills-csv 의 주소를 읽는다
function findSkillsCsvUrl(item) {
	const link = item.querySelector("a");
	if (link?.dataset.skillsCsv) return link.dataset.skillsCsv;
	if (link?.origin === location.origin) return new URL("skills.csv", link.href).href;
	return null;
}

async function readSkillsCsv(url) {
	const response = await fetch(url);
	if (!response.ok) return "";
	const [, ...rows] = window.portfolioData.parseCSV(await response.text());
	return rows.map((row) => row[0]).join(" ");
}

function setupSearch(toolbar) {
	const search = toolbar.querySelector("input");
	const status = toolbar.querySelector("[role=status]");
	const reset = toolbar.querySelector("button");
	const items = [...document.querySelectorAll(toolbar.dataset.searchItems)].map((element) => ({
		element,
		...createSearchIndex(readSearchText(element)),
	}));
	const portfolioPanels = [...new Set(items.map((item) => item.element.closest("[data-portfolio-panel]")).filter(Boolean))];

	function applySearch() {
		const terms = createTerms(search.value);
		let shown = 0;
		for (const item of items) {
			item.element.hidden = !matchesTerms(terms, item.key, item.compactKey);
			if (!item.element.hidden) shown++;
		}
		for (const panel of portfolioPanels) {
			const hasShownItem = items.some((item) => !item.element.hidden && panel.contains(item.element));
			panel.toggleAttribute("data-search-empty", !hasShownItem);
		}
		reset.disabled = !search.value;
		status.textContent = !terms.length ? "" : shown ? "검색 결과 " + shown + "건" : "검색 결과가 없습니다.";
	}

	search.addEventListener("input", applySearch);
	reset.addEventListener("click", () => {
		search.value = "";
		search.dispatchEvent(new Event("input"));
		search.focus();
	});
	applySearch();
	toolbar.hidden = items.length === 0;

	if ("searchLinkedSkills" in toolbar.dataset) {
		const itemsWithSkillsCsv = items.filter((item) => findSkillsCsvUrl(item.element));
		Promise.all(itemsWithSkillsCsv.map(async (item) => {
			const skills = await readSkillsCsv(findSkillsCsvUrl(item.element)).catch(() => "");
			Object.assign(item, createSearchIndex(readSearchText(item.element) + " " + skills));
		})).then(applySearch);
	}
}

const csvContentLoaded = window.contentReady || Promise.resolve();
csvContentLoaded.then(() => {
document.querySelectorAll("[data-search-toolbar]").forEach(setupSearch);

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
	const skillFromSharedLink = new URLSearchParams(location.search).get("skill");
	skillSearch.value = skillFromSharedLink || "";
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

const portfolioSection = document.getElementById("portfolio");
const portfolioSearch = document.getElementById("portfolio-search");
const skillButtons = [...document.querySelectorAll(".skill-button")];
const cardSkillPills = [...document.querySelectorAll(".project-card__tags .project-pill")];
const skillNamesLongestFirst = [...new Set([...skillButtons, ...cardSkillPills].map((element) => element.textContent))].sort((a, b) => b.length - a.length);

// 긴 이름부터 찾고 찾은 자리를 비워 두어야 "AR Foundation" 안의 "AR" 이 따로 선택된 것으로 보이지 않는다
function findSkillsInPortfolioSearch() {
	let remaining = portfolioSearch.value.toLowerCase();
	const positions = new Map();
	for (const name of skillNamesLongestFirst) {
		const match = remaining.match(new RegExp("(^|[\\s,+])" + escapeRegExp(name.toLowerCase()) + "(?=[\\s,+]|$)"));
		if (!match) continue;
		const start = match.index + match[1].length;
		const end = start + name.length;
		positions.set(name, { start, end });
		remaining = remaining.slice(0, start) + " ".repeat(name.length) + remaining.slice(end);
	}
	return positions;
}

// 기술을 빼고 남은 쉼표와 + 가 앞뒤에 남거나 연달아 붙지 않게 정리한다. C++ 처럼 붙은 + 는 그대로 둔다
function tidySearchSeparators(value) {
	return value.replace(/\s+/g, " ")
		.replace(/\s*,(?:\s*,)+/g, ",")
		.replace(/(?<!\+)\+(?:\s+\+(?!\+))+/g, "+")
		.replace(/(?<!\+)\+\s*(?=,|$)/g, "")
		.replace(/(^|,)\s*\+(?!\+)/g, "$1")
		.replace(/^[\s,]+|[\s,]+$/g, "")
		.trim();
}

function toggleSkillInPortfolioSearch(name, clickedElement, { scrollToPortfolio = true } = {}) {
	const clickedElementTop = clickedElement.getBoundingClientRect().top;
	const value = portfolioSearch.value;
	const position = findSkillsInPortfolioSearch().get(name);
	// 여러 기술을 고르면 쉼표로 이어 그중 하나라도 쓴 프로젝트를 보여 준다
	const nextValue = position ? value.slice(0, position.start) + value.slice(position.end) : value.trim() ? value + ", " + name : name;
	portfolioSearch.value = tidySearchSeparators(nextValue);
	portfolioSearch.dispatchEvent(new Event("input"));
	if (scrollToPortfolio && !position) portfolioSection?.scrollIntoView();
	// 검색 결과가 바뀌면 위쪽 카드 수가 달라져 화면이 밀리므로, 누른 버튼이 같은 자리에 보이도록 되돌린다
	else window.scrollBy({ top: clickedElement.getBoundingClientRect().top - clickedElementTop, behavior: "instant" });
}

function markSkillsInPortfolioSearch() {
	const selectedSkills = findSkillsInPortfolioSearch();
	for (const button of skillButtons) button.setAttribute("aria-pressed", String(selectedSkills.has(button.textContent)));
	for (const pill of cardSkillPills) pill.classList.toggle("is-selected", selectedSkills.has(pill.textContent));
}

if (portfolioSearch && skillNamesLongestFirst.length) {
	skillButtons.forEach((button) => button.addEventListener("click", () => toggleSkillInPortfolioSearch(button.textContent, button)));
	// 태그는 카드 링크 안에 있으므로 링크 이동을 막아야 상세 페이지로 넘어가지 않는다
	cardSkillPills.forEach((pill) => pill.addEventListener("click", (event) => {
		event.preventDefault();
		toggleSkillInPortfolioSearch(pill.textContent, pill, { scrollToPortfolio: false });
	}));
	portfolioSearch.addEventListener("input", markSkillsInPortfolioSearch);
	markSkillsInPortfolioSearch();
}

});
