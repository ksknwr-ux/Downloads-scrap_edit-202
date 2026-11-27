const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");
const backTop = document.getElementById("backTop");

menuToggle.addEventListener("click", () => {
  const isOpen = mainNav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

mainNav.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  });
});

window.addEventListener("scroll", () => {
  backTop.classList.toggle("show", window.scrollY > 450);
});

backTop.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

document.getElementById("year").textContent = new Date().getFullYear();

// ظهور العناصر بسلاسة عند الوصول إليها
const revealItems = document.querySelectorAll(
  ".feature-card, .service-card, .step, .review-panel, .faq-list details"
);
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealItems.forEach(item => {
    item.classList.add("reveal");
    observer.observe(item);
  });
}


// نظام التقييمات المشترك عبر Supabase
const reviewForm = document.getElementById("reviewForm");
const reviewsList = document.getElementById("reviewsList");
const reviewFeedback = document.getElementById("reviewFeedback");
const adminToggle = document.getElementById("adminToggle");
const adminPanel = document.getElementById("adminPanel");
const adminLoginForm = document.getElementById("adminLoginForm");
const adminFeedback = document.getElementById("adminFeedback");
const adminTools = document.getElementById("adminTools");
const pendingReviews = document.getElementById("pendingReviews");
const supabaseConfig = window.SCRAP_SUPABASE_CONFIG || {};
const supabaseReady = window.supabase && supabaseConfig.url && supabaseConfig.anonKey &&
  !supabaseConfig.url.includes("YOUR-PROJECT") && !supabaseConfig.anonKey.includes("YOUR-ANON");
const reviewClient = supabaseReady
  ? window.supabase.createClient(supabaseConfig.url, supabaseConfig.anonKey)
  : null;

