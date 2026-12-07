const pages = ["dashboard", "assignments", "study", "attendance", "grades", "reminders"];
const pageDetails = {
  dashboard: ["Your learning, at a glance", "A clear view of what’s coming up and how you’re progressing."],
  assignments: ["Assignments", "Keep track of coursework and the deadlines that matter."],
  study: ["Study log", "Record focused study time and build a routine that works for you."],
  attendance: ["Attendance", "Keep a personal record of your classes."],
  grades: ["Grades", "Track scores and see your average across recorded assessments."],
  reminders: ["Reminders", "Add a nudge for a deadline, study session, or anything else."]
};

function emptyData() {
  return { assignments: [], study: [], attendance: [], grades: [], reminders: [] };
}

let data = emptyData();
let activePage = "dashboard";
let supabaseClient;
let currentUser;
let recordsLoaded = false;
let sessionRevision = 0;
let toastTimeout;
let notifiedReminderIds = new Set();
let notificationStorageKey;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function formatDate(value, options) {
  if (!value) return "No date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return date.toLocaleDateString(undefined, options || { month: "short", day: "numeric", year: "numeric" });
}

function formatDateTime(value) {
  if (!value) return "No date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 4500);
}

function showAuth(mode, message, isError) {
  const isSignup = mode === "signup";
  const screen = document.getElementById("auth-screen");
  document.getElementById("app-shell").hidden = true;
  screen.hidden = false;
  screen.innerHTML = `<section class="auth-card">
    <div class="auth-brand"><span class="brand-mark">S</span><span>StudyTrack</span></div>
    <p class="eyebrow">YOUR PRIVATE STUDENT SPACE</p>
    <h1>${isSignup ? "Create your account" : "Welcome back"}</h1>
    <p class="auth-description">${isSignup ? "Create an account to save your records securely and access them on your devices." : "Sign in to view your assignments, study log, attendance, grades, and reminders."}</p>
    <p class="auth-message ${isError ? "error" : ""}" role="status">${message ? escapeHtml(message) : ""}</p>
    <div class="oauth-options" aria-label="Continue with a social account">
      <button class="oauth-button" type="button" data-oauth-provider="google">
        <svg class="provider-icon google-icon" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.42 38.05 46.98 31.9 46.98 24.55z"/><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.14 1.44-4.89 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
        Continue with Google
      </button>
      <button class="oauth-button" type="button" data-oauth-provider="github">
        <svg class="provider-icon github-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.56.1.76-.24.76-.54v-2.08c-3.1.67-3.76-1.32-3.76-1.32-.5-1.3-1.24-1.65-1.24-1.65-1.01-.69.08-.68.08-.68 1.12.08 1.71 1.15 1.71 1.15 1 .1.76 2.3 2.95 1.73.1-.72.4-1.2.72-1.48-2.47-.28-5.06-1.24-5.06-5.5 0-1.22.44-2.22 1.15-3-.12-.28-.5-1.42.1-2.95 0 0 .94-.3 3.05 1.15a10.6 10.6 0 0 1 5.55 0c2.12-1.44 3.05-1.15 3.05-1.15.6 1.53.22 2.67.11 2.95.71.78 1.14 1.78 1.14 3 0 4.27-2.59 5.21-5.07 5.49.4.35.76 1.02.76 2.06v3.08c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9z"/></svg>
        Continue with GitHub
      </button>
    </div>
    <div class="auth-divider"><span>or continue with email</span></div>
    <form class="auth-form" data-auth-form="${isSignup ? "signup" : "signin"}">
      <label class="field">Email address<input name="email" type="email" autocomplete="email" maxlength="254" required></label>
      <label class="field">Password<input name="password" type="password" autocomplete="${isSignup ? "new-password" : "current-password"}" minlength="8" required></label>
      <button class="primary-button" type="submit">${isSignup ? "Create account" : "Sign in"}</button>
    </form>
    <p class="auth-switch">${isSignup ? "Already have an account?" : "New to StudyTrack?"}
      <button type="button" data-auth-mode="${isSignup ? "signin" : "signup"}">${isSignup ? "Sign in" : "Create account"}</button>
    </p>
    <p class="auth-privacy">Your academic records are private to your account. Use an account you control and a strong, unique password.</p>
  </section>`;
}

