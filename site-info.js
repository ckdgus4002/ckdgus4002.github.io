window.siteInfo = {
	email: "lch@lch.kr",
	headerMenu: {
		logo: false,
		portfolio: true,
		contact: true,
	},
};

function applySiteInfo(root = document) {
	for (const element of root.querySelectorAll("[data-site-email]")) element.textContent = siteInfo.email;
	for (const element of root.querySelectorAll("[data-site-email-link]")) element.href = "mailto:" + siteInfo.email;
	for (const link of root.querySelectorAll("[data-header-menu]")) link.hidden = siteInfo.headerMenu[link.dataset.headerMenu] === false;
}

applySiteInfo();
