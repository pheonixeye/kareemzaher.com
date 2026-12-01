import { url } from "./urls.js";

const WEBHOOK = "https://n8n.prkln.app/webhook/sms";
const DOC_ID = "e42e55de-c305-448a-8961-085a38357341";
const CLINIC_ID = "ca0d0cad-3947-4df8-992c-386aec701810";

const schedule = [
  { id: "0a569ca0-4199-4d33-9ead-79d928585bf1", weekday_en: "Saturday", weekday_ar: "السبت", intday: 6, start_hour: 19, end_hour: 22, available: true },
  { id: "85cc5b2c-0662-42f8-a8a1-02919066aeb6", weekday_en: "Tuesday", weekday_ar: "الثلاثاء", intday: 2, start_hour: 19, end_hour: 22, available: true },
  { id: "46b66fd9-22c6-44b4-9dd5-f8dbb299762d", weekday_en: "Wednesday", weekday_ar: "الاربعاء", intday: 3, start_hour: 19, end_hour: 22, available: true },
  { id: "615d5495-cf8c-4399-95f2-5104dd477df3", weekday_en: "Thursday", weekday_ar: "الخميس", intday: 4, start_hour: 19, end_hour: 22, available: true },
];

const specialties = {
  varicocele: { ar: "دوالي الخصية وتأخر الإنجاب", en: "Varicocele & male infertility" },
  ed: { ar: "ضعف الانتصاب ودعامات", en: "Erectile dysfunction & implants" },
  stones: { ar: "حصوات الكلى والحالب", en: "Kidney & ureteral stones" },
  prostate: { ar: "تضخم البروستاتا والتبول", en: "Prostate enlargement & urination" },
  uti: { ar: "التهابات المسالك البولية", en: "Urinary tract infections" },
  other: { ar: "أخرى / استشارة شاملة", en: "Other / general consultation" },
};

const consultationTypes = {
  clinic: { ar: "كشف بالعيادة (المعادي)", en: "Clinic visit (Maadi)" },
  // online: { ar: "استشارة أونلاين", en: "Online consultation" },
};

const monthsAr = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const monthsEn = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const daysAr = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const daysEn = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const state = {
  consultation: "clinic",
  specialty: "varicocele",
  selectedDate: null, // Date
  selectedSlot: null, // {label, startHour}
  dates: [],
};

function isEnglish() {
  return document.documentElement.lang === "en";
}

function t(ar, en) {
  return isEnglish() ? en : ar;
}

function pad(n) { return String(n).padStart(2, "0"); }

function formatSlot(hour) {
  const next = hour + 1;
  const fmt = (h) => {
    const h12 = h % 12 === 0 ? 12 : h % 12;
    const period = h >= 12 ? t("م", "PM") : t("ص", "AM");
    return `${pad(h12)}:00 ${period}`;
  };
  return `${fmt(hour)} - ${fmt(next > 24 ? next - 24 : next)}`;
}

function scheduleForDate(date) {
  return schedule.find((s) => s.intday === date.getDay() && s.available);
}

function buildDates(count = 14) {
  const dates = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  for (let i = 0; i < 60 && dates.length < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const sch = scheduleForDate(d);
    if (sch) dates.push({ date: d, schedule: sch });
  }
  return dates;
}