function showLoading(message) {
  const screen = document.getElementById("auth-screen");
  document.getElementById("app-shell").hidden = true;
  screen.hidden = false;
  screen.innerHTML = `<section class="auth-card"><div class="auth-brand"><span class="brand-mark">S</span><span>StudyTrack</span></div><p class="auth-description">${escapeHtml(message)}</p></section>`;
}

function showSetupError(message) {
  const screen = document.getElementById("auth-screen");
  document.getElementById("app-shell").hidden = true;
  screen.hidden = false;
  screen.innerHTML = `<section class="auth-card auth-setup">
    <div class="auth-brand"><span class="brand-mark">S</span><span>StudyTrack setup</span></div>
    <h1>Connect the student database</h1>
    <p class="auth-description">${escapeHtml(message)}</p>
    <p class="auth-description">Add your Supabase project URL and publishable key to <code>supabase-config.js</code>, then reload this page. Never put a service-role key in the website.</p>
  </section>`;
}

function showLoadError(message) {
  const screen = document.getElementById("auth-screen");
  document.getElementById("app-shell").hidden = true;
  screen.hidden = false;
  screen.innerHTML = `<section class="auth-card">
    <div class="auth-brand"><span class="brand-mark">S</span><span>StudyTrack</span></div>
    <h1>Could not load your records</h1>
    <p class="auth-description">${escapeHtml(message)}</p>
    <div class="auth-error-actions"><button class="primary-button" type="button" data-retry-load>Try again</button><button class="secondary-button" type="button" data-auth-signout>Sign out</button></div>
  </section>`;
}

function localDateString(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function getStats() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = data.assignments.filter((item) => item.status !== "Done" && new Date(`${item.dueDate}T00:00:00`) >= today).length;
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const studyMinutes = data.study.reduce((total, item) => {
    const date = new Date(`${item.date}T00:00:00`);
    return date >= startOfWeek && date <= today ? total + Number(item.minutes || 0) : total;
  }, 0);
  const attendanceRecords = data.attendance.filter((item) => item.date <= localDateString(today));
  const attendanceRate = attendanceRecords.length
    ? Math.round((attendanceRecords.filter((item) => item.status === "Present" || item.status === "Late").length / attendanceRecords.length) * 100)
    : null;
  const gradeItems = data.grades.filter((item) => Number(item.maxScore) > 0);
  const gradeAverage = gradeItems.length
    ? Math.round(gradeItems.reduce((total, item) => total + Number(item.score), 0)
      / gradeItems.reduce((total, item) => total + Number(item.maxScore), 0) * 100)
    : null;
  return { upcoming, studyMinutes, attendanceRate, gradeAverage };
}

function statCard(label, value, foot, icon, color) {
  return `<article class="stat-card">
    <div class="stat-top"><span>${label}</span><span class="stat-icon ${color}" aria-hidden="true">${icon}</span></div>
    <div class="stat-value">${value}</div><div class="stat-foot">${foot}</div>
  </article>`;
}

