import { url } from "./urls.js";
import { loadAllVideoCases, getLocalizedCase, getYouTubeEmbedUrl, getYouTubeThumb, videoCaseUrl } from "./video_cases_data.js";

function t(ar, en) { return document.documentElement.lang === "en" ? en : ar; }
function esc(s = "") { return String(s).replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;" }[c])); }

function renderCard(item) {
  const href = videoCaseUrl(item.slug);
  const thumb = getYouTubeThumb(item.youtubeId);
  return `<article class="vc-card" data-category="${esc(item.category?.en || item.category?.ar || "")}">
    <div class="vc-media">
      <img src="${thumb}" alt="${esc(item.title)}" loading="lazy" width="480" height="270" />
      <button class="vc-play" type="button" data-embed="${esc(item.youtubeId)}" aria-label="${esc(t("تشغيل الفيديو","Play video"))}">
        <span class="vc-play-circle"><span class="material-symbols-outlined">play_arrow</span></span>
      </button>
      <div class="vc-badges"><span class="vc-badge dark">${esc(item.duration || "")}</span></div>
    </div>
    <div class="vc-card-body">
      <span class="vc-card-cat">${esc(item.categoryLabel || "")}</span>
      <h3 class="vc-card-title"><a href="${href}">${esc(item.title)}</a></h3>
      <p class="vc-card-desc">${esc(item.shortDescription)}</p>
      <div class="vc-tags">${(item.tags || []).slice(0,3).map(tag => `<span class="vc-tag">${esc(tag)}</span>`).join("")}</div>
      <div class="vc-card-foot">
        <span class="vc-meta">${esc(item.procedure || "")}</span>
        <a class="vc-link" href="${href}"><span>${esc(t("تفاصيل الحالة","Case details"))}</span><span class="material-symbols-outlined">${document.documentElement.dir === "rtl" ? "arrow_back" : "arrow_forward"}</span></a>
      </div>
    </div>
  </article>`;
}

function renderFeatured(item) {
  const href = videoCaseUrl(item.slug);
  const thumb = getYouTubeThumb(item.youtubeId);
  const facts = (item.facts || []).slice(0, 4).map(f => `<div class="vc-fact"><span class="vc-fact-k">${esc(f.label)}</span><span class="vc-fact-v">${esc(f.value)}</span></div>`).join("");
  return `<section class="vc-featured" aria-label="featured video case">
    <div class="vc-media">
      <img src="${thumb}" alt="${esc(item.title)}" loading="eager" width="960" height="540" />
      <button class="vc-play" type="button" data-embed="${esc(item.youtubeId)}" aria-label="${esc(t("تشغيل الفيديو","Play video"))}">
        <span class="vc-play-circle"><span class="material-symbols-outlined">play_arrow</span></span>
      </button>
      <div class="vc-badges">
        <span class="vc-badge primary">${esc(t("حالة مميزة","Featured case"))}</span>
        <span class="vc-badge dark">${esc(item.duration || "")}</span>
      </div>
    </div>
    <div class="vc-featured-body">
      <span class="vc-card-cat">${esc(item.categoryLabel || "")}</span>
      <h2 class="vc-card-title"><a href="${href}">${esc(item.title)}</a></h2>
      <p class="vc-card-desc">${esc(item.description)}</p>
      <div class="vc-facts">${facts}</div>
      <div class="vc-card-foot" style="margin-top:14px;">
        <span class="vc-meta">${esc(item.procedure || "")}</span>
        <a class="vc-link" href="${href}"><span>${esc(t("عرض صفحة الحالة","View case page"))}</span><span class="material-symbols-outlined">${document.documentElement.dir === "rtl" ? "arrow_back" : "arrow_forward"}</span></a>
      </div>
    </div>
  </section>`;
}

function bindEmbeds(root) {
  root.querySelectorAll(".vc-play[data-embed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.embed;
      const iframe = document.createElement("iframe");
      iframe.src = getYouTubeEmbedUrl(id);
      iframe.title = "YouTube video player";
      iframe.loading = "lazy";
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      iframe.allowFullscreen = true;
      iframe.style.width = "100%";
      iframe.style.height = "100%";
      iframe.style.border = "0";
      const fallback = document.createElement("a");
      fallback.href = `https://www.youtube.com/watch?v=${id}`;
      fallback.target = "_blank";
      fallback.rel = "noopener";
      fallback.className = "vc-embed-fallback";
      fallback.textContent = document.documentElement.lang === "en" ? "Watch on YouTube" : "مشاهدة على يوتيوب";
      const wrap = document.createElement("div");
      wrap.className = "vc-embed-wrap";
      wrap.appendChild(iframe);
      wrap.appendChild(fallback);
      btn.replaceWith(wrap);
    }, { once: true });
  });
}

