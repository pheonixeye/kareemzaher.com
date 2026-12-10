#!/usr/bin/env node

/**
 * build_articles.js
 *
 * Reads all articles/*.json files and generates:
 *   1. articles/articleN.html — SEO-rich HTML shell for each article
 *   2. articles/articles_meta.js — ESM export array for the articles listing page
 *   3. sitemap.xml — complete sitemap with all pages
 *
 * Usage: node build_articles.js
 */

const fs = require("fs");
const path = require("path");

const SITE_URL = "https://kareemzaher.com";
const ARTICLES_DIR = path.join(__dirname, "articles");

// Articles consolidated into another page: keep the JSON for the record, but
// stop publishing the HTML, the listing card and the sitemap entry. A 301 for
// /articles/article7 lives in _redirects.
const RETIRED_ARTICLE_IDS = new Set([7]);

// ─── Helpers ────────────────────────────────────────────────────────────────

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeJsonString(str) {
  return str.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

// ─── Collect all article JSON files ─────────────────────────────────────────

function loadArticles() {
  const files = fs.readdirSync(ARTICLES_DIR).filter((f) => f.endsWith(".json"));
  const articles = [];

  for (const file of files) {
    const raw = fs.readFileSync(path.join(ARTICLES_DIR, file), "utf-8");
    const data = JSON.parse(raw);
    articles.push(data);
  }

  // Sort by id ascending
  articles.sort((a, b) => a.id - b.id);
  return articles;
}

// ─── Arabic text normalisation (used for duplicate detection) ───────────────

function normalizeArabic(value) {
  return String(value)
    .replace(/<[^>]+>/g, " ")
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^\w\u0600-\u06FF ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ─── Generate article HTML ──────────────────────────────────────────────────

function generateArticleHtml(article) {
  // const articleFile = `article${article.id}.html`;
  const articleForCannonical = `article${article.id}`;
  const canonicalUrl = `${SITE_URL}/articles/${articleForCannonical}`;
  const today = new Date().toISOString().split("T")[0];
  const datePublished = article.datePublished || today;
  // Only bump dateModified when an article actually changed: set `dateModified`
  // in the JSON by hand. Rebuilding must not claim every article changed today.
  const dateModified = article.dateModified || datePublished;

  // FAQPage markup is only valid when the same Q&A is visible on the page.
  // Skip an item only when its question already exists as a heading AND its
  // answer already exists in the body; render the rest.
  const paragraphAnchors = new Set(
    (article.paragraphs || []).map((p) => p.anchor).filter(Boolean)
  );
  const paragraphTitles = (article.paragraphs || []).map((p) =>
    normalizeArabic(p.title)
  );
  const bodyText = normalizeArabic(
    (article.paragraphs || []).map((p) => p.body).join(" ")
  );
  const questionIsHeading = (question) => {
    const q = normalizeArabic(question);
    if (!q) return false;
    return paragraphTitles.some(
      (title) => title === q || title.includes(q) || q.includes(title)
    );
  };
  const faqItems = (article.faq || []).filter((item) => {
    const probe = normalizeArabic(item.answer).slice(0, 45);
    const answerInBody = probe.length > 0 && bodyText.includes(probe);
    return !(answerInBody && questionIsHeading(item.question));
  });
  const faqAnchor = paragraphAnchors.has("common-questions")
    ? "faq-quick"
    : "common-questions";

  // Schema mirrors the visible block only, never the filtered-out questions.
  let faqSchemaScript = "";
  if (faqItems.length > 0) {
    const faqEntities = faqItems.map(item => {
      return `      {
        "@type": "Question",
        "name": "${escapeJsonString(item.question)}",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "${escapeJsonString(item.answer)}"
        }
      }`;
    });

    faqSchemaScript = `
  <!-- Schema.org JSON-LD - FAQPage -->
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
${faqEntities.join(",\n")}
    ]
  }
  </script>`;
  }

  const breadcrumbSchema = `
  <!-- Schema.org JSON-LD - BreadcrumbList -->
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "الرئيسية",
        "item": "${SITE_URL}/"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "المقالات",
        "item": "${SITE_URL}/articles"
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": "${escapeJsonString(article.title)}",
        "item": "${canonicalUrl}"
      }
    ]
  }
  </script>`;

  let faqHtml = "";
  if (faqItems.length > 0) {
    faqHtml = `
    <section id="${faqAnchor}" class="article-faq">
      <h2>أسئلة وأجوبة سريعة</h2>
${faqItems
  .map(
    (item) => `      <div class="article-faq-item">
        <h3>${escapeHtml(item.question)}</h3>
        <p>${escapeHtml(item.answer)}</p>
      </div>`
  )
  .join("\n")}
    </section>
    <br />`;
  }

  // Drop table-of-contents entries that have no matching anchor in the page,
  // so the TOC never links to a heading that does not exist.
  const validAnchors = new Set([
    ...paragraphAnchors,
    ...(faqHtml ? [faqAnchor] : []),
  ]);
  const tocItems = (article.tableOfContents || []).filter((toc) =>
    validAnchors.has(toc.anchor)
  );

  let tocHtml = "";
  if (tocItems.length > 0) {
    tocHtml = `
    <div id="table-of-contents" class="table-of-contents">
      <h2>جدول المحتويات</h2>
      <ul>
${tocItems.map(toc => `        <li><a href="#${toc.anchor}">${escapeHtml(toc.title)}</a></li>`).join("\n")}
      </ul>
    </div>
    <br />`;
  }

  let relatedHtml = "";
  if (Array.isArray(article.relatedArticles) && article.relatedArticles.length > 0) {
    relatedHtml = `
    <div class="related-articles-section">
      <h2 class="related-articles-title">مقالات ذات صلة</h2>
      <div class="related-articles-container">
${article.relatedArticles.map(rel => `        <a href="../${rel.filePath}" class="related-article-card">
          <img src="${escapeHtml(rel.imgUrl)}" alt="${escapeHtml(rel.title)}" class="related-article-img" loading="lazy" />
          <h4 class="related-article-card-title">${escapeHtml(rel.title)}</h4>
        </a>`).join("\n")}
      </div>
    </div>
    <br />`;
  }

  let serviceHtml = "";
  if (article.serviceLink && article.serviceLink.url) {
    const link = article.serviceLink;
    serviceHtml = `
    <aside class="article-service" aria-label="خدمة ذات صلة">
      <span class="article-service-kicker">${escapeHtml(link.label || "خدمة ذات صلة")}</span>
      <h2 class="article-service-title"><a href="${escapeHtml(link.url)}">${escapeHtml(link.title)}</a></h2>
      <p>${escapeHtml(link.text || "")}</p>
      <a class="article-service-btn" href="${escapeHtml(link.url)}">تعرّف على الخدمة</a>
    </aside>`;
  }

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">

<head>
  <!--**META-TAGS-->
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(article.title)}</title>
  <link rel="canonical" href="${canonicalUrl}" />
  <meta name="description"
    content="${escapeHtml(article.description)}" />
  <meta name="keywords"
    content="${escapeHtml(article.keywords || "")}" />

  <!-- Preload LCP article hero image -->
  <link rel="preload" href="${escapeHtml(article.imgUrl)}" as="image" fetchpriority="high" />

  <!-- Self-hosted Cairo: preload the Arabic subset used above the fold -->
  <link rel="preload" href="../fonts/cairo-arabic.woff2" as="font" type="font/woff2" crossorigin />

  <!-- Open Graph Meta Tags - Arabic -->
  <meta property="og:title" content="${escapeHtml(article.title)}" />
  <meta property="og:description"
    content="${escapeHtml(article.description)}" />
  <meta property="og:type" content="article" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:image"
    content="${escapeHtml(article.imgUrl)}" />
  <meta property="og:locale" content="ar_EG" />

  <!-- Twitter Card - Arabic -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(article.title)}" />
  <meta name="twitter:description"
    content="${escapeHtml(article.description)}" />
  <meta name="twitter:image"
    content="${escapeHtml(article.imgUrl)}" />

  <!-- Schema.org JSON-LD - Article -->
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": "${escapeJsonString(article.title)}",
    "description": "${escapeJsonString(article.description)}",
    "url": "${canonicalUrl}",
    "author": {
      "@type": "Physician",
      "@id": "https://kareemzaher.com/#physician",
      "name": "د. كريم زاهر",
      "jobTitle": "استشاري جراحة المسالك البولية والذكورة",
      "medicalSpecialty": "Urology and Andrology",
      "url": "https://kareemzaher.com"
    },
    "datePublished": "${datePublished}",
    "dateModified": "${dateModified}",
    "inLanguage": "ar",
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": "${canonicalUrl}"
    },
    "image": "${escapeJsonString(article.imgUrl)}",
    "publisher": {
      "@type": "Organization",
      "name": "عيادة الدكتور كريم زاهر",
      "description": "استشاري جراحة المسالك البولية والذكورة",
      "logo": {
        "@type": "ImageObject",
        "url": "${SITE_URL}/images_webp/doctor.webp"
      }
    }
  }
  </script>