function renderDates() {
  const list = document.getElementById("ap-date-list");
  const monthLabel = document.getElementById("ap-month-label");
  if (!list) return;
  state.dates = buildDates(12);
  if (!state.selectedDate && state.dates.length) state.selectedDate = state.dates[0].date;
  const ref = state.selectedDate || state.dates[0]?.date || new Date();
  monthLabel.textContent = `${t(monthsAr[ref.getMonth()], monthsEn[ref.getMonth()])} ${ref.getFullYear()}`;

  list.innerHTML = state.dates.map(({ date }) => {
    const selected = state.selectedDate && sameDay(date, state.selectedDate);
    const dayName = t(daysAr[date.getDay()], daysEn[date.getDay()]);
    return `<button type="button" class="ap-date ${selected ? "is-selected" : ""}" data-date="${date.toISOString()}">
      <span class="ap-date-day">${dayName}</span>
      <span class="ap-date-num">${date.getDate()}</span>
      <span class="ap-date-status">${t("متاح", "Available")}</span>
    </button>`;
  }).join("");

  list.querySelectorAll(".ap-date").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedDate = new Date(btn.dataset.date);
      state.selectedSlot = null;
      renderDates();
      renderSlots();
      updateStepper();
    });
  });
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function renderSlots() {
  const wrap = document.getElementById("ap-time-slots");
  if (!wrap) return;
  const sch = state.selectedDate ? scheduleForDate(state.selectedDate) : null;
  if (!sch) { wrap.innerHTML = `<div class="ap-slots-label">${t("لا توجد مواعيد متاحة لهذا اليوم", "No slots available for this day")}</div>`; return; }
  const slots = [];
  for (let h = sch.start_hour; h < sch.end_hour; h++) slots.push(h);
  if (!state.selectedSlot && slots.length) state.selectedSlot = { startHour: slots[0], label: formatSlot(slots[0]) };

  wrap.innerHTML = slots.map((h) => {
    const label = formatSlot(h);
    const selected = state.selectedSlot && state.selectedSlot.startHour === h;
    return `<button type="button" class="ap-slot ${selected ? "is-selected" : ""}" data-hour="${h}">
      <span class="material-symbols-outlined">schedule</span><span>${label}</span>
    </button>`;
  }).join("");

  wrap.querySelectorAll(".ap-slot").forEach((btn) => {
    btn.addEventListener("click", () => {
      const h = Number(btn.dataset.hour);
      state.selectedSlot = { startHour: h, label: formatSlot(h) };
      renderSlots();
      updateStepper();
    });
  });
}

function bindConsultationTypes() {
  document.querySelectorAll("[data-consultation]").forEach((card) => {
    card.addEventListener("click", () => {
      state.consultation = card.dataset.consultation;
      document.querySelectorAll("[data-consultation]").forEach((c) => c.classList.toggle("is-selected", c === card));
    });
  });
}

function bindSpecialties() {
  document.querySelectorAll("[data-specialty]").forEach((chip) => {
    chip.addEventListener("click", () => {
      state.specialty = chip.dataset.specialty;
      document.querySelectorAll("[data-specialty]").forEach((c) => {
        const sel = c === chip;
        c.classList.toggle("is-selected", sel);
        const icon = c.querySelector(".material-symbols-outlined");
        if (icon) icon.textContent = sel ? "check_circle" : "radio_button_unchecked";
      });
    });
  });
}

function updateStepper() {
  const hasDate = !!(state.selectedDate && state.selectedSlot);
  const name = document.getElementById("ap-name")?.value.trim();
  const phone = document.getElementById("ap-phone")?.value.trim();
  const hasForm = !!(name && phone);
  setStepState(1, true, hasDate || hasForm);
  setStepState(2, hasDate, hasForm);
  setStepState(3, hasForm, false);
  const line1 = document.querySelector('[data-step-line="1"]');
  const line2 = document.querySelector('[data-step-line="2"]');
  line1?.classList.toggle("is-done", hasDate || hasForm);
  line2?.classList.toggle("is-done", hasForm);
}

function setStepState(n, active, done) {
  const el = document.querySelector(`[data-step-indicator="${n}"]`);
  if (!el) return;
  el.classList.toggle("is-active", active && !done);
  el.classList.toggle("is-done", !!done);
}

function showError(msg) {
  const el = document.getElementById("ap-error");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("is-visible");
}

function clearError() {
  const el = document.getElementById("ap-error");
  if (!el) return;
  el.textContent = "";
  el.classList.remove("is-visible");
}