function dashboardMarkup() {
  const stats = getStats();
  const assignments = data.assignments
    .filter((item) => item.status !== "Done")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4);
  const reminders = data.reminders
    .slice()
    .sort((a, b) => a.dateTime.localeCompare(b.dateTime))
    .slice(0, 4);
  const assignmentRows = assignments.length ? assignments.map((item) => {
    const overdue = new Date(`${item.dueDate}T23:59:59`) < new Date();
    return `<div class="assignment-row">
      <div class="assignment-info"><span class="row-marker ${overdue ? "overdue" : ""}"></span>
        <div><p class="row-title">${escapeHtml(item.title)}</p><p class="row-caption">${escapeHtml(item.subject)}</p></div>
      </div><span class="due-date">${overdue ? "Overdue · " : "Due "}${formatDate(item.dueDate, { month: "short", day: "numeric" })}</span>
    </div>`;
  }).join("") : `<div class="empty-state"><strong>Nothing due yet</strong>Add an assignment to keep upcoming work in view.</div>`;
  const reminderRows = reminders.length ? reminders.map((item) => `
    <div class="reminder-row"><span class="reminder-dot"></span>
      <div><p class="reminder-text">${escapeHtml(item.title)}</p><p class="reminder-time">${formatDateTime(item.dateTime)}</p></div>
    </div>`).join("") : `<div class="empty-state"><strong>No reminders yet</strong>Add a reminder when you need a nudge.</div>`;
  return `<div class="page-heading"><div><p class="eyebrow">STUDENT OVERVIEW</p><h1>Welcome back</h1><p class="subtitle">Small steps today make a big difference tomorrow.</p></div>
    <button class="primary-button" type="button" data-open-form="assignments">＋ Add assignment</button></div>
    <div class="stats-grid">
      ${statCard("Upcoming work", stats.upcoming, "Open assignments with a future due date", "▤", "purple")}
      ${statCard("Study this week", `${Math.floor(stats.studyMinutes / 60)}h ${stats.studyMinutes % 60}m`, "Time logged since Monday", "◷", "green")}
      ${statCard("Attendance", stats.attendanceRate === null ? "—" : `${stats.attendanceRate}%`, "Present or late records", "✓", "orange")}
      ${statCard("Grade average", stats.gradeAverage === null ? "—" : `${stats.gradeAverage}%`, "Points-weighted assessment average", "▥", "pink")}
    </div>
    <div class="content-grid">
      <section class="panel"><div class="panel-heading"><h2>Upcoming assignments</h2><button class="text-button" type="button" data-page-link="assignments">View all</button></div>${assignmentRows}</section>
      <section class="panel"><div class="panel-heading"><h2>Next reminders</h2><button class="text-button" type="button" data-page-link="reminders">View all</button></div>${reminderRows}</section>
    </div>`;
}

const forms = {
  assignments: `<form class="form-card" data-form="assignments">
    <h2>New assignment</h2><div class="form-grid">
      <label class="field">Assignment title<input name="title" maxlength="80" required placeholder="e.g. Biology lab report"></label>
      <label class="field">Subject or course<input name="subject" maxlength="50" required placeholder="e.g. Biology"></label>
      <label class="field">Due date<input name="dueDate" type="date" required></label>
      <label class="field">Status<select name="status"><option>Not started</option><option>In progress</option><option>Done</option></select></label>
    </div><div class="form-actions"><button class="primary-button" type="submit">Save assignment</button></div>
  </form>`,
  study: `<form class="form-card" data-form="study">
    <h2>Log a study session</h2><div class="form-grid">
      <label class="field">Subject or course<input name="subject" maxlength="50" required placeholder="e.g. Chemistry"></label>
      <label class="field">Date<input name="date" type="date" required></label>
      <label class="field">Time spent (minutes)<input name="minutes" type="number" min="1" max="1440" step="1" required placeholder="45"></label>
    </div><div class="form-actions"><button class="primary-button" type="submit">Save session</button></div>
  </form>`,
  attendance: `<form class="form-card" data-form="attendance">
    <h2>Record attendance</h2><div class="form-grid">
      <label class="field">Class or course<input name="subject" maxlength="50" required placeholder="e.g. World history"></label>
      <label class="field">Date<input name="date" type="date" required></label>
      <label class="field">Status<select name="status"><option>Present</option><option>Late</option><option>Absent</option></select></label>
    </div><div class="form-actions"><button class="primary-button" type="submit">Save record</button></div>
  </form>`,
  grades: `<form class="form-card" data-form="grades">
    <h2>Record an assessment</h2><div class="form-grid">
      <label class="field">Assessment<input name="title" maxlength="80" required placeholder="e.g. Unit 2 quiz"></label>
      <label class="field">Subject or course<input name="subject" maxlength="50" required placeholder="e.g. Mathematics"></label>
      <label class="field">Score earned<input name="score" type="number" min="0" step="any" required placeholder="18"></label>
      <label class="field">Maximum score<input name="maxScore" type="number" min="0.01" step="any" required placeholder="20"></label>
      <label class="field">Date<input name="date" type="date" required></label>
    </div><div class="form-actions"><button class="primary-button" type="submit">Save grade</button></div>
  </form>`,
  reminders: `<form class="form-card" data-form="reminders">
    <h2>Create a reminder</h2><div class="form-grid">
      <label class="field full">What do you need to remember?<input name="title" maxlength="80" required placeholder="e.g. Review chemistry notes"></label>
      <label class="field">Date and time<input name="dateTime" type="datetime-local" required></label>
    </div><div class="form-actions"><button class="primary-button" type="submit">Save reminder</button></div>
  </form>`
};