async function render() {
  const root = document.getElementById("video-cases-app");
  if (!root) return;
  const lang = document.documentElement.lang === "en" ? "en" : "ar";
  const raw = await loadAllVideoCases();
  const items = raw.map((i) => getLocalizedCase(i, lang));
  const featured = items.find((i) => i.featured) || items[0];
  const rest = items.filter((i) => i.slug !== featured?.slug);
  const categories = ["all", ...Array.from(new Set(items.map((i) => i.categoryLabel).filter(Boolean)))];

  root.innerHTML = `
    <div class="vc-shell">
      <section class="vc-hero">
        <div class="vc-hero-top">
          <span class="vc-kicker"><span class="material-symbols-outlined">verified</span>${esc(t("محتوى طبي تعليمي بإشراف د. كريم زاهر","Educational medical content supervised by Dr. Kareem Zaher"))}</span>
          <span class="vc-privacy"><span class="material-symbols-outlined">lock</span>${esc(t("مع مراعاة خصوصية المرضى","With patient privacy in mind"))}</span>
        </div>
        <h1 class="vc-title">${esc(t("حالات وعمليات مصورة","Video Cases & Procedures"))}</h1>
        <p class="vc-sub">${esc(t("شاهد شرحاً مبسطاً لحالات وإجراءات المسالك البولية والذكورة. المحتوى تعليمي ويهدف لتوضيح الفكرة العامة للإجراء، والتقييم النهائي للحالة يكون داخل العيادة.","Watch simplified explanations of urology and andrology cases and procedures. The content is educational and intended to explain the general idea of the procedure; final case assessment is done in clinic."))}</p>
        <div class="vc-trust"><span class="material-symbols-outlined">info</span><span>${esc(t("الفيديوهات التعليمية لا تغني عن الكشف الطبي. خطة العلاج تختلف حسب حالة كل مريض ونتائج الفحوصات.","Educational videos do not replace medical examination. Treatment plans vary depending on each patient's condition and test results."))}</span></div>
      </section>

      ${featured ? renderFeatured(featured) : ""}

      <div class="vc-filters" id="vc-filters">
        ${categories.map((cat, idx) => `<button type="button" class="vc-filter ${idx===0?"is-active":""}" data-filter="${esc(cat)}">${esc(cat === "all" ? t("الكل","All") : cat)}</button>`).join("")}
      </div>

      <div class="vc-grid-head">
        <h2 class="vc-grid-title"><span class="material-symbols-outlined">video_library</span><span>${esc(t("مكتبة الحالات","Case library"))}</span></h2>
        <span class="vc-meta">${items.length} ${esc(t("حالة","cases"))}</span>
      </div>
      <section class="vc-grid" id="vc-grid">
        ${rest.map(renderCard).join("")}
      </section>

      <section class="vc-cta">
        <h2>${esc(t("هل لديك حالة مشابهة؟","Have a similar case?"))}</h2>
        <p>${esc(t("احجز كشفاً مع د. كريم زاهر لتقييم حالتك واختيار الخطة العلاجية المناسبة بناءً على الفحص والتحاليل.","Book a consultation with Dr. Kareem Zaher to assess your case and choose the right treatment plan based on examination and tests."))}</p>
        <div class="vc-cta-actions">
          <a class="vc-btn white" href="${url}/appointments.html"><span class="material-symbols-outlined">calendar_month</span><span>${esc(t("احجز موعد","Book appointment"))}</span></a>
          <a class="vc-btn ghost" href="https://wa.me/201091966224" target="_blank" rel="noopener"><span class="material-symbols-outlined">chat</span><span>${esc(t("استفسار واتساب","WhatsApp inquiry"))}</span></a>
        </div>
      </section>
    </div>`;

  bindEmbeds(root);
  const grid = root.querySelector("#vc-grid");
  root.querySelectorAll(".vc-filter").forEach((btn) => {
    btn.addEventListener("click", () => {
      root.querySelectorAll(".vc-filter").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      const filter = btn.dataset.filter;
      const filtered = filter === "all" ? rest : rest.filter((i) => i.categoryLabel === filter);
      grid.innerHTML = filtered.map(renderCard).join("") || `<div class="vc-panel"><p>${esc(t("لا توجد حالات في هذا القسم حالياً.","No cases in this section yet."))}</p></div>`;
      bindEmbeds(grid);
    });
  });
}

function init() {
  if (!document.getElementById("video-cases-id")) return;
  render().catch((e) => {
    console.error(e);
    const root = document.getElementById("video-cases-app");
    if (root) root.innerHTML = `<div class="vc-shell"><div class="vc-panel"><p>${t("تعذر تحميل الحالات المصورة.","Could not load video cases.")}</p></div></div>`;
  });
  const obs = new MutationObserver((ms) => { for (const m of ms) if (m.attributeName === "lang") render(); });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