${faqSchemaScript}
${breadcrumbSchema}

  <!-- Cairo is self-hosted in styles.css (@font-face) -->

  <link rel="stylesheet" href="../styles.css" />
  <link rel="stylesheet" href="../styles/social_links.css" />
  <link rel="stylesheet" href="../styles/footer.css" />
  <link rel="stylesheet" href="../styles/page_content.css" />
  <link rel="stylesheet" href="../styles/floating_btn.css" />
  <link rel="stylesheet" href="../styles/article_page.css" />
  <link rel="stylesheet" href="../styles/breadcrumb.css" />
  <link rel="icon" type="image/x-icon" href="../favicon.ico" />

  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-KP1XD52S9B"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag() {
      dataLayer.push(arguments);
    }
    gtag("js", new Date());

    gtag("config", "G-KP1XD52S9B");
  </script>
</head>

<body id="articles-id">
  <div class="page-content">
    <nav class="breadcrumb">
      <a href="../index.html" lang-key="Home">الرئيسية</a> &gt; <a href="../articles.html" lang-key="Articles">المقالات</a> &gt; <span>${escapeHtml(article.title)}</span>
    </nav>
    <br />
    <img id="article-img-file" src="${escapeHtml(article.imgUrl)}" alt="${escapeHtml(article.title)}" width="300" height="300" />
    <h1 id="article-long-title">${escapeHtml(article.title)}</h1>
    <br />
    <h3 id="article-long-description">${escapeHtml(article.description)}</h3>
    <br />
    ${tocHtml}
    <div id="article-paragraphs-container">
      <!--load_article_page.js -->
    </div>