function tableMarkup(page) {
  const config = {
    assignments: {
      headings: ["Assignment", "Subject", "Due date", "Status"],
      rows: data.assignments.slice().sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map((item) => [item.title, item.subject, formatDate(item.dueDate), item.status])
    },
    study: {
      headings: ["Subject", "Date", "Time spent"],
      rows: data.study.slice().sort((a, b) => b.date.localeCompare(a.date)).map((item) => [item.subject, formatDate(item.date), `${item.minutes} min`])
    },
    attendance: {
      headings: ["Class", "Date", "Status"],
      rows: data.attendance.slice().sort((a, b) => b.date.localeCompare(a.date)).map((item) => [item.subject, formatDate(item.date), item.status])
    },
    grades: {
      headings: ["Assessment", "Subject", "Score", "Result"],
      rows: data.grades.slice().sort((a, b) => b.date.localeCompare(a.date)).map((item) => [item.title, item.subject, `${item.score} / ${item.maxScore}`, `${(Number(item.score) / Number(item.maxScore) * 100).toFixed(1)}%`])
    },
    reminders: {
      headings: ["Reminder", "Date and time"],
      rows: data.reminders.slice().sort((a, b) => a.dateTime.localeCompare(b.dateTime)).map((item) => [item.title, formatDateTime(item.dateTime)])
    }
  }[page];
  const rows = config.rows.length ? config.rows.map((row, index) => {
    const records = data[page].slice().sort((a, b) => {
      const aDate = a.date || a.dueDate || a.dateTime;
      const bDate = b.date || b.dueDate || b.dateTime;
      return page === "assignments" || page === "reminders" ? aDate.localeCompare(bDate) : bDate.localeCompare(aDate);
    });
    const record = records[index];
    const cells = row.map((cell, cellIndex) => {
      if (cellIndex === row.length - 1 && ["assignments", "attendance"].includes(page)) {
        return `<td><span class="status-pill ${escapeHtml(cell.toLowerCase().replace(/\s+/g, "-"))}">${escapeHtml(cell)}</span></td>`;
      }
      return `<td>${escapeHtml(cell)}</td>`;
    }).join("");
    return `<tr>${cells}<td><button class="delete-button" type="button" data-delete="${escapeHtml(record.id)}" aria-label="Delete ${escapeHtml(row[0])}">×</button></td></tr>`;
  }).join("") : `<tr><td class="table-empty" colspan="${config.headings.length + 1}">No records yet. Add your first one above.</td></tr>`;
  return `<section class="panel table-wrap"><table class="data-table"><thead><tr>${config.headings.map((heading) => `<th>${heading}</th>`).join("")}<th></th></tr></thead><tbody>${rows}</tbody></table></section>`;
}

