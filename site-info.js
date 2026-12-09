window.siteInfo = {
	email: "lch@lch.kr",
};

function fillSiteInfo(root = document) {
	for (const element of root.querySelectorAll("[data-site-email]")) element.textContent = siteInfo.email;
	for (const element of root.querySelectorAll("[data-site-email-link]")) element.href = "mailto:" + siteInfo.email;
}

fillSiteInfo();
