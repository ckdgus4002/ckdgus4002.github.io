async function includeHtml(target) {
	const response = await fetch(target.dataset.include);
	if (!response.ok) throw new Error(target.dataset.include + " 을 불러오지 못했습니다.");
	target.innerHTML = await response.text();
	applySiteInfo(target);
	markCurrentPageLinks(target);
}

function markCurrentPageLinks(root) {
	for (const link of root.querySelectorAll("nav a")) {
		const isCurrentSection = location.pathname.startsWith(new URL(link.href).pathname);
		if (isCurrentSection) link.setAttribute("aria-current", "page");
	}
}

for (const target of document.querySelectorAll("[data-include]")) {
	includeHtml(target).catch(error => console.warn(error.message));
}
