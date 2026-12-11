// 직접 GA4를 연결할 때는 measurementId, GTM을 쓸 때는 containerId 하나만 입력한다.
// 두 값이 비어 있으면 외부 전송 없이 dataLayer에만 이벤트를 기록한다.
// section_reach는 페이지를 열 때마다 섹션별로 처음 도달한 순간 한 번 보낸다. 아래 섹션에 도달했으면 위 섹션은
// 지나온 것으로 치므로, 섹션별 도달 사용자 수는 아래로 갈수록 줄고 이웃한 두 섹션의 차이가 그 구간의 이탈이다.
// section_engagement는 화면을 가장 많이 차지한 섹션에 머문 시간을 section_time_ms로 보낸다.
// GA4: section_order, section_name을 이벤트 범위 맞춤 측정기준으로,
// section_time_ms를 밀리초 단위 맞춤 측정항목으로 등록한다.
// GTM: section_reach|section_engagement 맞춤 이벤트 트리거와 GA4 이벤트 태그를
// 만들고 같은 이름의 dataLayer 변수를 이벤트 매개변수에 연결해야 GA4로 전달된다.
// https://developers.google.com/analytics/devguides/collection/ga4/event-parameters
const analyticsConfig = {
	measurementId: "G-VFTSG6BH76",
	containerId: "",
};

(() => {
	window.dataLayer = window.dataLayer || [];
	// 로컬 미리보기 방문이 통계에 섞이지 않도록 lch.kr에서만 보낸다.
	// 다른 주소에서는 Tag Assistant로 열었을 때(주소에 ?gtm_debug가 붙는다)만 보낸다
	const send = /(^|\.)lch\.kr$/.test(location.hostname) || new URLSearchParams(location.search).has("gtm_debug");
	const directGA4 = send && /^G-[A-Z0-9]+$/.test(analyticsConfig.measurementId);
	const useTagManager = send && !directGA4 && /^GTM-[A-Z0-9]+$/.test(analyticsConfig.containerId);

	// 루트·404 같은 이동용 페이지를 거쳐 오면 이 페이지의 리퍼러는 lch.kr 자신이 된다. 이동용 페이지가 남겨 둔
	// 원래 리퍼러를 GA에 알려, 검색이나 다른 사이트 링크로 온 방문이 직접 유입으로 잘못 잡히지 않게 한다
	function referrerSettings() {
		let saved = null;
		try {
			saved = JSON.parse(sessionStorage.getItem("entryReferrer"));
			sessionStorage.removeItem("entryReferrer");
		} catch {}
		if (!saved || saved.from !== document.referrer) return {};
		// 원래 리퍼러가 없으면(주소 직접 입력, 앱에서 연 링크 등) 이동용 페이지를 유입 출처로 치지 않는다
		return saved.referrer ? { page_referrer: saved.referrer } : { ignore_referrer: true };
	}

	if (directGA4) {
		window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
		window.gtag("js", new Date());
		window.gtag("config", analyticsConfig.measurementId, referrerSettings());
	} else if (useTagManager) {
		window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
	}
	if (directGA4 || useTagManager) {
		const script = document.createElement("script");
		script.async = true;
		script.src = directGA4
			? "https://www.googletagmanager.com/gtag/js?id=" + analyticsConfig.measurementId
			: "https://www.googletagmanager.com/gtm.js?id=" + analyticsConfig.containerId;
		document.head.append(script);
	}

	const sections = [...document.querySelectorAll("[data-analytics-section]")];
	if (!sections.length) return;
	const reached = new Set();
	// 목록을 그리기 전에는 섹션이 비어 화면 하나에 여러 섹션이 들어오므로, 다 그린 뒤부터 도달을 판정한다
	let contentLoaded = false;
	let active = null;
	let startedAt = 0;
	let pageHidden = document.visibilityState === "hidden";
	let frame = 0;

	function emit(name, section, parameters = {}) {
		const payload = {
			section_id: section.dataset.analyticsSection,
			section_name: section.dataset.analyticsLabel,
			section_order: sections.indexOf(section) + 1,
			page_path: location.pathname,
			...parameters,
		};
		if (directGA4) window.gtag("event", name, { ...payload, send_to: analyticsConfig.measurementId });
		else window.dataLayer.push({ event: name, ...payload });
	}

	function flushTime(reason) {
		if (!active || !startedAt) return;
		const duration = Math.round(performance.now() - startedAt);
		startedAt = 0;
		if (duration > 0) emit("section_engagement", active, { section_time_ms: duration, leave_reason: reason });
	}

	function updateReach(top) {
		if (!contentLoaded) return;
		const visibleHeight = innerHeight - top;
		sections.forEach((section) => {
			if (reached.has(section)) return;
			const rect = section.getBoundingClientRect();
			// 섹션 높이의 절반(화면보다 긴 섹션은 화면 높이의 절반)이 화면 아래에서 올라오면 도달로 본다.
			// 빠르게 훑거나 건너뛰어 이미 위로 지나간 섹션도 이 조건을 만족하므로 함께 도달로 잡힌다
			if (innerHeight - rect.top < Math.min(rect.height, visibleHeight) / 2) return;
			reached.add(section);
			emit("section_reach", section);
		});
	}

	function updateSection() {
		frame = 0;
		if (pageHidden) return;
		const top = Math.max(0, document.querySelector(".site-header")?.getBoundingClientRect().bottom || 0);
		updateReach(top);
		let next = null;
		let largest = 0;
		sections.forEach((section) => {
			const rect = section.getBoundingClientRect();
			const visible = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, top));
			if (visible > largest) { largest = visible; next = section; }
		});
		if (next === active) return;
		flushTime("section_change");
		active = next;
		startedAt = next ? performance.now() : 0;
	}

	function scheduleUpdate() {
		if (!frame && !pageHidden) frame = requestAnimationFrame(updateSection);
	}

	function suspend(reason) {
		if (pageHidden) return;
		// 스크롤 직후 탭을 닫으면 예약된 갱신이 실행되지 않으므로 지금 바로 위치를 갱신한다
		if (frame) cancelAnimationFrame(frame);
		updateSection();
		flushTime(reason);
		pageHidden = true;
	}

	function resume() {
		if (document.visibilityState === "hidden" || !pageHidden) return;
		pageHidden = false;
		active = null;
		updateSection();
	}

	window.addEventListener("scroll", scheduleUpdate, { passive: true });
	window.addEventListener("resize", scheduleUpdate);
	window.addEventListener("load", scheduleUpdate);
	document.addEventListener("visibilitychange", () => {
		if (document.visibilityState === "hidden") suspend("hidden");
		else resume();
	});
	window.addEventListener("pagehide", () => suspend("pagehide"));
	window.addEventListener("pageshow", resume);
	if ("ResizeObserver" in window) {
		const observer = new ResizeObserver(scheduleUpdate);
		sections.forEach((section) => observer.observe(section));
	}
	Promise.resolve(window.contentReady).then(() => {
		contentLoaded = true;
		scheduleUpdate();
	});
	updateSection();
})();