function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));
}
function starsText(n) {
  const rating = Math.max(0, Math.min(5, Number(n) || 0));
  return "★".repeat(rating) + "☆".repeat(5-rating);
}
function showReviewMessage(el, msg, error=false) {
  if (!el) return;
  el.textContent = msg;
  el.style.color = error ? "#a33b3b" : "#737b84";
}
function renderPublicReviews(rows) {
  const average = rows.length ? rows.reduce((sum,r)=>sum+Number(r.rating),0)/rows.length : 0;
  document.getElementById("reviewsAverage").textContent = rows.length ? average.toFixed(1) : "—";
  document.getElementById("reviewsAverageStars").textContent = rows.length ? starsText(Math.round(average)) : "☆☆☆☆☆";
  document.getElementById("reviewsCount").textContent = rows.length ? `${rows.length} تقييم منشور` : "لا توجد تقييمات منشورة بعد";
  if (!rows.length) {
    reviewsList.innerHTML = '<p class="reviews-empty">كن أول من يشارك تجربته معنا.</p>';
    return;
  }
  reviewsList.innerHTML = rows.map(r => `
    <article class="review-card">
      <div class="review-card-head">
        <h4>${safeText(r.name)}</h4>
        <time>${r.created_at ? new Date(r.created_at).toLocaleDateString("ar-SA") : ""}</time>
      </div>
      <div class="review-card-stars" aria-label="التقييم ${Number(r.rating)} من 5">${starsText(r.rating)}</div>
      <p>${safeText(r.comment)}</p>
    </article>`).join("");
}
async function loadPublicReviews() {
  if (!reviewClient) {
    reviewsList.innerHTML = '<p class="reviews-empty">نظام التقييمات جاهز، ويتبقى ربط قاعدة البيانات السحابية حتى تظهر التقييمات لكل الزوار.</p>';
    showReviewMessage(reviewFeedback, "أكمل إعداد Supabase حسب ملف تعليمات التفعيل داخل المجلد.", true);
    return;
  }
  const {data,error} = await reviewClient.from("customer_reviews")
    .select("id,name,rating,comment,created_at")
    .eq("status","approved").order("created_at",{ascending:false});
  if (error) {
    reviewsList.innerHTML = '<p class="reviews-empty">تعذر تحميل التقييمات حالياً. تأكد من إعداد قاعدة البيانات.</p>';
    console.error(error);
    return;
  }
  renderPublicReviews(data || []);
}
if (reviewForm) {
  reviewForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!reviewClient) {
      showReviewMessage(reviewFeedback, "يلزم إعداد قاعدة البيانات السحابية أولاً حتى يُحفظ التقييم ويظهر لجميع الزوار.", true);
      return;
    }
    const submit = document.getElementById("reviewSubmit");
    const name = document.getElementById("reviewName").value.trim();
    const rating = Number(document.getElementById("reviewRating").value);
    const comment = document.getElementById("reviewComment").value.trim();
    if (!name || !comment || rating < 1 || rating > 5) return;
    submit.disabled = true;
    submit.textContent = "جارٍ الإرسال...";
    const {error} = await reviewClient.from("customer_reviews").insert({
      name, rating, comment, status:"pending"
    });
    submit.disabled = false;
    submit.textContent = "إرسال التقييم";
    if (error) {
      console.error(error);
      showReviewMessage(reviewFeedback, "لم نتمكن من إرسال التقييم. حاول مرة أخرى.", true);
      return;
    }
    reviewForm.reset();
    showReviewMessage(reviewFeedback, "شكراً لك! وصل تقييمك وسيظهر بعد موافقة الإدارة.");
  });
}
if (adminToggle) {
  adminToggle.addEventListener("click", () => {
    adminPanel.hidden = !adminPanel.hidden;
  });
}
async function refreshAdminReviews() {
  const {data,error} = await reviewClient.from("customer_reviews")
    .select("id,name,rating,comment,created_at,status")
    .order("created_at",{ascending:false});
  if (error) {
    showReviewMessage(adminFeedback, "تعذر جلب التقييمات. راجع صلاحيات قاعدة البيانات.", true);
    return;
  }
  const pending = (data || []).filter(r => r.status === "pending");
  pendingReviews.innerHTML = pending.length ? pending.map(r => `
    <article class="admin-review">
      <strong>${safeText(r.name)} — ${starsText(r.rating)}</strong>
      <p>${safeText(r.comment)}</p>
      <div class="admin-review-actions">
        <button class="admin-approve" data-review-action="approve" data-id="${safeText(r.id)}">موافقة ونشر</button>
        <button class="admin-delete" data-review-action="delete" data-id="${safeText(r.id)}">حذف</button>
      </div>
    </article>`).join("") : '<p class="reviews-empty">لا توجد تقييمات بانتظار الموافقة.</p>';
  adminTools.querySelector(".admin-tools-head strong").textContent =
    `التقييمات بانتظار الموافقة (${pending.length})`;
}
if (adminLoginForm) {
  adminLoginForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!reviewClient) {
      showReviewMessage(adminFeedback, "أكمل إعداد Supabase أولاً.", true);
      return;
    }
    const email = document.getElementById("adminEmail").value.trim();
    const password = document.getElementById("adminPassword").value;
    const {error} = await reviewClient.auth.signInWithPassword({email,password});
    if (error) {
      showReviewMessage(adminFeedback, "بيانات الدخول غير صحيحة أو حساب الإدارة غير مُعد.", true);
      return;
    }
    adminLoginForm.hidden = true;
    adminTools.hidden = false;
    await refreshAdminReviews();
  });
}
if (pendingReviews) {
  pendingReviews.addEventListener("click", async event => {
    const button = event.target.closest("button[data-review-action]");
    if (!button || !reviewClient) return;
    const id = button.dataset.id;
    const action = button.dataset.reviewAction;
    let result;
    if (action === "approve") {
      result = await reviewClient.from("customer_reviews").update({status:"approved"}).eq("id",id);
    } else if (action === "delete") {
      if (!confirm("هل تريد حذف هذا التقييم نهائياً؟")) return;
      result = await reviewClient.from("customer_reviews").delete().eq("id",id);
    }
    if (result?.error) {
      alert("لم تتم العملية. تحقق من صلاحيات الإدارة.");
      return;
    }
    await refreshAdminReviews();
    await loadPublicReviews();
  });
}
const adminLogout = document.getElementById("adminLogout");
if (adminLogout) {
  adminLogout.addEventListener("click", async () => {
    await reviewClient.auth.signOut();
    adminTools.hidden = true;
    adminLoginForm.hidden = false;
    adminLoginForm.reset();
    showReviewMessage(adminFeedback, "تم تسجيل الخروج.");
  });
}
loadPublicReviews();
