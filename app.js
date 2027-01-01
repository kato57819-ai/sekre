const STORAGE_KEY = "sekre_documents_v1";
const MEETING_KEY = "sekre_meetings_v1";
const DB_NAME = "sekre_files";
const DB_STORE = "attachments";
const LOGIN_SESSION_KEY = "sekre_logged_in";
const LOGIN_USERNAME = "sako";
const LOGIN_PASSWORD = "sako135";
const VIEWER_PASSWORD = "sako123";
let currentRole = "admin";

const today = new Date();
const toDateValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const seedDocuments = [
  { id: 1, type: "masuk", number: "042/UND/III/2026", title: "Undangan Rapat Koordinasi", sender: "Badan Kesekretariatan", date: toDateValue(today), status: "Hadir", attendance: "Aldi, Siti", note: "" },
  { id: 2, type: "keluar", number: "018/SU/III/2026", title: "Surat Pengiriman Proposal", sender: "Sekretariat Umum", date: toDateValue(new Date(today.getFullYear(), today.getMonth(), Math.max(1, today.getDate() - 1))), status: "Terkirim", note: "" },
  { id: 3, type: "agenda", number: "-", title: "Rapat Evaluasi Bulanan", sender: "Ruang Rapat Utama", date: toDateValue(new Date(today.getFullYear(), today.getMonth(), Math.min(28, today.getDate() + 3))), time: "09:00", status: "Terjadwal", note: "" },
  { id: 4, type: "masuk", number: "035/SP/III/2026", title: "Permohonan Kerja Sama", sender: "PT Nusantara Digital", date: toDateValue(new Date(today.getFullYear(), today.getMonth(), Math.max(1, today.getDate() - 5))), status: "Selesai", note: "" }
];

let documents = loadDocuments();
let calendarDate = new Date(today.getFullYear(), today.getMonth(), 1);
let activeLetterType = "masuk";
let activeLetterCategory = "all";
let meetings = loadMeetings();
let editingAgendaId = null;
let editingMeetingId = null;
let activeMeetingFilter = "Semua";
let selectedCalendarDate = null;
let activeTemplateCategory = "all";
let meetingAttendance = [];
let customTemplates = [];

const letterTemplates = [
  {
    id: "pemateri",
    category: "pemateri",
    title: "Undangan Pemateri",
    description: "Template undangan untuk narasumber atau pemateri kegiatan.",
    content: `Kepada Yth.\\n[Nama Pemateri]\\nDi [Tempat]\\n\\nDengan hormat, kami mengundang Bapak/Ibu untuk menjadi pemateri pada kegiatan [Nama Kegiatan] yang akan dilaksanakan pada [Tanggal], pukul [Waktu], bertempat di [Tempat].`
  },
  {
    id: "umkm",
    category: "umkm",
    title: "Undangan UKM",
    description: "Template undangan untuk pelaku UKM dalam kegiatan organisasi.",
    content: `Kepada Yth.\\n[Pimpinan/Pelaku UKM]\\nDi [Tempat]\\n\\nDengan hormat, kami mengundang Bapak/Ibu untuk menghadiri kegiatan [Nama Kegiatan] pada [Tanggal], pukul [Waktu], bertempat di [Tempat].`
  },
  {
    id: "undangan",
    category: "umum",
    title: "Surat Undangan Umum",
    description: "Template undangan resmi untuk rapat atau kegiatan umum.",
    content: `Kepada Yth.\\n[Nama Pihak]\\nDi [Tempat]\\n\\nDengan hormat, kami mengundang Bapak/Ibu untuk menghadiri [Nama Kegiatan] pada [Tanggal], pukul [Waktu], bertempat di [Tempat].`
  },
  {
    id: "permohonan",
    category: "umum",
    title: "Surat Permohonan",
    description: "Template permohonan izin, dukungan, atau kerja sama.",
    content: `Kepada Yth.\\n[Nama Instansi/Penerima]\\nDi [Tempat]\\n\\nDengan hormat, bersama surat ini kami mengajukan permohonan [Tujuan Permohonan] terkait [Kegiatan/Urusan]. Besar harapan kami atas tanggapan Bapak/Ibu.`
  },
  {
    id: "pemberitahuan",
    category: "umum",
    title: "Surat Pemberitahuan",
    description: "Template pemberitahuan kegiatan atau perubahan jadwal.",
    content: `Kepada Yth.\\n[Nama Penerima]\\nDi [Tempat]\\n\\nDengan hormat, melalui surat ini kami memberitahukan bahwa [Isi Pemberitahuan]. Demikian pemberitahuan ini kami sampaikan.`
  },
  {
    id: "tugas",
    category: "umum",
    title: "Surat Tugas",
    description: "Template surat penugasan untuk kegiatan organisasi.",
    content: `SURAT TUGAS\\n\\nYang bertanda tangan di bawah ini menugaskan:\\nNama: [Nama]\\nJabatan: [Jabatan]\\nUntuk: [Kegiatan/Tugas]\\nPada tanggal: [Tanggal]\\nTempat: [Tempat]`
  }
];

function loadMeetings() {
  try {
    const saved = localStorage.getItem(MEETING_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function saveMeetings() {
  if (currentRole !== "admin") return;
  localStorage.setItem(MEETING_KEY, JSON.stringify(meetings));
  saveCloudData();
  fetch("/api/meetings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(meetings)
  }).catch(() => {});
}

function loadDocuments() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return seedDocuments;
    const loaded = JSON.parse(saved);
    return loaded.map((item) => {
      if (item.type === "masuk" && !["Hadir", "Tidak Hadir"].includes(item.status)) {
        return { ...item, status: "Hadir" };
      }
      if (item.type === "keluar" && !item.category) {
        return { ...item, category: "lainnya" };
      }
      return item;
    });
  } catch {
    return seedDocuments;
  }
}

function saveDocuments() {
  if (currentRole !== "admin") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
  saveCloudData();
  fetch("/api/documents", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(documents)
  }).catch(() => {});
}

async function saveCloudData() {
  if (currentRole !== "admin") return;
  if (!window.firebase || !window.SEKRE_FIREBASE_CONFIG) return;
  if (!firebase.apps.length) firebase.initializeApp(window.SEKRE_FIREBASE_CONFIG);
  await firebase.firestore().collection("sekre").doc("shared").set({
    documents,
    meetings,
    templates: customTemplates,
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  }, { merge: true });
}

function openFileDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveAttachment(id, file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    alert("Lampiran maksimal 5 MB.");
    return;
  }
  if (window.firebase && window.SEKRE_FIREBASE_CONFIG) {
    if (!firebase.apps.length) firebase.initializeApp(window.SEKRE_FIREBASE_CONFIG);
    if (firebase.storage) {
      try {
        const storageRef = firebase.storage().ref(`sekre-attachments/${id}/${file.name}`);
        await storageRef.put(file, {
          contentType: file.type || "application/octet-stream"
        });
        const item = [...documents, ...meetings].find((entry) => entry.id === id);
        if (item) {
          item.fileName = file.name;
          item.fileType = file.type;
          item.fileStorage = true;
          delete item.fileData;
        }
        return;
      } catch {
        // Firebase Storage may not be initialized yet; use a small-file Firestore fallback.
      }
    }
  }
  const data = await fileToBase64(file);
  const item = [...documents, ...meetings].find((entry) => entry.id === id);
  if (item) {
    item.fileName = file.name;
    item.fileType = file.type;
    item.fileRemote = true;
  }
  if (window.firebase && window.SEKRE_FIREBASE_CONFIG) {
    if (!firebase.apps.length) firebase.initializeApp(window.SEKRE_FIREBASE_CONFIG);
    try {
      const attachmentRef = firebase.firestore().collection("sekre_attachments").doc(String(id));
      await attachmentRef.set({
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      const chunks = [];
      const chunkSize = 600000;
      for (let offset = 0; offset < data.length; offset += chunkSize) {
        chunks.push(data.slice(offset, offset + chunkSize));
      }
      await Promise.all(chunks.map((chunk, index) =>
        attachmentRef.collection("chunks").doc(String(index)).set({ data: chunk })
      ));
      return;
    } catch (error) {
      console.warn("Lampiran Firestore gagal, mencoba penyimpanan lokal.", error);
    }
  }
  await fetch(`/api/attachments/${encodeURIComponent(id)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, type: file.type, data })
  });
}

async function getAttachment(id) {
  const item = [...documents, ...meetings].find((entry) => entry.id === id);
  if (window.firebase && window.SEKRE_FIREBASE_CONFIG) {
    if (!firebase.apps.length) firebase.initializeApp(window.SEKRE_FIREBASE_CONFIG);
    try {
      const attachmentRef = firebase.firestore().collection("sekre_attachments").doc(String(id));
      const metadata = await attachmentRef.get();
      if (metadata.exists) {
        const fallbackSnapshot = await attachmentRef.collection("chunks").get();
        const chunks = fallbackSnapshot.docs
          .sort((a, b) => Number(a.id) - Number(b.id))
          .map((doc) => doc.data().data);
        if (chunks.length) {
          const data = chunks.join("");
          const info = metadata.data();
          return base64ToFile(data, info.name || item?.fileName || "lampiran", info.type || item?.fileType || "application/octet-stream");
        }
      }
    } catch (error) {
      console.warn("Lampiran Firestore tidak ditemukan.", error);
    }
  }
  if (item && item.fileData) {
    return base64ToFile(item.fileData, item.fileName || "lampiran", item.fileType || "application/octet-stream");
  }
  try {
    const db = await openFileDatabase();
    const record = await new Promise((resolve, reject) => {
      const request = db.transaction(DB_STORE).objectStore(DB_STORE).get(String(id));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (record) {
      return base64ToFile(record.data, record.name || item?.fileName || "lampiran", record.type || item?.fileType || "application/octet-stream");
    }
  } catch {
    // Continue to server fallback.
  }
  if (window.firebase && window.SEKRE_FIREBASE_CONFIG) {
    if (!firebase.apps.length) firebase.initializeApp(window.SEKRE_FIREBASE_CONFIG);
    if (firebase.storage) {
      try {
        const folder = firebase.storage().ref(`sekre-attachments/${id}`);
        const result = await folder.listAll();
        if (result.items.length) {
          const metadata = await result.items[0].getMetadata();
          const blob = await result.items[0].getBlob();
          return new File([blob], metadata.name, {
            type: metadata.contentType || "application/octet-stream"
          });
        }
      } catch {
        // Fall back to the local attachment endpoint for older entries.
      }
    }
  }
  const response = await fetch(`/api/attachments/${encodeURIComponent(id)}`);
  if (!response.ok) return null;
  const attachment = await response.json();
  return base64ToFile(attachment.data, attachment.name, attachment.type);
}

async function deleteAttachment(id) {
  const item = [...documents, ...meetings].find((entry) => entry.id === id);
  if (item) {
    delete item.fileData;
    delete item.fileStorage;
  }
  if (window.firebase && window.SEKRE_FIREBASE_CONFIG) {
    if (!firebase.apps.length) firebase.initializeApp(window.SEKRE_FIREBASE_CONFIG);
    try {
      const attachmentRef = firebase.firestore().collection("sekre_attachments").doc(String(id));
      const chunkSnapshot = await attachmentRef.collection("chunks").get();
      await Promise.all(chunkSnapshot.docs.map((doc) => doc.ref.delete()));
      await attachmentRef.delete();
    } catch {
      // Continue to fallback deletion.
    }
  }
  if (window.firebase && window.SEKRE_FIREBASE_CONFIG) {
    if (!firebase.apps.length) firebase.initializeApp(window.SEKRE_FIREBASE_CONFIG);
    if (firebase.storage) {
      try {
        const folder = firebase.storage().ref(`sekre-attachments/${id}`);
        const result = await folder.listAll();
        await Promise.all(result.items.map((item) => item.delete()));
      } catch {
        // Local fallback deletion is attempted below.
      }
    }
  }
  await fetch(`/api/attachments/${encodeURIComponent(id)}`, { method: "DELETE" });
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function base64ToFile(base64, name, type) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], name, { type });
}

const formatDate = (value) => new Intl.DateTimeFormat("id-ID", {
  day: "2-digit", month: "short", year: "numeric"
}).format(new Date(`${value}T00:00:00`));

function typeLabel(type) {
  return type === "masuk" ? "Surat Masuk" : type === "keluar" ? "Surat Keluar" : "Agenda";
}

function outgoingCategoryLabel(category) {
  return category === "pemateri" ? "Undangan Pemateri" :
    category === "umkm" ? "Undangan UKM" : "Surat Keluar Umum";
}

function statusClass(status) {
  return status.toLowerCase().replace(" ", "-");
}

function renderTemplates() {
  const templates = [...letterTemplates, ...customTemplates];
  const filtered = templates.filter((template) =>
    activeTemplateCategory === "all" || template.category === activeTemplateCategory
  );
  document.getElementById("templateGrid").innerHTML = filtered.map((template) => `
    <article class="template-card">
      <div class="template-icon">▧</div>
      <h3>${escapeHtml(template.title)}</h3>
      <p>${escapeHtml(template.description)}</p>
      <div class="template-actions">
        <button type="button" class="secondary-btn" data-copy-template="${template.id}">Salin Teks</button>
        <button type="button" class="primary-btn" data-download-template="${template.id}">Unduh .doc</button>
        ${template.custom && currentRole === "admin" ? `<button type="button" class="danger-btn" data-delete-template="${template.id}">Hapus</button>` : ""}
      </div>
    </article>
  `).join("");
}

function getTemplate(id) {
  return [...letterTemplates, ...customTemplates].find((template) => String(template.id) === String(id));
}

function navigate(page) {
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.page === page));
  document.querySelectorAll(".page").forEach((section) => section.classList.remove("active"));
  document.getElementById(`${page}Page`).classList.add("active");
  document.getElementById("pageTitle").textContent =
    page === "dashboard" ? "Beranda" :
    page === "letters" ? "Surat & Dokumen" :
    page === "calendar" ? "Kalender Agenda" :
    page === "meetings" ? "Hasil Rapat" : "Template Surat";
  document.getElementById("openAddModal").textContent =
    page === "calendar" ? "＋ Tambah Agenda" :
    page === "meetings" ? "＋ Tambah Hasil Rapat" :
    page === "templates" ? "Template Surat" : "＋ Tambah Dokumen";
  document.getElementById("openAddModal").hidden = page === "dashboard" || page === "templates";
  if (page === "calendar") renderCalendar();
  if (page === "letters") renderTable();
  if (page === "meetings") renderMeetings();
  if (page === "templates") renderTemplates();
}

function renderDashboard() {
  const thisMonth = today.getMonth();
  const thisYear = today.getFullYear();
  const monthly = documents.filter((item) => {
    const date = new Date(`${item.date}T00:00:00`);
    return date.getMonth() === thisMonth && date.getFullYear() === thisYear;
  });

  document.getElementById("incomingCount").textContent = monthly.filter((item) => item.type === "masuk").length;
  document.getElementById("outgoingCount").textContent = monthly.filter((item) => item.type === "keluar").length;
  document.getElementById("agendaCount").textContent = monthly.filter((item) => item.type === "agenda").length;
  document.getElementById("meetingCount").textContent = meetings.filter((item) => {
    const date = new Date(`${item.date}T00:00:00`);
    return date.getMonth() === thisMonth && date.getFullYear() === thisYear;
  }).length;

  const renderRecentLetters = (type, elementId) => {
    const sorted = [...documents]
      .filter((item) => item.type === type)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
      .slice(0, 5);
    document.getElementById(elementId).innerHTML = sorted.length ? sorted.map((item) => `
      <div class="document-row">
        <div class="doc-icon">▤</div>
        <div class="doc-info">
          <strong>${escapeHtml(item.title)}</strong>
          <span>${escapeHtml(item.number || item.sender || typeLabel(item.type))}</span>
        </div>
        <span class="status ${statusClass(item.status)}">${escapeHtml(item.status)}</span>
      </div>
    `).join("") : `<div class="empty-state"><strong>Belum ada surat</strong><span>Belum ada data pada kategori ini.</span></div>`;
  };
  renderRecentLetters("masuk", "recentIncoming");
  renderRecentLetters("keluar", "recentOutgoing");

  const recentMeetings = [...meetings]
    .sort((a, b) => Number(b.createdAt || b.id || 0) - Number(a.createdAt || a.id || 0))
    .slice(0, 5);
  document.getElementById("recentMeetings").innerHTML = recentMeetings.length ? recentMeetings.map((item) => `
    <div class="document-row">
      <div class="doc-icon">✓</div>
      <div class="doc-info">
        <strong>${escapeHtml(item.title)}</strong>
        <span>${escapeHtml(item.location || "Lokasi belum diisi")}</span>
      </div>
      <span class="status ${meetingStatus(item) === "Selesai" ? "selesai" : "diproses"}">${escapeHtml(meetingStatus(item))}</span>
    </div>
  `).join("") : `<div class="empty-state"><strong>Belum ada hasil rapat</strong><span>Belum ada dokumentasi rapat.</span></div>`;

  const upcoming = [...documents]
    .filter((item) => item.date >= toDateValue(today) && item.type === "agenda")
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || "").localeCompare(b.time || ""))
    .slice(0, 4);
  document.getElementById("agendaList").innerHTML = upcoming.length ? upcoming.map((item) => {
    const date = new Date(`${item.date}T00:00:00`);
    return `<div class="agenda-item">
      <div class="agenda-date"><div><small>${new Intl.DateTimeFormat("id-ID", { month: "short" }).format(date)}</small><strong>${date.getDate()}</strong></div></div>
      <div class="agenda-info"><strong>${escapeHtml(item.title)}</strong><span>${item.time ? `${escapeHtml(item.time)} · ` : ""}${escapeHtml(item.sender || "Belum ada lokasi")}</span></div>
    </div>`;
  }).join("") : `<div class="empty-state"><strong>Tidak ada agenda</strong><span>Belum ada kegiatan terjadwal.</span></div>`;
}

function renderTable() {
  const query = document.getElementById("searchInput").value.trim().toLowerCase();
  const categoryFilter = document.getElementById("letterCategory");
  categoryFilter.hidden = activeLetterType !== "keluar";
  const filtered = [...documents].filter((item) => item.type === activeLetterType).filter((item) => {
    if (activeLetterType === "keluar" && activeLetterCategory !== "all") {
      if ((item.category || "lainnya") !== activeLetterCategory) return false;
    }
    const matchesQuery = `${item.title} ${item.number} ${item.sender} ${item.attendance || ""}`.toLowerCase().includes(query);
    return matchesQuery;
  }).sort((a, b) => b.date.localeCompare(a.date));

  document.getElementById("documentTable").innerHTML = filtered.map((item) => `
    <tr>
      <td><strong>${escapeHtml(item.number || "-")}</strong></td>
      <td>
        <strong>${escapeHtml(item.title)}</strong>
        <small>${escapeHtml(item.sender || "-")}</small>
        ${item.type === "masuk" && currentRole === "admin" ? `<button class="attachment-link" data-attendance="${item.id}" title="Ubah daftar hadir">${item.attendance ? `Hadir: ${escapeHtml(item.attendance)}` : "Tambah daftar hadir"}</button>` : (item.attendance ? `<span class="attendance-readonly">Hadir: ${escapeHtml(item.attendance)}</span>` : "")}
        ${item.fileName ? `<button class="attachment-link" data-download="${item.id}" title="Unduh lampiran">▾ ${escapeHtml(item.fileName)}</button>` : ""}
      </td>
      <td><span class="type-badge"><i class="type-dot ${item.type}"></i>${item.type === "keluar" ? outgoingCategoryLabel(item.category) : typeLabel(item.type)}</span></td>
      <td>${formatDate(item.date)}</td>
      <td>
        <select class="status-select ${statusClass(item.status)}" data-status="${item.id}" aria-label="Ubah status ${escapeHtml(item.title)}" ${currentRole === "admin" ? "" : "disabled"}>
          ${item.type === "masuk" ? `
            <option value="Hadir" ${item.status === "Hadir" ? "selected" : ""}>Hadir</option>
            <option value="Tidak Hadir" ${item.status === "Tidak Hadir" ? "selected" : ""}>Tidak Hadir</option>
          ` : `
            <option value="Terkirim" ${item.status === "Terkirim" ? "selected" : ""}>Terkirim</option>
            <option value="Diproses" ${item.status === "Diproses" ? "selected" : ""}>Diproses</option>
            <option value="Selesai" ${item.status === "Selesai" ? "selected" : ""}>Selesai</option>
          `}
        </select>
      </td>
      <td><button class="delete-btn" data-delete="${item.id}" title="Hapus">×</button></td>
    </tr>
  `).join("");
  document.getElementById("lettersEmpty").hidden = filtered.length > 0;
  document.querySelector(".table-wrap").hidden = filtered.length === 0;
}

function renderCalendar() {
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  document.getElementById("calendarMonth").textContent = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(calendarDate);

  const firstDay = new Date(year, month, 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - mondayOffset);
  let html = "";
  for (let i = 0; i < 42; i++) {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + i);
    const dateValue = toDateValue(date);
    const isToday = dateValue === toDateValue(today);
    const isMuted = date.getMonth() !== month;
    const events = documents.filter((item) => item.type === "agenda" && item.date === dateValue).slice(0, 3);
    html += `<div class="calendar-cell ${isMuted ? "muted" : ""} ${isToday ? "today" : ""} ${selectedCalendarDate === dateValue ? "selected" : ""}" data-date="${dateValue}">
      <div class="day-number">${date.getDate()}</div>
      ${events.map((item) => `<div class="calendar-event ${item.type}" data-agenda-id="${item.type === "agenda" ? item.id : ""}" title="${escapeHtml(item.title)}${item.time ? ` · ${escapeHtml(item.time)}` : ""}${item.sender ? ` · ${escapeHtml(item.sender)}` : ""}">${item.time ? `${escapeHtml(item.time)} ` : ""}${escapeHtml(item.title)}</div>`).join("")}
    </div>`;
  }
  document.getElementById("calendarGrid").innerHTML = html;
  if (selectedCalendarDate) showCalendarDetails(selectedCalendarDate);
}

function showCalendarDetails(dateValue) {
  selectedCalendarDate = dateValue;
  const details = document.getElementById("calendarDayDetails");
  const date = new Date(`${dateValue}T00:00:00`);
  const dateLabel = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(date);
  const events = documents.filter((item) => item.type === "agenda" && item.date === dateValue);
  details.hidden = false;
  details.innerHTML = `
    <div class="calendar-drag-handle" aria-hidden="true"></div>
    <div class="calendar-detail-header">
      <strong>${escapeHtml(dateLabel)}</strong>
      <button type="button" id="closeCalendarDetails" aria-label="Tutup">×</button>
    </div>
    ${events.length ? events.map((item) => `
      <button type="button" class="calendar-detail-item" data-detail-agenda-id="${item.id}">
        <strong>${escapeHtml(item.title)}</strong>
        <span>${item.time ? `${escapeHtml(item.time)} · ` : ""}${escapeHtml(item.sender || "Lokasi belum diisi")}</span>
        ${item.note ? `<span>${escapeHtml(item.note)}</span>` : ""}
      </button>
    `).join("") : `<div class="calendar-detail-empty">Tidak ada agenda pada tanggal ini.</div>`}
  `;
  document.querySelectorAll(".calendar-cell").forEach((cell) => cell.classList.toggle("selected", cell.dataset.date === dateValue));
  document.getElementById("closeCalendarDetails").addEventListener("click", () => {
    selectedCalendarDate = null;
    details.hidden = true;
    document.querySelectorAll(".calendar-cell").forEach((cell) => cell.classList.remove("selected"));
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

function openModal(date) {
  editingAgendaId = null;
  document.getElementById("documentForm").reset();
  document.getElementById("docDate").value = date || toDateValue(today);
  const calendarActive = document.getElementById("calendarPage").classList.contains("active");
  const lettersActive = document.getElementById("lettersPage").classList.contains("active");
  const entryType = document.getElementById("entryType");

  entryType.innerHTML = calendarActive
    ? '<option value="agenda">Agenda / kegiatan</option>'
    : '<option value="masuk">Surat masuk</option><option value="keluar">Surat keluar</option>';
  entryType.value = calendarActive ? "agenda" : lettersActive ? activeLetterType : "masuk";
  entryType.disabled = true;

  const selectedType = entryType.value;
  document.getElementById("docStatus").value = calendarActive ? "Terjadwal" : selectedType === "masuk" ? "Hadir" : "Diproses";
  document.getElementById("modalTitle").textContent = calendarActive ? "Tambah Agenda atau Pengingat" : selectedType === "masuk" ? "Tambah Surat Masuk" : "Tambah Surat Keluar";
  document.getElementById("docNumber").closest("label").style.display = calendarActive ? "none" : "";
  document.getElementById("docSender").closest("label").style.display = calendarActive ? "none" : "";
  document.getElementById("docStatus").closest("label").style.display = calendarActive ? "none" : "";
  document.getElementById("fileUploadLabel").style.display = calendarActive ? "none" : "";
  document.getElementById("docTimeLabel").style.display = calendarActive ? "" : "none";
  document.getElementById("docLocationLabel").style.display = calendarActive ? "" : "none";
  document.getElementById("outgoingCategoryLabel").style.display = !calendarActive && selectedType === "keluar" ? "" : "none";
  document.getElementById("attendanceLabel").style.display = !calendarActive && selectedType === "masuk" ? "" : "none";
  document.getElementById("deleteAgendaModal").hidden = true;
  document.getElementById("modalBackdrop").hidden = false;
  document.getElementById("docTitle").focus();
}

function closeModal() {
  document.getElementById("modalBackdrop").hidden = true;
  document.getElementById("entryType").disabled = false;
  editingAgendaId = null;
}

function openAgendaEditor(id) {
  const item = documents.find((documentItem) => documentItem.id === id && documentItem.type === "agenda");
  if (!item) return;
  editingAgendaId = id;
  document.getElementById("documentForm").reset();
  document.getElementById("entryType").innerHTML = '<option value="agenda">Agenda / kegiatan</option>';
  document.getElementById("entryType").value = "agenda";
  document.getElementById("entryType").disabled = true;
  document.getElementById("modalTitle").textContent = "Ubah atau Hapus Agenda";
  document.getElementById("docTitle").value = item.title;
  document.getElementById("docDate").value = item.date;
  document.getElementById("docTime").value = item.time || "";
  document.getElementById("docLocation").value = item.sender || "";
  document.getElementById("docNote").value = item.note || "";
  document.getElementById("docNumber").closest("label").style.display = "none";
  document.getElementById("docSender").closest("label").style.display = "none";
  document.getElementById("docStatus").closest("label").style.display = "none";
  document.getElementById("fileUploadLabel").style.display = "none";
  document.getElementById("docTimeLabel").style.display = "";
  document.getElementById("docLocationLabel").style.display = "";
  document.getElementById("deleteAgendaModal").hidden = false;
  document.getElementById("modalBackdrop").hidden = false;
  document.getElementById("docTitle").focus();
}

function openMeetingModal() {
  document.getElementById("meetingForm").reset();
  editingMeetingId = null;
  meetingAttendance = [];
  renderMeetingAttendance();
  document.getElementById("meetingNotulen").value = "";
  document.getElementById("meetingModalTitle").textContent = "Tambah Hasil Rapat";
  document.getElementById("meetingDate").value = toDateValue(today);
  document.getElementById("meetingModalBackdrop").hidden = false;
  document.getElementById("meetingTitle").focus();
}

function renderMeetingAttendance() {
  const list = document.getElementById("meetingAttendanceList");
  list.innerHTML = meetingAttendance.length ? meetingAttendance.map((person, index) => `
    <div class="attendance-row">
      <span class="attendance-number">${index + 1}</span>
      <input type="text" class="attendance-name" value="${escapeHtml(person.name)}" placeholder="Nama peserta" data-attendance-index="${index}" data-attendance-field="name">
      <input type="text" class="attendance-division" value="${escapeHtml(person.division)}" placeholder="Divisi / jabatan" data-attendance-index="${index}" data-attendance-field="division">
      <button type="button" class="attendance-remove" data-remove-attendance="${index}" title="Hapus peserta">×</button>
    </div>
  `).join("") : `<div class="attendance-empty">Belum ada peserta absensi.</div>`;
  document.getElementById("meetingParticipants").value = meetingAttendance.map((person) => person.name ? `${person.name}${person.division ? ` (${person.division})` : ""}` : "").filter(Boolean).join(", ");
}

function openMeetingDetail(id) {
  const item = meetings.find((meeting) => meeting.id === id);
  if (!item) return;
  const attendance = Array.isArray(item.attendance)
    ? item.attendance.map((person) => ({ name: person.name || "", division: person.division || "" }))
    : (item.participants || "").split(",").filter(Boolean).map((text) => {
        const match = text.trim().match(/^(.+?)\s*\((.+)\)$/);
        return match ? { name: match[1], division: match[2] } : { name: text.trim(), division: "" };
      });
  const date = new Date(`${item.date}T00:00:00`);
  const dateLabel = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(date);
  document.getElementById("meetingDetailTitle").textContent = item.title || "Hasil Rapat";
  document.getElementById("meetingDetailContent").innerHTML = `
    <div class="meeting-detail-meta">
      <span>${escapeHtml(dateLabel)}</span>
      <span class="meeting-status ${meetingStatus(item) === "Selesai" ? "finished" : meetingStatus(item) === "Proses" ? "process" : "pending"}">${escapeHtml(meetingStatus(item))}</span>
    </div>
    <section class="meeting-detail-section"><h3>Lokasi</h3><p>${escapeHtml(item.location || "Lokasi belum diisi")}</p></section>
    <section class="meeting-detail-section"><h3>Absensi Peserta</h3>
      ${attendance.length ? `<ol class="meeting-detail-attendance">${attendance.map((person) => `<li><strong>${escapeHtml(person.name)}</strong>${person.division ? ` · ${escapeHtml(person.division)}` : ""}</li>`).join("")}</ol>` : `<p>Belum ada peserta.</p>`}
    </section>
    <section class="meeting-detail-section"><h3>Notulen Rapat</h3><p>${escapeHtml(item.notulen || item.discussion || "Belum ada notulen.")}</p></section>
    <section class="meeting-detail-section"><h3>Keputusan / Hasil</h3><p>${escapeHtml(item.result || "Belum ada keputusan.")}</p></section>
    ${item.fileName ? `<section class="meeting-detail-section"><h3>Lampiran</h3><button type="button" class="meeting-detail-attachment" data-download-meeting="${item.id}">📎 ${escapeHtml(item.fileName)}</button></section>` : ""}
  `;
  document.getElementById("editMeetingButton").hidden = currentRole !== "admin";
  document.getElementById("editMeetingButton").dataset.editMeeting = String(id);
  document.getElementById("deleteMeetingDetailButton").hidden = currentRole !== "admin";
  document.getElementById("deleteMeetingDetailButton").dataset.deleteMeeting = String(id);
  document.getElementById("meetingDetailBackdrop").hidden = false;
}

function openMeetingDetailForEdit(id) {
  const item = meetings.find((meeting) => meeting.id === id);
  if (!item) return;
  editingMeetingId = id;
  document.getElementById("meetingModalTitle").textContent = "Edit Hasil Rapat";
  document.getElementById("meetingTitle").value = item.title || "";
  document.getElementById("meetingDate").value = item.date || toDateValue(today);
  document.getElementById("meetingLocation").value = item.location || "";
  meetingAttendance = Array.isArray(item.attendance)
    ? item.attendance.map((person) => ({ name: person.name || "", division: person.division || "" }))
    : (item.participants || "").split(",").filter(Boolean).map((text) => {
        const match = text.trim().match(/^(.+?)\s*\((.+)\)$/);
        return match ? { name: match[1], division: match[2] } : { name: text.trim(), division: "" };
      });
  renderMeetingAttendance();
  document.getElementById("meetingDiscussion").value = item.discussion || "";
  document.getElementById("meetingResult").value = item.result || "";
  document.getElementById("meetingNotulen").value = item.notulen || "";
  document.getElementById("meetingStatus").value = meetingStatus(item);
  document.getElementById("meetingModalBackdrop").hidden = false;
}

function closeMeetingModal() {
  document.getElementById("meetingModalBackdrop").hidden = true;
  editingMeetingId = null;
}

function renderMeetings() {
  const query = document.getElementById("meetingSearch").value.trim().toLowerCase();
  const filtered = [...meetings]
    .filter((item) => `${item.title} ${item.location} ${item.participants} ${item.result}`.toLowerCase().includes(query))
    .filter((item) => {
      if (activeMeetingFilter === "Semua") return true;
      if (activeMeetingFilter === "Terbaru") return true;
      return meetingStatus(item) === activeMeetingFilter;
    })
    .sort((a, b) => {
      const aTime = Number(a.createdAt || a.id || 0);
      const bTime = Number(b.createdAt || b.id || 0);
      return bTime - aTime;
    });

  document.getElementById("totalMeetingCount").textContent = String(meetings.length);
  document.getElementById("finishedMeetingCount").textContent = String(meetings.filter((item) => meetingStatus(item) === "Selesai").length);
  document.getElementById("pendingMeetingCount").textContent = String(meetings.filter((item) => meetingStatus(item) !== "Selesai").length);

  document.getElementById("meetingList").innerHTML = filtered.length ? filtered.map((item) => {
    const date = new Date(`${item.date}T00:00:00`);
    const dateLabel = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "long", year: "numeric" }).format(date);
    const status = meetingStatus(item);
    const statusClass = status === "Selesai" ? "finished" : status === "Proses" ? "process" : "pending";
    const attendanceCount = Array.isArray(item.attendance) ? item.attendance.length : 0;
    return `
      <article class="meeting-result-card">
        <div class="meeting-result-card-header">
          <strong>${escapeHtml(item.title)}</strong>
          <span class="meeting-status ${statusClass}">${escapeHtml(status)}</span>
        </div>
        <div class="meeting-result-date">${escapeHtml(dateLabel)} · ${escapeHtml(item.timeLabel || "Waktu belum diisi")}</div>
        <p>${escapeHtml(item.notulen || item.discussion || item.result || "Belum ada ringkasan pembahasan.")}</p>
        <div class="meeting-result-footer">
          <span>${escapeHtml(item.location || "Lokasi belum diisi")} · ${attendanceCount} hadir</span>
          <button type="button" class="meeting-detail-button" data-detail-meeting="${item.id}">Lihat Detail <b>→</b></button>
        </div>
      </article>`;
  }).join("") : `<div class="empty-state"><div>✓</div><strong>Belum ada hasil rapat</strong><span>Tambahkan hasil rapat pertama Anda.</span></div>`;
}

function meetingStatus(item) {
  if (item.status) return item.status;
  if (item.result && /tindak lanjut|menyusul|belum/i.test(item.result)) return "Tindak Lanjut";
  if (item.result) return "Selesai";
  return "Proses";
}

document.querySelectorAll(".nav-item").forEach((item) => item.addEventListener("click", () => navigate(item.dataset.page)));
document.querySelectorAll("[data-go]").forEach((item) => item.addEventListener("click", () => {
  navigate(item.dataset.go);
  if (item.dataset.dashboardLetter) {
    activeLetterType = item.dataset.dashboardLetter;
    document.querySelectorAll("[data-letter-type]").forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.letterType === activeLetterType);
    });
    document.getElementById("letterCategory").value = "all";
    activeLetterCategory = "all";
    renderTable();
  }
}));

document.querySelectorAll("[data-template-category]").forEach((tab) => {
  tab.addEventListener("click", () => {
    activeTemplateCategory = tab.dataset.templateCategory;
    document.querySelectorAll("[data-template-category]").forEach((item) => {
      item.classList.toggle("active", item === tab);
    });
    renderTemplates();
  });
});

document.getElementById("templateGrid").addEventListener("click", async (event) => {
  const copyButton = event.target.closest("[data-copy-template]");
  const downloadButton = event.target.closest("[data-download-template]");
  const deleteButton = event.target.closest("[data-delete-template]");
  if (deleteButton) {
    if (currentRole !== "admin") return;
    if (!confirm("Hapus template ini?")) return;
    customTemplates = customTemplates.filter((template) => String(template.id) !== deleteButton.dataset.deleteTemplate);
    saveCloudData();
    renderTemplates();
    return;
  }
  if (!copyButton && !downloadButton) return;

  const id = copyButton ? copyButton.dataset.copyTemplate : downloadButton.dataset.downloadTemplate;
  const template = getTemplate(id);
  if (!template) return;

  if (copyButton) {
    try {
      await navigator.clipboard.writeText(template.content);
      copyButton.textContent = "Tersalin";
      setTimeout(() => copyButton.textContent = "Salin Teks", 1500);
    } catch {
      alert("Salinan teks tidak dapat diakses oleh browser.");
    }
  }

  if (downloadButton) {
    const documentHtml = `<html><head><meta charset="UTF-8"></head><body><pre style="font-family:Calibri,Arial,sans-serif;font-size:12pt;white-space:pre-wrap">${escapeHtml(template.content)}</pre></body></html>`;
    const blob = new Blob([documentHtml], { type: "application/msword" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${template.title}.doc`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
});

const templateModal = document.getElementById("templateModalBackdrop");
document.getElementById("addTemplateButton").addEventListener("click", () => {
  if (currentRole !== "admin") return;
  document.getElementById("templateForm").reset();
  templateModal.hidden = false;
});
const closeTemplateModal = () => { templateModal.hidden = true; };
document.getElementById("closeTemplateModal").addEventListener("click", closeTemplateModal);
document.getElementById("cancelTemplateModal").addEventListener("click", closeTemplateModal);
templateModal.addEventListener("click", (event) => {
  if (event.target.id === "templateModalBackdrop") closeTemplateModal();
});
document.getElementById("templateForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (currentRole !== "admin") return;
  customTemplates.push({
    id: `custom-${Date.now()}`,
    category: document.getElementById("templateCategory").value,
    title: document.getElementById("templateTitle").value.trim(),
    description: document.getElementById("templateDescription").value.trim() || "Template surat buatan admin.",
    content: document.getElementById("templateContent").value.trim(),
    custom: true
  });
  await saveCloudData();
  closeTemplateModal();
  renderTemplates();
});
document.getElementById("openAddModal").addEventListener("click", () => {
  if (currentRole !== "admin") return;
  if (document.getElementById("meetingsPage").classList.contains("active")) openMeetingModal();
  else openModal();
});
document.getElementById("closeModal").addEventListener("click", closeModal);
document.getElementById("cancelModal").addEventListener("click", closeModal);
document.getElementById("modalBackdrop").addEventListener("click", (event) => {
  if (event.target.id === "modalBackdrop") closeModal();
});
document.getElementById("searchInput").addEventListener("input", renderTable);
document.getElementById("letterCategory").addEventListener("change", (event) => {
  activeLetterCategory = event.target.value;
  renderTable();
});
document.getElementById("meetingSearch").addEventListener("input", renderMeetings);
document.getElementById("meetingSearchButton").addEventListener("click", renderMeetings);
document.querySelectorAll("[data-meeting-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    activeMeetingFilter = button.dataset.meetingFilter;
    document.querySelectorAll("[data-meeting-filter]").forEach((item) => item.classList.toggle("active", item === button));
    renderMeetings();
  });
});
document.querySelectorAll("[data-letter-type]").forEach((tab) => {
  tab.addEventListener("click", () => {
    activeLetterType = tab.dataset.letterType;
    activeLetterCategory = "all";
    document.getElementById("letterCategory").value = "all";
    document.querySelectorAll("[data-letter-type]").forEach((item) => item.classList.toggle("active", item === tab));
    renderTable();
  });
});

