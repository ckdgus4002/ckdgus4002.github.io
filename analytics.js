// 직접 GA4를 연결할 때는 measurementId, GTM을 쓸 때는 containerId 하나만 입력한다.
// 두 값이 비어 있으면 외부 전송 없이 dataLayer에만 이벤트를 기록한다.
// GA4: section_id, section_name, section_order, leave_reason을 이벤트 범위 맞춤 측정기준으로,
// section_time_ms를 밀리초 단위 맞춤 측정항목으로 등록한다.
// GTM: section_view|section_engagement|section_last_seen 맞춤 이벤트 트리거와 GA4 이벤트 태그를
// 만들고 같은 이름의 dataLayer 변수를 이벤트 매개변수에 연결해야 GA4로 전달된다.
// section_last_seen은 탭 전환도 포함하는 마지막 관찰 위치다. 확정 종료 횟수로 세지 않는다.
// https://developers.google.com/analytics/devguides/collection/ga4/event-parameters
const analyticsConfig = {
	measurementId: "",
	containerId: "",
};

(() => {
	window.dataLayer = window.dataLayer || [];
	const directGA4 = /^G-[A-Z0-9]+$/.test(analyticsConfig.measurementId);
	const useTagManager = !directGA4 && /^GTM-[A-Z0-9]+$/.test(analyticsConfig.containerId);

	if (directGA4) {
		window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
		window.gtag("js", new Date());
		window.gtag("config", analyticsConfig.measurementId);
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
	const visited = new Set();
	let active = null;
	let startedAt = 0;
	let pageHidden = document.visibilityState === "hidden";
	let frame = 0;
	let viewTimer = 0;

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

	function queueView() {
		clearTimeout(viewTimer);
		if (!active || visited.has(active)) return;
		const section = active;
		// 빠르게 스쳐 지나간 구역은 조회로 세지 않고, 화면에 1초 머문 구역만 기록한다.
		viewTimer = setTimeout(() => {
			if (pageHidden || active !== section) return;
			visited.add(section);
			emit("section_view", section);
		}, 1000);
	}

	function updateSection() {
		frame = 0;
		if (pageHidden) return;
		const top = Math.max(0, document.querySelector(".site-header")?.getBoundingClientRect().bottom || 0);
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
		queueView();
	}

	function scheduleUpdate() {
		if (!frame && !pageHidden) frame = requestAnimationFrame(updateSection);
	}

	function suspend(reason) {
		if (pageHidden) return;
		// 스크롤 직후 탭을 닫아도 마지막 위치를 반영한다.
		if (frame) cancelAnimationFrame(frame);
		updateSection();
		flushTime(reason);
		pageHidden = true;
		clearTimeout(viewTimer);
		// hidden은 탭 전환도 포함한다. 확정 이탈이 아니라 마지막 관찰 위치로 분석한다.
		if (active) emit("section_last_seen", active, { leave_reason: reason });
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
	// 탭 전환, 필터 결과, 이미지 로딩으로 영역 높이가 바뀌는 경우도 반영한다.
	if ("ResizeObserver" in window) {
		const observer = new ResizeObserver(scheduleUpdate);
		sections.forEach((section) => observer.observe(section));
	}
	updateSection();
})();
