async function includeHtml(target) {
	const response = await fetch(target.dataset.include);
	if (!response.ok) throw new Error(target.dataset.include + " 을 불러오지 못했습니다.");
	target.innerHTML = await response.text();
	fillSiteInfo(target);
}

for (const target of document.querySelectorAll("[data-include]")) {
	includeHtml(target).catch(error => console.warn(error.message));
}