function validate() {
  const name = document.getElementById("ap-name").value.trim();
  const phone = document.getElementById("ap-phone").value.trim();
  const privacy = document.getElementById("ap-privacy").checked;
  const phoneOk = /^[0-9]{11}$/.test(phone);
  if (!name) return { ok: false, msg: t("برجاء إدخال الاسم.", "Please enter your name.") };
  if (!phoneOk) return { ok: false, msg: t("برجاء إدخال رقم موبايل صحيح (11 رقم).", "Please enter a valid 11-digit mobile number.") };
  if (!state.selectedDate || !state.selectedSlot) return { ok: false, msg: t("برجاء اختيار يوم ووقت للحجز.", "Please select a date and time.") };
  if (!privacy) return { ok: false, msg: t("برجاء الموافقة على التواصل لتأكيد الموعد.", "Please agree to be contacted to confirm the appointment.") };
  return { ok: true, name, phone };
}

function buildPayload(name, phone) {
  const sch = scheduleForDate(state.selectedDate);
  const date = new Date(state.selectedDate);
  date.setHours(state.selectedSlot.startHour, 0, 0, 0);
  return {
    doc_id: DOC_ID,
    clinic_id: CLINIC_ID,
    schedule_id: sch?.id,
    name,
    phone,
    date: date.toISOString(),
    consultation_type: consultationTypes[state.consultation]?.en || state.consultation,
    complaint: specialties[state.specialty]?.en || state.specialty,
    notes: document.getElementById("ap-notes")?.value.trim() || "",
    source: "website-v2",
  };
}

function saveThankYou(payload) {
  const summary = {
    ref: `KZ-${Date.now().toString().slice(-6)}`,
    name: payload.name,
    phone: payload.phone,
    date: payload.date,
    slot: state.selectedSlot?.label || "",
    consultation: isEnglish() ? consultationTypes[state.consultation]?.en : consultationTypes[state.consultation]?.ar,
    specialty: isEnglish() ? specialties[state.specialty]?.en : specialties[state.specialty]?.ar,
    createdAt: new Date().toISOString(),
  };
  try { sessionStorage.setItem("kz_last_booking", JSON.stringify(summary)); } catch {}
  return summary;
}

async function submitBooking() {
  clearError();
  const v = validate();
  if (!v.ok) { showError(v.msg); return; }
  const btn = document.getElementById("ap-submit");
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="material-symbols-outlined">hourglass_top</span><span>${t("جاري الإرسال...", "Sending...")}</span>`;

  const payload = buildPayload(v.name, v.phone);
  saveThankYou(payload);

  try {
    await fetch(WEBHOOK, {
      method: "POST",
      headers: { "accept": "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    // Keep UX moving; request may be blocked by CORS in local dev but webhook is fire-and-forget in prod.
    console.warn("Booking webhook failed", e);
  }

  window.location.href = `${url}/thankyou.html`;
  // Restore in case navigation is blocked
  setTimeout(() => { btn.disabled = false; btn.innerHTML = original; }, 3000);
}

function bindForm() {
  document.getElementById("ap-submit")?.addEventListener("click", submitBooking);
  ["ap-name", "ap-phone", "ap-notes", "ap-privacy"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const evt = el.type === "checkbox" ? "change" : "input";
    el.addEventListener(evt, () => { clearError(); updateStepper(); });
  });
}

function syncPlaceholders() {
  const notes = document.getElementById("ap-notes");
  if (notes) notes.placeholder = t("اشرح بإيجاز ما تعاني منه...", "Briefly describe your symptoms or concern...");
  const name = document.getElementById("ap-name");
  if (name) name.placeholder = t("الاسم بالكامل", "Full name");
}

function init() {
  if (!document.getElementById("appointments-id")) return;
  bindConsultationTypes();
  bindSpecialties();
  bindForm();
  renderDates();
  renderSlots();
  updateStepper();
  syncPlaceholders();

  const obs = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.attributeName === "lang") {
        renderDates(); renderSlots(); syncPlaceholders(); updateStepper();
      }
    }
  });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