${serviceHtml}${faqHtml}${relatedHtml}

    <!-- Bridge article traffic to the commercial pages (GSC: 98% of clicks never reach one) -->
    <section class="article-cta" aria-labelledby="article-cta-title">
      <h2 id="article-cta-title">هل تحتاج إلى استشارة متخصصة؟</h2>
      <p>
        عيادة د. كريم زاهر لجراحة المسالك البولية والذكورة في زهراء المعادي.
        نستقبلكم السبت والثلاثاء والأربعاء والخميس من 7 إلى 10 مساءً.
      </p>
      <div class="article-cta-actions">
        <a class="article-cta-btn" href="../appointments.html">احجز موعدك</a>
        <a class="article-cta-btn article-cta-btn--ghost" href="../services.html">تعرّف على الخدمات</a>
      </div>
    </section>
  </div>

  <script src="../js/nav_and_footer_add.js" type="module"></script>
  <script src="../js/build_navbar.js" type="module"></script>
  <script src="../js/mobile_nav_fns.js" type="module"></script>
  <script src="../js/contact.js" type="module"></script>
  <script src="../js/footer.js" type="module"></script>
  <script src="../js/load_article_page.js" type="module"></script>
  <script src="../localization.js" type="module"></script>
</body>

</html>
`;
}

// ─── Generate articles_meta.js ──────────────────────────────────────────────

function generateArticlesMeta(articles) {
  const entries = articles.map((a) => {
    return `   {
      id: ${a.id},
      title: ${JSON.stringify(a.title)},
      description: ${JSON.stringify(a.description)},
      imgUrl: ${JSON.stringify(a.imgUrl)},
      filePath: ${JSON.stringify(a.filePath)},
      url: ${JSON.stringify(a.url)}
   }`;
  });

  return `/* eslint-disable indent */
