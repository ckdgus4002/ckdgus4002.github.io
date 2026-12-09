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

function closeOnBackdropClick(dialog) {
	let pressStartedOutside = false;
	const isOutside = (event) => {
		const rect = dialog.getBoundingClientRect();
		return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom);
	};
	dialog.addEventListener("pointerdown", (event) => {
		pressStartedOutside = isOutside(event);
	});
	dialog.addEventListener("click", (event) => {
		if (pressStartedOutside && isOutside(event)) dialog.close();
	});
}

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
		if (event.target.closest(".site-navigation a") || !siteHeader.contains(event.target)) setMenuOpen(false);
	});

	document.addEventListener("keydown", (event) => {
		if (event.key !== "Escape" || !siteHeader.classList.contains("is-menu-open")) return;
		setMenuOpen(false);
		menuButton.focus();
	});

	const wideScreen = matchMedia("(min-width: 721px)");
	wideScreen.addEventListener("change", (event) => {
		if (event.matches) setMenuOpen(false);
	});
}

// 아이폰에서는 QR 주소가 카카오톡 대신 소개 페이지로 넘어가므로 카카오톡 앱 주소(kakaotalkqrcode://)로 바로 연다.
// 컴퓨터에서는 카카오톡을 열 수 없으므로 휴대폰으로 찍을 QR 코드를 보여 준다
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

const portfolioToolbar = document.querySelector("[data-portfolio-toolbar]");

if (portfolioToolbar) {
	const categories = portfolioToolbar.querySelectorAll("[data-portfolio-category]");
	const panels = document.querySelectorAll("[data-portfolio-panel]");
	function selectCategory(category) {
		for (const panel of panels) panel.hidden = category !== "all" && panel.id !== category;
		for (const button of categories) {
			button.setAttribute("aria-pressed", String(button.dataset.portfolioCategory === category));
		}
	}
	for (const button of categories) {
		button.addEventListener("click", () => selectCategory(button.dataset.portfolioCategory));
	}
	selectCategory("all");
	portfolioToolbar.hidden = false;
}

async function useFirstReadmeImageAsCover(image) {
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
		// 실패해도 기본 표지와 카드 링크는 그대로 쓸 수 있다
	}
}

document.querySelectorAll("img[data-repository-cover]").forEach(useFirstReadmeImageAsCover);
