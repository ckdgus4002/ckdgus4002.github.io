async function loadContactSection() {
	const target = document.querySelector("footer.site-footer");
	if (!target) return;
	const response = await fetch("/kr/ko/contact/index.html");
	if (!response.ok) throw new Error("연락처를 불러오지 못했습니다.");
	const page = new DOMParser().parseFromString(await response.text(), "text/html");
	const content = page.querySelector("main [data-contact-content]");
	if (!content) throw new Error("연락처 본문을 찾지 못했습니다.");

	const title = content.querySelector("h1");
	if (title) {
		const heading = document.createElement("h2");
		for (const { name, value } of title.attributes) heading.setAttribute(name, value);
		heading.append(...title.childNodes);
		const sectionLink = target.querySelector("#contact-title a[href^='#']");
		if (sectionLink) heading.replaceChildren(sectionLink);
		title.replaceWith(heading);
	}
	target.querySelector(".site-footer__inner").replaceWith(content);
	applySiteInfo(content);
	if (location.hash === "#contact") {
		await window.contentReady;
		if (location.hash === "#contact") target.scrollIntoView({ behavior: "instant" });
	}
}

loadContactSection().catch(error => console.warn(error.message));