export const articlesMeta = [
${entries.join(",\n")}
];
`;
}

// ─── Generate sitemap.xml ───────────────────────────────────────────────────

function generateSitemap(articles) {
  const today = new Date().toISOString().split("T")[0] + "T00:00:00+00:00";

  // Static pages
  const staticPages = [
    { loc: "/", changefreq: "weekly", priority: "1.00" },
    { loc: "/appointments", changefreq: "weekly", priority: "1.00" },
    { loc: "/services", changefreq: "monthly", priority: "0.90" },
    { loc: "/articles", changefreq: "weekly", priority: "0.90" },
    { loc: "/video_cases/", changefreq: "weekly", priority: "0.85" },
  ];

  // Trailing static pages
  const trailingPages = [
    { loc: "/reviews", changefreq: "weekly", priority: "0.80" },
    { loc: "/erection_test", changefreq: "monthly", priority: "0.70" },
  ];

  const videoCasePages = [
    { loc: "/video_cases/microscopic-varicocelectomy/", changefreq: "monthly", priority: "0.80" },
    { loc: "/video_cases/laser-lithotripsy/", changefreq: "monthly", priority: "0.80" },
    { loc: "/video_cases/turbt/", changefreq: "monthly", priority: "0.80" },
    { loc: "/video_cases/penile-prosthesis/", changefreq: "monthly", priority: "0.80" },
  ];

  // Individual service detail pages (one per service)
  const servicePages = [
    { loc: "/services/varicocelectomy/", changefreq: "monthly", priority: "0.85" },
    { loc: "/services/laser_lithotripsy/", changefreq: "monthly", priority: "0.85" },
    { loc: "/services/turp/", changefreq: "monthly", priority: "0.85" },
    { loc: "/services/penile_prothesis/", changefreq: "monthly", priority: "0.85" },
    { loc: "/services/pcnl/", changefreq: "monthly", priority: "0.85" },
    { loc: "/services/turbt/", changefreq: "monthly", priority: "0.85" },
  ];

  const servicePagesXml = servicePages
    .map(
      (page) => `
  <url>
    <loc>${SITE_URL}${page.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`
    )
    .join("");

  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">

  <!-- Home Page -->
  <url>
    <loc>${SITE_URL}${staticPages[0].loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${staticPages[0].changefreq}</changefreq>
    <priority>${staticPages[0].priority}</priority>
  </url>

  <!-- Appointment Booking Page -->
  <url>
    <loc>${SITE_URL}${staticPages[1].loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${staticPages[1].changefreq}</changefreq>
    <priority>${staticPages[1].priority}</priority>
  </url>

  <!-- Services Page -->
  <url>
    <loc>${SITE_URL}${staticPages[2].loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${staticPages[2].changefreq}</changefreq>
    <priority>${staticPages[2].priority}</priority>
  </url>

  <!-- Service Detail Pages -->${servicePagesXml}

  <!-- Articles Listing Page -->
  <url>
    <loc>${SITE_URL}${staticPages[3].loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${staticPages[3].changefreq}</changefreq>
    <priority>${staticPages[3].priority}</priority>
  </url>

  <!-- Video Cases Page -->
  <url>
    <loc>${SITE_URL}${staticPages[4].loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${staticPages[4].changefreq}</changefreq>
    <priority>${staticPages[4].priority}</priority>
  </url>

  <!-- Article Pages -->`;

  for (const article of articles) {
    const articleDate =
      (article.dateModified || article.datePublished || today.split("T")[0]) +
      "T00:00:00+00:00";
    xml += `
  <url>
    <loc>${SITE_URL}/articles/article${article.id}</loc>
    <lastmod>${articleDate}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.80</priority>
  </url>`;
  }

  const videoCaseXml = videoCasePages.map((page) => `
  <url>
    <loc>${SITE_URL}${page.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`).join("");

  xml += `

  <!-- Video Case Detail Pages -->${videoCaseXml}

  <!-- Reviews Page -->
  <url>
    <loc>${SITE_URL}${trailingPages[0].loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${trailingPages[0].changefreq}</changefreq>
    <priority>${trailingPages[0].priority}</priority>
  </url>

  <!-- Erection Test Page -->
  <url>
    <loc>${SITE_URL}${trailingPages[1].loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${trailingPages[1].changefreq}</changefreq>
    <priority>${trailingPages[1].priority}</priority>
  </url>

</urlset>
`;

  return xml;
}

// ─── Main ───────────────────────────────────────────────────────────────────

function main() {
  console.log("🔨 Building articles...\n");

  const allArticles = loadArticles();
  const articles = allArticles.filter((a) => !RETIRED_ARTICLE_IDS.has(a.id));
  console.log(
    `   Found ${allArticles.length} article JSON files ` +
    `(${allArticles.length - articles.length} retired, not published).\n`
  );

  // 1. Generate HTML files
  for (const article of articles) {
    const filename = `article${article.id}.html`;
    const filepath = path.join(ARTICLES_DIR, filename);
    const html = generateArticleHtml(article);
    fs.writeFileSync(filepath, html, "utf-8");
    console.log(`   ✅ Generated ${filename}`);
  }

  // 2. Generate articles_meta.js
  const metaContent = generateArticlesMeta(articles);
  const metaPath = path.join(ARTICLES_DIR, "articles_meta.js");
  fs.writeFileSync(metaPath, metaContent, "utf-8");
  console.log(`   ✅ Generated articles_meta.js`);

  // 3. Generate sitemap.xml
  const sitemapContent = generateSitemap(articles);
  const sitemapPath = path.join(__dirname, "sitemap.xml");
  fs.writeFileSync(sitemapPath, sitemapContent, "utf-8");
  console.log(`   ✅ Generated sitemap.xml`);

  console.log(`\n🎉 Build complete! ${articles.length} articles processed.`);
}

main();
