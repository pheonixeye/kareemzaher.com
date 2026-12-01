import { url } from "./urls.js";
import { loadVideoCase, loadAllVideoCases, getLocalizedCase, getYouTubeEmbedUrl, getYouTubeThumb, videoCaseUrl } from "./video_cases_data.js";

function t(ar, en) { return document.documentElement.lang === "en" ? en : ar; }
function esc(s = "") { return String(s).replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;" }[c])); }

function slugFromPath() {
  const parts = window.location.pathname.split("/").filter(Boolean);
  const idx = parts.lastIndexOf("video_cases");
  return idx >= 0 ? parts[idx + 1] : parts[parts.length - 2];
}

function bindEmbed(root) {
  const btn = root.querySelector(".vc-play[data-embed]");
  if (!btn) return;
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
}

function renderRelated(items, currentSlug) {
  return items.filter((i) => i.slug !== currentSlug).slice(0, 3).map((item) => {
    const href = videoCaseUrl(item.slug);
    return `<article class="vc-card">
      <div class="vc-media"><img src="${getYouTubeThumb(item.youtubeId)}" alt="${esc(item.title)}" loading="lazy" width="480" height="270" />
        <a class="vc-play" href="${href}" aria-label="${esc(item.title)}"><span class="vc-play-circle"><span class="material-symbols-outlined">play_arrow</span></span></a>
        <div class="vc-badges"><span class="vc-badge dark">${esc(item.duration || "")}</span></div>
      </div>
      <div class="vc-card-body">
        <span class="vc-card-cat">${esc(item.categoryLabel || "")}</span>
        <h3 class="vc-card-title"><a href="${href}">${esc(item.title)}</a></h3>
        <div class="vc-card-foot"><span class="vc-meta">${esc(item.procedure || "")}</span><a class="vc-link" href="${href}"><span>${esc(t("عرض","View"))}</span><span class="material-symbols-outlined">${document.documentElement.dir === "rtl" ? "arrow_back" : "arrow_forward"}</span></a></div>
      </div>
    </article>`;
  }).join("");
}

async function render() {
  const root = document.getElementById("video-case-detail-app");
  if (!root) return;
  const slug = slugFromPath();
  const lang = document.documentElement.lang === "en" ? "en" : "ar";
  const [raw, allRaw] = await Promise.all([loadVideoCase(slug), loadAllVideoCases()]);
  const item = getLocalizedCase(raw, lang);
  const related = allRaw.map((i) => getLocalizedCase(i, lang));

  document.title = `${t("د. كريم زاهر", "Dr. Kareem Zaher")} | ${item.title}`;
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.setAttribute("content", item.shortDescription || item.description || "");
  const canon = document.querySelector('link[rel="canonical"]');
  if (canon) canon.setAttribute("href", `https://www.kareemzaher.com/video_cases/${item.slug}/`);

  const facts = (item.facts || []).map(f => `<div class="vc-fact"><span class="vc-fact-k">${esc(f.label)}</span><span class="vc-fact-v">${esc(f.value)}</span></div>`).join("");
  const steps = (item.steps || []).map((s, i) => `<div class="vc-step"><div class="vc-step-num">${i+1}</div><div><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></div></div>`).join("");
  const tags = (item.tags || []).map(tag => `<span class="vc-tag">${esc(tag)}</span>`).join("");

  root.innerHTML = `
    <div class="vc-shell">
      <section class="vc-featured" aria-label="video case">
        <div class="vc-media">
          <img src="${getYouTubeThumb(item.youtubeId)}" alt="${esc(item.title)}" loading="eager" width="960" height="540" />
          <button class="vc-play" type="button" data-embed="${esc(item.youtubeId)}" aria-label="${esc(t("تشغيل الفيديو","Play video"))}">
            <span class="vc-play-circle"><span class="material-symbols-outlined">play_arrow</span></span>
          </button>
          <div class="vc-badges"><span class="vc-badge primary">${esc(item.categoryLabel || "")}</span><span class="vc-badge dark">${esc(item.duration || "")}</span></div>
        </div>
        <div class="vc-featured-body">
          <span class="vc-card-cat">${esc(item.procedure || "")}</span>
          <h1 class="vc-card-title">${esc(item.title)}</h1>
          <p class="vc-card-desc">${esc(item.description)}</p>
          <div class="vc-tags" style="margin-top:12px;">${tags}</div>
          <div class="vc-facts" style="margin-top:14px;">${facts}</div>
        </div>
      </section>

      <div class="vc-detail">
        <div class="vc-detail-main">
          <section class="vc-panel">
            <h2><span class="material-symbols-outlined">info</span><span>${esc(t("نبذة عن الإجراء","About the procedure"))}</span></h2>
            <p>${esc(item.description)}</p>
          </section>
          <section class="vc-panel">
            <h2><span class="material-symbols-outlined">format_list_numbered</span><span>${esc(t("خطوات مبسطة","Simplified steps"))}</span></h2>
            <div class="vc-steps">${steps}</div>
          </section>
          <section class="vc-panel">
            <h2><span class="material-symbols-outlined">verified_user</span><span>${esc(t("تنبيه طبي","Medical disclaimer"))}</span></h2>
            <p>${esc(t("هذا المحتوى تعليمي ولا يُعد بديلاً عن الكشف الطبي. يختلف التشخيص وخطة العلاج من مريض لآخر حسب الفحص والتحاليل.","This content is educational and does not replace medical examination. Diagnosis and treatment plans vary by patient based on examination and tests."))}</p>
          </section>
        </div>
        <aside class="vc-detail-side">
          <section class="vc-panel">
            <h2><span class="material-symbols-outlined">calendar_month</span><span>${esc(t("احجز تقييم حالتك","Book your assessment"))}</span></h2>
            <p style="margin-bottom:12px;">${esc(t("للحصول على تشخيص دقيق وخطة علاج مناسبة، احجز كشفاً مع د. كريم زاهر.","For accurate diagnosis and an appropriate treatment plan, book a consultation with Dr. Kareem Zaher."))}</p>
            <a class="vc-btn white" href="${url}/appointments.html" style="background:var(--vc-primary-container);color:#fff;width:100%;margin-bottom:8px;"><span class="material-symbols-outlined">calendar_month</span><span>${esc(t("حجز موعد","Book appointment"))}</span></a>
            <a class="vc-btn ghost" href="https://wa.me/201091966224" target="_blank" rel="noopener" style="background:rgba(37,211,102,.12);color:#075E54;border-color:rgba(37,211,102,.2);width:100%;"><span class="material-symbols-outlined">chat</span><span>${esc(t("واتساب","WhatsApp"))}</span></a>
          </section>
          <section class="vc-panel">
            <h2><span class="material-symbols-outlined">person</span><span>${esc(t("الطبيب","Doctor"))}</span></h2>
            <p><strong>${esc(t("د. كريم زاهر","Dr. Kareem Zaher"))}</strong><br>${esc(t("استشاري جراحة المسالك البولية والذكورة","Consultant Urologist & Andrologist"))}</p>
          </section>
        </aside>
      </div>

      <div class="vc-grid-head vc-related">
        <h2 class="vc-grid-title"><span class="material-symbols-outlined">video_library</span><span>${esc(t("حالات مصورة أخرى","More video cases"))}</span></h2>
        <a class="vc-link" href="${url}/video_cases/"><span>${esc(t("كل الحالات","All cases"))}</span><span class="material-symbols-outlined">${document.documentElement.dir === "rtl" ? "arrow_back" : "arrow_forward"}</span></a>
      </div>
      <section class="vc-grid">${renderRelated(related, item.slug)}</section>
    </div>`;

  bindEmbed(root);
}

function init() {
  if (!document.getElementById("video-cases-id")) return;
  if (!document.getElementById("video-case-detail-app")) return;
  render().catch((e) => {
    console.error(e);
    const root = document.getElementById("video-case-detail-app");
    if (root) root.innerHTML = `<div class="vc-shell"><div class="vc-panel"><p>${t("تعذر تحميل الحالة.","Could not load case.")}</p></div></div>`;
  });
  const obs = new MutationObserver((ms) => { for (const m of ms) if (m.attributeName === "lang") render(); });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