function render() {
  const [title, description] = pageDetails[activePage];
  const markup = activePage === "dashboard"
    ? dashboardMarkup()
    : `<div class="page-heading"><div><p class="eyebrow">YOUR STUDENT SPACE</p><h1>${title}</h1><p class="subtitle">${description}</p></div></div>${forms[activePage]}${tableMarkup(activePage)}`;
  document.getElementById("content").innerHTML = markup;
  const form = document.querySelector("form[data-form]");
  if (form) setDefaultFormDates(form);
  document.querySelectorAll(".nav-item").forEach((button) => {
    button.classList.toggle("active", button.dataset.page === activePage);
    if (button.dataset.page === activePage) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
}

function navigate(page) {
  if (!pages.includes(page)) return;
  activePage = page;
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setDefaultFormDates(form) {
  const today = new Date();
  const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const dateInput = form.querySelector('input[type="date"]');
  if (dateInput) dateInput.value = localDate;
  const dateTimeInput = form.querySelector('input[type="datetime-local"]');
  if (dateTimeInput) {
    const reminderTime = new Date(today.getTime() + 5 * 60000);
    const localDateTime = new Date(reminderTime.getTime() - reminderTime.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    dateTimeInput.value = localDateTime;
  }
}

function loadNotifiedReminderIds(userId) {
  notificationStorageKey = `studytrack-notified-${userId}`;
  try {
    const saved = localStorage.getItem(notificationStorageKey);
    const ids = saved ? JSON.parse(saved) : [];
    notifiedReminderIds = new Set(Array.isArray(ids) ? ids : []);
  } catch (error) {
    console.error("Could not load reminder notification state.", error);
    notifiedReminderIds = new Set();
  }
}

function rememberNotifiedReminder(id) {
  notifiedReminderIds.add(id);
  try {
    localStorage.setItem(notificationStorageKey, JSON.stringify(Array.from(notifiedReminderIds)));
  } catch (error) {
    console.error("Could not save reminder notification state.", error);
    showToast("Reminder shown, but notification state could not be saved in this browser.");
  }
}

async function loadUserRecords() {
  const requestedRevision = ++sessionRevision;
  const requestedUserId = currentUser.id;
  recordsLoaded = false;
  showLoading("Loading your private records…");
  let response;
  try {
    response = await supabaseClient
      .from("student_records")
      .select("id, category, payload")
      .order("created_at", { ascending: true });
  } catch (error) {
    console.error("Could not load student records.", error);
    if (requestedRevision === sessionRevision) showLoadError("The database could not be reached. Check your connection and try again.");
    return;
  }
  const { data: rows, error } = response;
  if (requestedRevision !== sessionRevision || currentUser?.id !== requestedUserId) return;
  if (error) {
    console.error("Could not load student records.", error);
    showLoadError(`The database could not return your records. ${error.message}`);
    return;
  }
  data = emptyData();
  rows.forEach((row) => {
    if (pages.includes(row.category) && row.category !== "dashboard" && row.payload && typeof row.payload === "object") {
      data[row.category].push(Object.assign({}, row.payload, { id: row.id }));
    }
  });
  recordsLoaded = true;
  document.getElementById("account-email").textContent = currentUser.email || "";
  document.getElementById("auth-screen").hidden = true;
  document.getElementById("app-shell").hidden = false;
  render();
  checkReminders();
}

async function handleSession(session) {
  if (!session?.user) {
    sessionRevision++;
    currentUser = null;
    recordsLoaded = false;
    data = emptyData();
    notifiedReminderIds = new Set();
    document.getElementById("app-shell").hidden = true;
    showAuth("signin");
    return;
  }
  if (currentUser?.id === session.user.id && recordsLoaded) return;
  currentUser = session.user;
  loadNotifiedReminderIds(currentUser.id);
  await loadUserRecords();
}

function showSetupMessage() {
  const config = window.STUDYTRACK_CONFIG || {};
  const configured = config.url && config.publishableKey
    && !config.url.includes("YOUR_PROJECT_ID")
    && !config.publishableKey.includes("YOUR_SUPABASE");
  if (!configured) {
    showSetupError("The Supabase settings have not been added yet.");
    return false;
  }
  if (!window.supabase?.createClient) {
    showSetupError("The Supabase client could not load. Check your internet connection and reload.");
    return false;
  }
  return true;
}

async function initialize() {
  document.getElementById("today-label").textContent = new Date().toLocaleDateString(undefined, {
    weekday: "short", month: "short", day: "numeric"
  });
  if (!showSetupMessage()) return;
  const config = window.STUDYTRACK_CONFIG;
  supabaseClient = window.supabase.createClient(config.url, config.publishableKey);
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    window.setTimeout(() => {
      handleSession(session).catch((error) => {
        console.error("Could not update the signed-in session.", error);
        showLoadError("An unexpected error occurred while loading your account. Try again or sign out.");
      });
    }, 0);
  });
  const { data: sessionData, error } = await supabaseClient.auth.getSession();
  if (error) {
    console.error("Could not check the sign-in session.", error);
    showAuth("signin", error.message, true);
    return;
  }
  await handleSession(sessionData.session);
}

async function signOut() {
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (!error) return;
    console.error("Could not sign out.", error);
    showToast(`Could not sign out: ${error.message}`);
  } catch (error) {
    console.error("Could not sign out.", error);
    showToast("Could not reach the sign-in service to sign out.");
  }
}

async function addRecord(page, values) {
  let response;
  try {
    response = await supabaseClient
      .from("student_records")
      .insert({ user_id: currentUser.id, category: page, payload: values })
      .select("id, category, payload")
      .single();
  } catch (error) {
    console.error("Could not save student record.", error);
    showToast("Could not reach the database to save your record.");
    return;
  }
  const { data: row, error } = response;
  if (error) {
    console.error("Could not save student record.", error);
    showToast(`Could not save your record: ${error.message}`);
    return;
  }
  data[page].push(Object.assign({}, row.payload, { id: row.id }));
  render();
  showToast("Saved successfully.");
}

async function deleteRecord(id) {
  let response;
  try {
    response = await supabaseClient
      .from("student_records")
      .delete()
      .eq("id", id)
      .eq("user_id", currentUser.id);
  } catch (error) {
    console.error("Could not delete student record.", error);
    showToast("Could not reach the database to delete this record.");
    return;
  }
  const { error } = response;
  if (error) {
    console.error("Could not delete student record.", error);
    showToast(`Could not delete the record: ${error.message}`);
    return;
  }
  const recordIndex = data[activePage].findIndex((item) => item.id === id);
  if (recordIndex >= 0) data[activePage].splice(recordIndex, 1);
  render();
  showToast("Record deleted.");
}

function checkReminders() {
  if (!currentUser || !("Notification" in window) || Notification.permission !== "granted") return;
  const now = Date.now();
  data.reminders.forEach((reminder) => {
    const dueAt = new Date(reminder.dateTime).getTime();
    if (notifiedReminderIds.has(reminder.id) || Number.isNaN(dueAt) || dueAt > now) return;
    try {
      new Notification("StudyTrack reminder", { body: reminder.title });
      rememberNotifiedReminder(reminder.id);
    } catch (error) {
      console.error("Could not show a reminder notification.", error);
      showToast("Could not show a reminder notification. Check browser permissions.");
    }
  });
}

document.querySelector(".navigation").addEventListener("click", (event) => {
  const button = event.target.closest("[data-page]");
  if (button) navigate(button.dataset.page);
});

document.getElementById("content").addEventListener("click", (event) => {
  const link = event.target.closest("[data-page-link]");
  if (link) {
    navigate(link.dataset.pageLink);
    return;
  }
  const openButton = event.target.closest("[data-open-form]");
  if (openButton) {
    navigate(openButton.dataset.openForm);
    const form = document.querySelector("form[data-form]");
    if (form) form.querySelector("input")?.focus();
    return;
  }
  const deleteButton = event.target.closest("[data-delete]");
  if (deleteButton) void deleteRecord(deleteButton.dataset.delete);
});

document.getElementById("content").addEventListener("submit", (event) => {
  const form = event.target.closest("form[data-form]");
  if (!form) return;
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form).entries());
  if (activePage === "grades" && Number(values.score) > Number(values.maxScore)) {
    form.elements.score.setCustomValidity("Score cannot be greater than the maximum score.");
    form.elements.score.reportValidity();
    form.elements.score.setCustomValidity("");
    return;
  }
  if (activePage === "reminders" && new Date(values.dateTime).getTime() < Date.now()) {
    form.elements.dateTime.setCustomValidity("Choose a time in the future.");
    form.elements.dateTime.reportValidity();
    form.elements.dateTime.setCustomValidity("");
    return;
  }
  if (activePage === "grades") {
    values.score = Number(values.score);
    values.maxScore = Number(values.maxScore);
  }
  void addRecord(activePage, values);
});