document.getElementById("documentTable").addEventListener("change", (event) => {
  if (currentRole !== "admin") return;
  const select = event.target.closest("[data-status]");
  if (!select) return;
  const id = Number(select.dataset.status);
  const item = documents.find((documentItem) => documentItem.id === id);
  if (!item) return;
  if (item.type === "masuk" && select.value === "Hadir") {
    const names = prompt("Siapa yang hadir?", item.attendance || "");
    if (names !== null) item.attendance = names.trim();
  }
  if (item.type === "masuk" && select.value === "Tidak Hadir") item.attendance = "";
  item.status = select.value;
  saveDocuments();
  renderAll();
});

document.getElementById("closeMeetingModal").addEventListener("click", closeMeetingModal);
document.getElementById("cancelMeetingModal").addEventListener("click", closeMeetingModal);
document.getElementById("meetingModalBackdrop").addEventListener("click", (event) => {
  if (event.target.id === "meetingModalBackdrop") closeMeetingModal();
});

function closeMeetingDetail() {
  document.getElementById("meetingDetailBackdrop").hidden = true;
}

document.getElementById("closeMeetingDetail").addEventListener("click", closeMeetingDetail);
document.getElementById("closeMeetingDetailButton").addEventListener("click", closeMeetingDetail);
document.getElementById("meetingDetailBackdrop").addEventListener("click", (event) => {
  if (event.target.id === "meetingDetailBackdrop") closeMeetingDetail();
  const attachmentButton = event.target.closest("[data-download-meeting]");
  if (attachmentButton) {
    getAttachment(Number(attachmentButton.dataset.downloadMeeting)).then((file) => {
      if (!file) return alert("Lampiran tidak ditemukan.");
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
});
document.getElementById("editMeetingButton").addEventListener("click", () => {
  const id = Number(document.getElementById("editMeetingButton").dataset.editMeeting);
  closeMeetingDetail();
  openMeetingDetailForEdit(id);
});
document.getElementById("deleteMeetingDetailButton").addEventListener("click", async () => {
  if (currentRole !== "admin") return;
  const id = Number(document.getElementById("deleteMeetingDetailButton").dataset.deleteMeeting);
  if (!confirm("Hapus hasil rapat ini?")) return;
  await deleteAttachment(id);
  meetings = meetings.filter((item) => item.id !== id);
  saveMeetings();
  closeMeetingDetail();
  renderAll();
});

document.getElementById("meetingForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (currentRole !== "admin") return;
  const file = document.getElementById("meetingFile").files[0];
  const id = editingMeetingId !== null ? editingMeetingId : Date.now();
  const updatedMeeting = {
    title: document.getElementById("meetingTitle").value.trim(),
    date: document.getElementById("meetingDate").value,
    location: document.getElementById("meetingLocation").value.trim(),
    participants: document.getElementById("meetingParticipants").value.trim(),
    attendance: meetingAttendance.filter((person) => person.name.trim()).map((person) => ({
      name: person.name.trim(),
      division: person.division.trim()
    })),
    discussion: document.getElementById("meetingDiscussion").value.trim(),
    notulen: document.getElementById("meetingNotulen").value.trim(),
    result: document.getElementById("meetingResult").value.trim(),
    status: document.getElementById("meetingStatus").value,
    timeLabel: new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date()),
    createdAt: editingMeetingId !== null
      ? (meetings.find((item) => item.id === editingMeetingId)?.createdAt || Date.now())
      : Date.now(),
    fileName: file ? file.name : "",
    fileType: file ? file.type : ""
  };
  if (editingMeetingId !== null) {
    const existing = meetings.find((item) => item.id === editingMeetingId);
    if (existing) {
      if (!file) {
        updatedMeeting.fileName = existing.fileName || "";
        updatedMeeting.fileType = existing.fileType || "";
      }
      Object.assign(existing, updatedMeeting);
    }
  } else {
    meetings.push({ id, ...updatedMeeting });
  }
  if (file) await saveAttachment(id, file);
  saveMeetings();
  closeMeetingModal();
  renderMeetings();
});

document.getElementById("meetingList").addEventListener("click", (event) => {
  const detailButton = event.target.closest("[data-detail-meeting]");
  if (detailButton) {
    openMeetingDetail(Number(detailButton.dataset.detailMeeting));
    return;
  }
  const downloadButton = event.target.closest("[data-download-meeting]");
  if (downloadButton) {
    getAttachment(Number(downloadButton.dataset.downloadMeeting)).then((file) => {
      if (!file) {
        alert("Lampiran tidak ditemukan.");
        return;
      }
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    return;
  }

  const deleteButton = event.target.closest("[data-delete-meeting]");
  if (!deleteButton || currentRole !== "admin") return;
  if (confirm("Hapus hasil rapat ini?")) {
    const id = Number(deleteButton.dataset.deleteMeeting);
    deleteAttachment(id);
    meetings = meetings.filter((item) => item.id !== id);
    saveMeetings();
    renderMeetings();
  }
});

document.getElementById("addAttendanceButton").addEventListener("click", () => {
  meetingAttendance.push({ name: "", division: "" });
  renderMeetingAttendance();
  const inputs = document.querySelectorAll(".attendance-name");
  inputs[inputs.length - 1]?.focus();
});

document.getElementById("meetingAttendanceList").addEventListener("input", (event) => {
  const field = event.target.dataset.attendanceField;
  const index = Number(event.target.dataset.attendanceIndex);
  if (!field || Number.isNaN(index) || !meetingAttendance[index]) return;
  meetingAttendance[index][field] = event.target.value;
  document.getElementById("meetingParticipants").value = meetingAttendance.map((person) => person.name ? `${person.name}${person.division ? ` (${person.division})` : ""}` : "").filter(Boolean).join(", ");
});

document.getElementById("meetingAttendanceList").addEventListener("click", (event) => {
  const removeButton = event.target.closest("[data-remove-attendance]");
  if (!removeButton) return;
  meetingAttendance.splice(Number(removeButton.dataset.removeAttendance), 1);
  renderMeetingAttendance();
});

document.getElementById("documentForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (currentRole !== "admin") return;
  const type = document.getElementById("entryType").value;
  const status = document.getElementById("docStatus").value;
  const id = Date.now();
  const file = document.getElementById("docFile").files[0];
  const updatedData = {
    type,
    number: document.getElementById("docNumber").value.trim() || "-",
    title: document.getElementById("docTitle").value.trim(),
    date: document.getElementById("docDate").value,
    status: type === "agenda" && status === "Diproses" ? "Terjadwal" : status,
    sender: type === "agenda"
      ? document.getElementById("docLocation").value.trim()
      : document.getElementById("docSender").value.trim(),
    time: type === "agenda" ? document.getElementById("docTime").value : "",
    note: document.getElementById("docNote").value.trim(),
    category: type === "keluar" ? document.getElementById("outgoingCategory").value : "",
    attendance: type === "masuk" ? document.getElementById("docAttendance").value.trim() : ""
  };
  if (editingAgendaId !== null) {
    const item = documents.find((documentItem) => documentItem.id === editingAgendaId);
    if (item) Object.assign(item, updatedData);
    saveDocuments();
    closeModal();
    renderAll();
    return;
  }
  documents.push({
    id,
    type,
    number: document.getElementById("docNumber").value.trim() || "-",
    title: document.getElementById("docTitle").value.trim(),
    date: document.getElementById("docDate").value,
    status: type === "agenda" && status === "Diproses" ? "Terjadwal" : status,
    sender: type === "agenda"
      ? document.getElementById("docLocation").value.trim()
      : document.getElementById("docSender").value.trim(),
    time: type === "agenda" ? document.getElementById("docTime").value : "",
    note: document.getElementById("docNote").value.trim(),
    category: type === "keluar" ? document.getElementById("outgoingCategory").value : "",
    attendance: type === "masuk" ? document.getElementById("docAttendance").value.trim() : "",
    fileName: file ? file.name : "",
    fileType: file ? file.type : ""
  });
  if (file) await saveAttachment(id, file);
  saveDocuments();
  closeModal();
  renderAll();
});

document.getElementById("documentTable").addEventListener("click", (event) => {
  const attendanceButton = event.target.closest("[data-attendance]");
  if (attendanceButton) {
    if (currentRole !== "admin") return;
    const id = Number(attendanceButton.dataset.attendance);
    const item = documents.find((documentItem) => documentItem.id === id);
    if (!item) return;
    const names = prompt("Siapa yang hadir?", item.attendance || "");
    if (names !== null) {
      item.attendance = names.trim();
      if (names.trim()) item.status = "Hadir";
      saveDocuments();
      renderAll();
    }
    return;
  }
  const downloadButton = event.target.closest("[data-download]");
  if (downloadButton) {
    const id = Number(downloadButton.dataset.download);
    getAttachment(id).then((file) => {
      if (!file) {
        alert("Lampiran tidak ditemukan.");
        return;
      }
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    return;
  }

  const button = event.target.closest("[data-delete]");
  if (!button || currentRole !== "admin") return;
  if (confirm("Hapus dokumen ini?")) {
    deleteAttachment(Number(button.dataset.delete));
    documents = documents.filter((item) => item.id !== Number(button.dataset.delete));
    saveDocuments();
    renderAll();
  }
});

document.getElementById("calendarGrid").addEventListener("click", (event) => {
  const agendaEvent = event.target.closest("[data-agenda-id]");
  if (agendaEvent && agendaEvent.dataset.agendaId && currentRole === "admin") {
    openAgendaEditor(Number(agendaEvent.dataset.agendaId));
    return;
  }
  const cell = event.target.closest(".calendar-cell");
  if (!cell) return;
  showCalendarDetails(cell.dataset.date);
});

document.getElementById("calendarDayDetails").addEventListener("click", (event) => {
  const detailItem = event.target.closest("[data-detail-agenda-id]");
  if (detailItem && currentRole === "admin") {
    openAgendaEditor(Number(detailItem.dataset.detailAgendaId));
  }
});
document.getElementById("prevMonth").addEventListener("click", () => {
  calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1);
  renderCalendar();
});
document.getElementById("nextMonth").addEventListener("click", () => {
  calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1);
  renderCalendar();
});
document.getElementById("todayBtn").addEventListener("click", () => {
  calendarDate = new Date(today.getFullYear(), today.getMonth(), 1);
  renderCalendar();
});

document.getElementById("deleteAgendaModal").addEventListener("click", () => {
  if (editingAgendaId === null) return;
  if (confirm("Hapus agenda ini?")) {
    documents = documents.filter((item) => item.id !== editingAgendaId);
    saveDocuments();
    closeModal();
    renderAll();
  }
});

function renderAll() {
  renderDashboard();
  renderTable();
  renderCalendar();
  renderMeetings();
  renderTemplates();
}

function setupLogin() {
  const loginScreen = document.getElementById("loginScreen");
  const loginForm = document.getElementById("loginForm");
  const loginError = document.getElementById("loginError");
  const passwordInput = document.getElementById("loginPassword");
  const sidebar = document.querySelector(".sidebar");
  const closeSidebar = () => sidebar.classList.remove("open");
  document.getElementById("mobileMenuButton").addEventListener("click", () => sidebar.classList.add("open"));
  document.getElementById("sidebarClose").addEventListener("click", closeSidebar);
  document.querySelectorAll(".nav-item").forEach((item) => item.addEventListener("click", closeSidebar));
  const applyRole = () => {
    document.body.classList.toggle("read-only", currentRole !== "admin");
    const openAddModal = document.getElementById("openAddModal");
    if (openAddModal) openAddModal.hidden = currentRole !== "admin" || document.getElementById("dashboardPage").classList.contains("active");
    const addTemplateButton = document.getElementById("addTemplateButton");
    if (addTemplateButton) addTemplateButton.hidden = currentRole !== "admin";
    const profileRole = document.querySelector(".profile span");
    if (profileRole) profileRole.textContent = currentRole === "admin" ? "Administrator" : "Mode lihat saja";
  };

  if (window.firebase && window.SEKRE_FIREBASE_CONFIG) {
    if (!firebase.apps.length) firebase.initializeApp(window.SEKRE_FIREBASE_CONFIG);
    firebase.auth().onAuthStateChanged((user) => {
      if (user) {
        sessionStorage.setItem(LOGIN_SESSION_KEY, "true");
        currentRole = user.email === "kato57819@gmail.com"
          ? "admin"
          : "viewer";
        sessionStorage.setItem("sekre_role", currentRole);
        applyRole();
        loginScreen.classList.add("hidden");
        syncDatabase();
      } else {
        sessionStorage.removeItem(LOGIN_SESSION_KEY);
        sessionStorage.removeItem("sekre_role");
        currentRole = "viewer";
        applyRole();
        loginScreen.classList.remove("hidden");
      }
    });
  } else if (sessionStorage.getItem(LOGIN_SESSION_KEY) === "true") {
    currentRole = sessionStorage.getItem("sekre_role") || "viewer";
    applyRole();
    loginScreen.classList.add("hidden");
  } else {
    applyRole();
    loginScreen.classList.remove("hidden");
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const username = document.getElementById("loginUsername").value.trim();
    const password = passwordInput.value;
    if (username === LOGIN_USERNAME && (password === LOGIN_PASSWORD || password === VIEWER_PASSWORD)) {
      try {
        if (window.firebase && window.SEKRE_FIREBASE_CONFIG) {
          const email = password === LOGIN_PASSWORD
            ? "kato57819@gmail.com"
            : "kato57819+viewer@gmail.com";
          await firebase.auth().signInWithEmailAndPassword(email, password);
        }
        sessionStorage.setItem(LOGIN_SESSION_KEY, "true");
        currentRole = password === LOGIN_PASSWORD ? "admin" : "viewer";
        sessionStorage.setItem("sekre_role", currentRole);
        applyRole();
        loginError.hidden = true;
        loginScreen.classList.add("hidden");
        document.getElementById("loginUsername").value = "";
        passwordInput.value = "";
        return;
      } catch {
        loginError.hidden = false;
      }
    }
    loginError.hidden = false;
    passwordInput.select();
  });

  document.getElementById("togglePassword").addEventListener("click", () => {
    const isPassword = passwordInput.type === "password";
    passwordInput.type = isPassword ? "text" : "password";
  });

  document.getElementById("logoutButton").addEventListener("click", async () => {
    sessionStorage.removeItem(LOGIN_SESSION_KEY);
    sessionStorage.removeItem("sekre_role");
    if (window.firebase && firebase.apps.length) await firebase.auth().signOut();
    loginScreen.classList.remove("hidden");
  });
}

async function syncDatabase() {
  try {
    if (window.firebase && window.SEKRE_FIREBASE_CONFIG) {
      if (!firebase.apps.length) firebase.initializeApp(window.SEKRE_FIREBASE_CONFIG);
      const db = firebase.firestore();
      const snapshot = await db.collection("sekre").doc("shared").get();
      if (snapshot.exists) {
        const data = snapshot.data();
        documents = Array.isArray(data.documents) ? data.documents : seedDocuments;
        meetings = Array.isArray(data.meetings) ? data.meetings : [];
        customTemplates = Array.isArray(data.templates) ? data.templates : [];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
        localStorage.setItem(MEETING_KEY, JSON.stringify(meetings));
        renderAll();
      }
      db.collection("sekre").doc("shared").onSnapshot((remoteSnapshot) => {
        if (!remoteSnapshot.exists) return;
        const remoteData = remoteSnapshot.data();
        documents = Array.isArray(remoteData.documents) ? remoteData.documents : documents;
        meetings = Array.isArray(remoteData.meetings) ? remoteData.meetings : meetings;
        customTemplates = Array.isArray(remoteData.templates) ? remoteData.templates : customTemplates;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
        localStorage.setItem(MEETING_KEY, JSON.stringify(meetings));
        renderAll();
      });
      if (!snapshot.exists) await saveCloudData();
      return;
    }

    const response = await fetch("/api/data");
    if (!response.ok) throw new Error("Database tidak dapat dibuka");
    const data = await response.json();
    const serverHasDocuments = Array.isArray(data.documents) && data.documents.length > 0;
    const serverHasMeetings = Array.isArray(data.meetings) && data.meetings.length > 0;
    const hasLocalDocuments = Boolean(localStorage.getItem(STORAGE_KEY));
    const hasLocalMeetings = Boolean(localStorage.getItem(MEETING_KEY));

    if (serverHasDocuments) {
      documents = data.documents;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
    } else if (hasLocalDocuments) {
      saveDocuments();
    } else {
      documents = seedDocuments;
      saveDocuments();
    }

    if (serverHasMeetings) {
      meetings = data.meetings;
      localStorage.setItem(MEETING_KEY, JSON.stringify(meetings));
    } else if (hasLocalMeetings) {
      saveMeetings();
    } else {
      meetings = [];
      saveMeetings();
    }

    renderAll();
  } catch {
    localStorage.setItem("sekre_sync_error", "Database tidak dapat tersambung");
  }
}

renderAll();
setupLogin();
