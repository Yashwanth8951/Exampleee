// HostelCare - hostel complaint portal
// Data is saved in the browser (localStorage), so no server is needed.

const STORAGE_KEY = "hostelcare_complaints";
const ADMIN_PASSWORD = "warden123"; // demo only. Use a real backend for real use.

const $ = (id) => document.getElementById(id);

let complaints = load();
let isAdmin = false;

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch (e) {
    return [];
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(complaints));
  } catch (e) {
    alert("Could not save. Check that your browser allows site storage.");
  }
}

// Escape text so user input can never run as HTML
function esc(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function newId() {
  const next = complaints.length ? Math.max(...complaints.map((c) => c.num)) + 1 : 1;
  return next;
}

function formatId(num) {
  return "HC-" + String(num).padStart(4, "0");
}

function formatDate(iso) {
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function statusClass(s) {
  return s === "Pending" ? "pending" : s === "In Progress" ? "progress" : "resolved";
}

/* ---------- Stats ---------- */
function renderStats() {
  $("statTotal").textContent = complaints.length;
  $("statPending").textContent = complaints.filter((c) => c.status === "Pending").length;
  $("statProgress").textContent = complaints.filter((c) => c.status === "In Progress").length;
  $("statResolved").textContent = complaints.filter((c) => c.status === "Resolved").length;
}

/* ---------- Submit complaint ---------- */
$("complaintForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const data = {
    name: $("name").value.trim(),
    roll: $("roll").value.trim().toUpperCase(),
    block: $("block").value,
    room: $("room").value.trim(),
    category: $("category").value,
    priority: $("priority").value,
    description: $("description").value.trim(),
  };

  const missing = Object.entries(data).filter(([, v]) => !v).map(([k]) => k);
  const err = $("formError");
  if (missing.length) {
    err.textContent = "Please fill in all fields before submitting.";
    err.hidden = false;
    return;
  }
  if (data.description.length < 10) {
    err.textContent = "Please describe the problem in at least 10 characters.";
    err.hidden = false;
    return;
  }
  err.hidden = true;

  const complaint = {
    num: newId(),
    ...data,
    status: "Pending",
    remark: "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  complaints.unshift(complaint);
  save();

  const box = $("successBox");
  box.innerHTML =
    "<strong>Complaint submitted</strong><br>" +
    'Your complaint ID is <span class="cid">' + formatId(complaint.num) + "</span><br>" +
    "Use this ID or your roll number in Track Your Complaints to see updates.";
  box.hidden = false;

  $("complaintForm").reset();
  $("priority").value = "Medium";
  renderAll();
});

/* ---------- Complaint card ---------- */
function cardHTML(c, adminMode) {
  const sc = statusClass(c.status);
  let html =
    '<article class="item s-' + sc + '">' +
    '<div class="item-head"><h3>' + esc(c.category) + "</h3>" +
    '<div class="badges"><span class="badge b-' + c.priority.toLowerCase() + '">' + esc(c.priority) + " priority</span>" +
    '<span class="badge b-' + sc + '">' + esc(c.status) + "</span></div></div>" +
    '<p class="meta"><span class="item-id">' + formatId(c.num) + "</span> · " +
    esc(c.name) + " (" + esc(c.roll) + ") · " + esc(c.block) + ", Room " + esc(c.room) +
    " · " + formatDate(c.createdAt) + "</p>" +
    '<p class="desc">' + esc(c.description) + "</p>";

  if (c.remark) {
    html += '<div class="remark"><strong>Warden remark:</strong> ' + esc(c.remark) + "</div>";
  }

  if (adminMode) {
    html +=
      '<div class="actions" data-id="' + c.num + '">' +
      '<select class="st-select" aria-label="Change status">' +
      ["Pending", "In Progress", "Resolved"].map((s) =>
        "<option" + (s === c.status ? " selected" : "") + ">" + s + "</option>").join("") +
      "</select>" +
      '<input type="text" class="remark-input" placeholder="Add a remark for the student" value="' + esc(c.remark).replace(/"/g, "&quot;") + '">' +
      '<button class="btn btn-primary btn-small save-btn">Save update</button>' +
      '<button class="btn btn-outline btn-small del-btn">Delete</button>' +
      "</div>";
  }
  return html + "</article>";
}

/* ---------- Track ---------- */
function renderTrack() {
  const q = $("trackInput").value.trim().toUpperCase();
  const out = $("trackResults");
  if (!q) {
    out.innerHTML = '<div class="empty">Enter your roll number or complaint ID to see your complaints.</div>';
    return;
  }
  const found = complaints.filter((c) => c.roll === q || formatId(c.num) === q);
  out.innerHTML = found.length
    ? found.map((c) => cardHTML(c, false)).join("")
    : '<div class="empty">No complaints found for "' + esc(q) + '". Check the roll number or ID and try again.</div>';
}
$("trackBtn").addEventListener("click", renderTrack);
$("trackInput").addEventListener("keydown", (e) => { if (e.key === "Enter") renderTrack(); });

/* ---------- Warden dashboard ---------- */
function fillCategoryFilter() {
  const sel = $("filterCategory");
  const cats = [...document.querySelectorAll("#category option")].map((o) => o.textContent).filter((t) => !t.startsWith("Select"));
  sel.innerHTML = '<option value="">All Issues</option>' + cats.map((c) => "<option>" + esc(c) + "</option>").join("");
}

function renderAdmin() {
  if (!isAdmin) return;
  const st = $("filterStatus").value;
  const cat = $("filterCategory").value;
  const text = $("filterSearch").value.trim().toLowerCase();

  const rows = complaints.filter((c) => {
    if (st && c.status !== st) return false;
    if (cat && c.category !== cat) return false;
    if (text) {
      const hay = (c.name + c.roll + c.room + c.block + c.description + formatId(c.num)).toLowerCase();
      if (!hay.includes(text)) return false;
    }
    return true;
  });

  $("adminList").innerHTML = rows.length
    ? rows.map((c) => cardHTML(c, true)).join("")
    : '<div class="empty">No complaints match these filters.</div>';
}

$("adminList").addEventListener("click", (e) => {
  const wrap = e.target.closest(".actions");
  if (!wrap) return;
  const c = complaints.find((x) => x.num === Number(wrap.dataset.id));
  if (!c) return;

  if (e.target.classList.contains("save-btn")) {
    c.status = wrap.querySelector(".st-select").value;
    c.remark = wrap.querySelector(".remark-input").value.trim();
    c.updatedAt = new Date().toISOString();
    save();
    renderAll();
  }
  if (e.target.classList.contains("del-btn")) {
    if (confirm("Delete complaint " + formatId(c.num) + "? This cannot be undone.")) {
      complaints = complaints.filter((x) => x.num !== c.num);
      save();
      renderAll();
    }
  }
});

["filterStatus", "filterCategory"].forEach((id) => $(id).addEventListener("change", renderAdmin));
$("filterSearch").addEventListener("input", renderAdmin);

function setAdmin(on) {
  isAdmin = on;
  $("loginBox").hidden = on;
  $("adminPanel").hidden = !on;
  try { sessionStorage.setItem("hostelcare_admin", on ? "1" : ""); } catch (e) {}
  renderAdmin();
}

$("loginBtn").addEventListener("click", () => {
  if ($("adminPass").value === ADMIN_PASSWORD) {
    $("loginError").hidden = true;
    $("adminPass").value = "";
    setAdmin(true);
  } else {
    $("loginError").hidden = false;
  }
});
$("adminPass").addEventListener("keydown", (e) => { if (e.key === "Enter") $("loginBtn").click(); });
$("logoutBtn").addEventListener("click", () => setAdmin(false));

/* ---------- Init ---------- */
function renderAll() {
  renderStats();
  renderTrack();
  renderAdmin();
}

$("year").textContent = new Date().getFullYear();
fillCategoryFilter();
try { if (sessionStorage.getItem("hostelcare_admin") === "1") setAdmin(true); } catch (e) {}
renderAll();