document.getElementById("auth-screen").addEventListener("click", (event) => {
  const modeButton = event.target.closest("[data-auth-mode]");
  if (modeButton) {
    showAuth(modeButton.dataset.authMode);
    return;
  }
  const providerButton = event.target.closest("[data-oauth-provider]");
  if (providerButton) {
    void signInWithProvider(providerButton);
    return;
  }
  if (event.target.closest("[data-retry-load]")) {
    if (currentUser) {
      loadUserRecords().catch((error) => {
        console.error("Could not reload student records.", error);
        showLoadError("An unexpected error occurred while loading your records. Try again or sign out.");
      });
    }
    return;
  }
  if (event.target.closest("[data-auth-signout]")) void signOut();
});

async function signInWithProvider(button) {
  const provider = button.dataset.oauthProvider;
  const buttons = document.querySelectorAll("[data-oauth-provider]");
  buttons.forEach((item) => { item.disabled = true; });
  const originalLabel = button.textContent.trim();
  button.textContent = "Redirecting…";
  try {
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.href }
    });
    if (error) {
      showAuth("signin", error.message, true);
      return;
    }
  } catch (error) {
    console.error(`Could not sign in with ${provider}.`, error);
    showAuth("signin", "Could not start social sign-in. Please try again or use email and password.", true);
    return;
  }
  button.textContent = originalLabel;
  buttons.forEach((item) => { item.disabled = false; });
}

