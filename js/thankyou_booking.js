function isEnglish() {
  return document.documentElement.lang === "en";
}
function t(ar, en) { return isEnglish() ? en : ar; }

const monthsAr = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const monthsEn = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const daysAr = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const daysEn = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function pad(n) { return String(n).padStart(2, "0"); }

function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const day = t(daysAr[d.getDay()], daysEn[d.getDay()]);
  const month = t(monthsAr[d.getMonth()], monthsEn[d.getMonth()]);
  return `${day}، ${d.getDate()} ${month} ${d.getFullYear()}`;
}

function formatTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  let h = d.getHours();
  const period = h >= 12 ? t("م", "PM") : t("ص", "AM");
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${pad(h12)}:00 ${period}`;
}

function getBooking() {
  try {
    const raw = sessionStorage.getItem("kz_last_booking");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function showToast(msg) {
  const el = document.getElementById("ty-general-toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("is-visible");
  window.clearTimeout(showToast._t);
  showToast._t = window.setTimeout(() => el.classList.remove("is-visible"), 2500);
}

function render() {
  const b = getBooking();
  const ref = b?.ref ? `#${b.ref}` : "#KZ-000000";
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val || "—"; };

  set("ty-ref-code", ref);
  set("ty-date", b?.date ? formatDate(b.date) : t("سيتم التأكيد هاتفياً", "To be confirmed by phone"));
  set("ty-time", b?.slot || (b?.date ? formatTime(b.date) : "—"));
  set("ty-patient", b?.name || "—");
  set("ty-phone-display", b?.phone ? (isEnglish() ? `Mobile: ${b.phone}` : `موبايل: ${b.phone}`) : "");
  set("ty-type", b?.consultation || t("كشف بالعيادة (المعادي)", "Clinic visit (Maadi)"));
  set("ty-specialty", b?.specialty || "—");

  const wa = document.getElementById("ty-wa-confirm");
  if (wa) {
    const msg = isEnglish()
      ? `Hello Dr. Kareem Zaher clinic, I would like to confirm my booking request ${ref}${b?.name ? ` for ${b.name}` : ""}${b?.date ? ` on ${formatDate(b.date)}` : ""}${b?.slot ? ` at ${b.slot}` : ""}.`
      : `مرحباً عيادة د. كريم زاهر، أود تأكيد طلب الحجز ${ref}${b?.name ? ` باسم ${b.name}` : ""}${b?.date ? ` بتاريخ ${formatDate(b.date)}` : ""}${b?.slot ? ` الساعة ${b.slot}` : ""}.`;
    wa.href = `https://wa.me/201091966224?text=${encodeURIComponent(msg)}`;
  }
}

function bindCopy() {
  const btn = document.getElementById("ty-copy");
  const toast = document.getElementById("ty-copy-toast");
  if (!btn) return;
  btn.addEventListener("click", async () => {
    const ref = document.getElementById("ty-ref-code")?.textContent?.trim() || "";
    try {
      await navigator.clipboard.writeText(ref);
      if (toast) toast.textContent = t("تم نسخ رقم الطلب", "Reference copied");
    } catch {
      if (toast) toast.textContent = t("لم يتم النسخ، انسخ الرقم يدوياً", "Could not copy, please copy manually");
    }
    window.clearTimeout(bindCopy._t);
    bindCopy._t = window.setTimeout(() => { if (toast) toast.textContent = ""; }, 2200);
  });
}

function init() {
  if (!document.getElementById("thankyou-id")) return;
  render();
  bindCopy();
  const obs = new MutationObserver((mutations) => {
    for (const m of mutations) if (m.attributeName === "lang") render();
  });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