document.getElementById("auth-screen").addEventListener("submit", async (event) => {
  const form = event.target.closest("form[data-auth-form]");
  if (!form) return;
  event.preventDefault();
  const mode = form.dataset.authForm;
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = mode === "signup" ? "Creating account…" : "Signing in…";
  let result;
  try {
    result = mode === "signup"
      ? await supabaseClient.auth.signUp({ email, password, options: { emailRedirectTo: window.location.href } })
      : await supabaseClient.auth.signInWithPassword({ email, password });
  } catch (error) {
    console.error("Could not reach the sign-in service.", error);
    showAuth(mode, "Could not reach the sign-in service. Check your connection and try again.", true);
    return;
  }
  submitButton.disabled = false;
  if (result.error) {
    showAuth(mode, result.error.message, true);
    return;
  }
  if (mode === "signup" && !result.data.session) {
    showAuth("signin", "Account created. Check your email to confirm it, then sign in.");
  }
});

document.getElementById("enable-notifications").addEventListener("click", async () => {
  if (!("Notification" in window)) {
    showToast("This browser does not support notifications.");
    return;
  }
  try {
    const permission = await Notification.requestPermission();
    showToast(permission === "granted" ? "Notifications enabled while StudyTrack is open." : "Notifications were not enabled.");
    checkReminders();
  } catch (error) {
    console.error("Could not request notification permission.", error);
    showToast("Could not enable notifications in this browser.");
  }
});

document.getElementById("sign-out").addEventListener("click", () => void signOut());

initialize().catch((error) => {
  console.error("Could not initialize StudyTrack.", error);
  showSetupError("StudyTrack could not connect to Supabase. Check the configuration and reload.");
});
window.setInterval(checkReminders, 30000);
