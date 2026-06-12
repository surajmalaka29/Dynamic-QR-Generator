/* ═══════════════════════════════════════════════════════════════════════════
   QRFlow — Client-Side Application Logic
   ═══════════════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // ── DOM References ──────────────────────────────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const tabButtons = $$('.tab');
  const panels = $$('.panel');

  // Create panel
  const createForm = $('#create-form');
  const createTitleInput = $('#create-title');
  const createUrlInput = $('#create-url');
  const btnGenerate = $('#btn-generate');
  const createResult = $('#create-result');
  const qrCanvas = $('#qr-canvas');
  const shortLinkText = $('#short-link-text');
  const qrIdText = $('#qr-id-text');
  const targetUrlText = $('#target-url-text');
  const clicksText = $('#clicks-text');
  const btnCopy = $('#btn-copy');
  const btnDownload = $('#btn-download');

  // Update panel
  const updateForm = $('#update-form');
  const updateIdInput = $('#update-id');
  const updateUrlInput = $('#update-url');
  const updateNameInput = $('#update-name');
  const btnUpdate = $('#btn-update');
  const updateResult = $('#update-result');
  const updateMsg = $('#update-msg');
  const updatedId = $('#updated-id');
  const updatedNameText = $('#updated-name-text');
  const updatedUrl = $('#updated-url');
  const updatedClicks = $('#updated-clicks');

  // Modal elements
  const qrModal = $('#qr-modal');
  const modalClose = $('#modal-close');
  const modalQrContainer = $('#modal-qr-container');
  const modalTitle = $('#modal-title');

  // Toast
  const toast = $('#toast');

  // QRCode instance
  let qrInstance = null;

  // ── Tab Switching ───────────────────────────────────────────────────────
  tabButtons.forEach((tab) => {
    tab.addEventListener('click', () => {
      // Deactivate all
      tabButtons.forEach((t) => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      panels.forEach((p) => {
        p.classList.remove('active');
        p.hidden = true;
      });

      // Activate clicked
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      const panel = $(
        `#${tab.getAttribute('aria-controls')}`
      );
      panel.classList.add('active');
      panel.hidden = false;
    });
  });

  // ── Toast Helper ────────────────────────────────────────────────────────
  let toastTimer;
  function showToast(message, type = 'success') {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.className = `toast ${type}`;
    // Force reflow for re-animation
    void toast.offsetWidth;
    toast.classList.add('show');
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 3000);
  }

  // ── Loading Button Helper ───────────────────────────────────────────────
  function setLoading(btn, loading) {
    if (loading) {
      btn.classList.add('loading');
      btn.disabled = true;
    } else {
      btn.classList.remove('loading');
      btn.disabled = false;
    }
  }

  // ── CREATE QR Code ──────────────────────────────────────────────────────
  createForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const targetUrl = createUrlInput.value.trim();
    const title = createTitleInput.value.trim();
    if (!targetUrl) return;

    setLoading(btnGenerate, true);

    try {
      const res = await fetch('/api/qr/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUrl, title }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to create QR code.');
      }

      // Render QR Code
      qrCanvas.innerHTML = '';
      qrInstance = new QRCode(qrCanvas, {
        text: data.shortLink,
        width: 156,
        height: 156,
        colorDark: '#1a1a2e',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.H,
      });

      // Populate meta
      shortLinkText.textContent = data.shortLink;
      qrIdText.textContent = data.qrId;
      targetUrlText.textContent = data.targetUrl;
      targetUrlText.href = data.targetUrl;
      clicksText.textContent = data.clicks;

      // Show result
      createResult.classList.remove('hidden');
      createResult.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

      showToast('QR code created successfully!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(btnGenerate, false);
    }
  });

  // ── COPY Short Link ─────────────────────────────────────────────────────
  btnCopy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(shortLinkText.textContent);
      showToast('Short link copied to clipboard!', 'success');
    } catch {
      showToast('Failed to copy — try selecting manually.', 'error');
    }
  });

  // ── DOWNLOAD QR as PNG ──────────────────────────────────────────────────
  btnDownload.addEventListener('click', () => {
    const canvas = qrCanvas.querySelector('canvas');
    if (!canvas) {
      showToast('No QR code to download.', 'error');
      return;
    }

    // Create a larger canvas with padding and branding
    const pad = 32;
    const size = canvas.width + pad * 2;
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = size;
    exportCanvas.height = size;
    const ctx = exportCanvas.getContext('2d');

    // White background with rounded look
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    // Draw QR in center
    ctx.drawImage(canvas, pad, pad);

    const link = document.createElement('a');
    link.download = `qrflow-${qrIdText.textContent}.png`;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();

    showToast('QR code downloaded!', 'success');
  });

  // ── UPDATE (Rewrite) QR Code ────────────────────────────────────────────
  updateForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const qrId = updateIdInput.value.trim();
    const targetUrl = updateUrlInput.value.trim();
    const title = updateNameInput.value.trim();
    
    if (!qrId) return;
    if (!targetUrl && !title) {
      showToast('Please provide a new URL or Name.', 'error');
      return;
    }

    setLoading(btnUpdate, true);

    try {
      const payload = {};
      if (targetUrl) payload.targetUrl = targetUrl;
      if (title) payload.title = title;

      const res = await fetch(`/api/qr/update/${encodeURIComponent(qrId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to update QR code.');
      }

      // Populate success state
      updateMsg.textContent = data.message;
      updatedId.textContent = data.qrId;
      updatedNameText.textContent = data.title || 'Unnamed';
      
      if (data.targetUrl) {
        updatedUrl.textContent = data.targetUrl;
        updatedUrl.href = data.targetUrl;
        updatedUrl.parentElement.style.display = 'block';
      } else {
        updatedUrl.parentElement.style.display = 'none';
      }
      
      updatedClicks.textContent = data.clicks;

      // Show result
      updateResult.classList.remove('hidden');
      updateResult.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

      showToast('Destination updated!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(btnUpdate, false);
    }
  });

  // ── DASHBOARD ──────────────────────────────────────────────────────────
  const dashboardEmpty = $('#dashboard-empty');
  const dashboardNoResults = $('#dashboard-no-results');
  const dashboardLoading = $('#dashboard-loading');
  const dashboardTableWrap = $('#dashboard-table-wrap');
  const qrTableBody = $('#qr-table-body');
  const btnRefresh = $('#btn-refresh');
  const searchInput = $('#dashboard-search');
  const searchCount = $('#search-count');

  // Cached data for client-side filtering
  let allQrData = [];

  /**
   * Format a date string to a readable short format.
   */
  function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  /**
   * Fetch all QR codes and render the table.
   */
  async function loadDashboard() {
    // Show loading, hide others
    dashboardLoading.classList.remove('hidden');
    dashboardEmpty.classList.add('hidden');
    dashboardNoResults.classList.add('hidden');
    dashboardTableWrap.classList.add('hidden');

    try {
      const res = await fetch('/api/qr/all');
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Failed to load QR codes.');

      dashboardLoading.classList.add('hidden');
      allQrData = data;

      if (data.length === 0) {
        dashboardEmpty.classList.remove('hidden');
        searchInput.value = '';
        searchCount.textContent = '';
        return;
      }

      // Apply current search filter
      applySearch();
    } catch (err) {
      dashboardLoading.classList.add('hidden');
      showToast(err.message, 'error');
    }
  }

  /**
   * Filter and render based on current search query.
   */
  function applySearch() {
    const query = searchInput.value.trim().toLowerCase();

    let filtered = allQrData;
    if (query) {
      filtered = allQrData.filter((item) =>
        (item.title || '').toLowerCase().includes(query) ||
        item.targetUrl.toLowerCase().includes(query) ||
        item.qrId.toLowerCase().includes(query)
      );
    }

    // Update search count
    if (query) {
      searchCount.textContent = `${filtered.length} of ${allQrData.length}`;
    } else {
      searchCount.textContent = '';
    }

    if (filtered.length === 0 && allQrData.length > 0) {
      dashboardTableWrap.classList.add('hidden');
      dashboardNoResults.classList.remove('hidden');
      return;
    }

    dashboardNoResults.classList.add('hidden');
    renderTable(filtered);
    dashboardTableWrap.classList.remove('hidden');
  }

  /**
   * Render QR codes into the table body.
   */
  function renderTable(items) {
    qrTableBody.innerHTML = '';

    items.forEach((item) => {
      const tr = document.createElement('tr');
      tr.dataset.qrId = item.qrId;

      const titleHtml = item.title
        ? `<span title="${item.title}">${item.title}</span>`
        : `<span class="no-title">Unnamed</span>`;

      tr.innerHTML = `
        <td class="cell-title" data-label="Name">${titleHtml}</td>
        <td class="cell-id" data-label="QR ID">${item.qrId}</td>
        <td class="cell-url" data-label="URL">
          <a href="${item.targetUrl}" target="_blank" rel="noopener noreferrer" title="${item.targetUrl}">${item.targetUrl}</a>
        </td>
        <td class="cell-clicks" data-label="Clicks">
          <span class="clicks-badge">${item.clicks}</span>
        </td>
        <td class="cell-date" data-label="Created">${formatDate(item.createdAt)}</td>
        <td data-label="Actions">
          <div class="cell-actions">
            <button class="btn-table edit" title="Edit URL" data-action="edit" data-id="${item.qrId}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              Edit
            </button>
            <button class="btn-table copy" title="Copy short link" data-action="copy" data-link="${item.shortLink}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              Copy
            </button>
            <button class="btn-table view" title="View QR" data-action="view" data-id="${item.qrId}" data-link="${item.shortLink}" data-title="${item.title || item.qrId}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              View
            </button>
            <button class="btn-table download" title="Download QR" data-action="download" data-id="${item.qrId}" data-link="${item.shortLink}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              Download
            </button>
            <button class="btn-table delete" title="Delete QR code" data-action="delete" data-id="${item.qrId}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              Delete
            </button>
          </div>
        </td>
      `;

      qrTableBody.appendChild(tr);
    });

    // Row count footer
    const existingCount = dashboardTableWrap.querySelector('.row-count');
    if (existingCount) existingCount.remove();
    const countDiv = document.createElement('div');
    countDiv.className = 'row-count';
    countDiv.textContent = `${items.length} QR code${items.length !== 1 ? 's' : ''} total`;
    dashboardTableWrap.appendChild(countDiv);
  }

  /**
   * Handle table action clicks (edit, copy, delete) via event delegation.
   */
  qrTableBody.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    const action = btn.dataset.action;

    if (action === 'download') {
      const qrId = btn.dataset.id;
      const shortLink = btn.dataset.link;
      
      // Generate QR off-screen
      const tempDiv = document.createElement('div');
      new QRCode(tempDiv, {
        text: shortLink,
        width: 156,
        height: 156,
        colorDark: '#1a1a2e',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.H,
      });

      // Wait briefly for qrcode.js to finish appending the canvas
      setTimeout(() => {
        const canvas = tempDiv.querySelector('canvas');
        if (!canvas) {
          showToast('Failed to generate QR for download.', 'error');
          return;
        }

        const pad = 32;
        const size = canvas.width + pad * 2;
        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = size;
        exportCanvas.height = size;
        const ctx = exportCanvas.getContext('2d');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(canvas, pad, pad);

        const link = document.createElement('a');
        link.download = `qrflow-${qrId}.png`;
        link.href = exportCanvas.toDataURL('image/png');
        link.click();

        showToast('QR code downloaded!', 'success');
      }, 50);

      return;
    }

    if (action === 'view') {
      const shortLink = btn.dataset.link;
      const title = btn.dataset.title;

      modalTitle.textContent = title;
      modalQrContainer.innerHTML = '';
      
      new QRCode(modalQrContainer, {
        text: shortLink,
        width: 256,
        height: 256,
        colorDark: '#1a1a2e',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.H,
      });

      qrModal.classList.remove('hidden');
      return;
    }

    if (action === 'copy') {
      try {
        await navigator.clipboard.writeText(btn.dataset.link);
        showToast('Short link copied!', 'success');
      } catch {
        showToast('Failed to copy.', 'error');
      }
      return;
    }

    if (action === 'delete') {
      const qrId = btn.dataset.id;
      if (!confirm(`Delete QR code "${qrId}"? This cannot be undone.`)) return;

      try {
        const res = await fetch(`/api/qr/delete/${encodeURIComponent(qrId)}`, {
          method: 'DELETE',
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        showToast('QR code deleted.', 'success');
        loadDashboard();
      } catch (err) {
        showToast(err.message, 'error');
      }
      return;
    }

    if (action === 'edit') {
      const qrId = btn.dataset.id;
      const row = btn.closest('tr');
      const urlCell = row.querySelector('.cell-url');
      const currentUrl = urlCell.querySelector('a').href;

      // Replace cell content with inline edit
      urlCell.innerHTML = `
        <input class="inline-edit-input" type="url" value="${currentUrl}" spellcheck="false" />
        <div class="inline-edit-actions">
          <button class="btn-save" data-save-id="${qrId}">Save</button>
          <button class="btn-cancel">Cancel</button>
        </div>
      `;

      const input = urlCell.querySelector('.inline-edit-input');
      input.focus();
      input.select();

      // Save handler
      urlCell.querySelector('.btn-save').addEventListener('click', async () => {
        const newUrl = input.value.trim();
        if (!newUrl) return;

        try {
          const res = await fetch(`/api/qr/update/${encodeURIComponent(qrId)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ targetUrl: newUrl }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error);

          showToast('URL updated!', 'success');
          loadDashboard();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      // Cancel handler
      urlCell.querySelector('.btn-cancel').addEventListener('click', () => {
        urlCell.innerHTML = `<a href="${currentUrl}" target="_blank" rel="noopener noreferrer" title="${currentUrl}">${currentUrl}</a>`;
      });

      // Enter to save, Escape to cancel
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          urlCell.querySelector('.btn-save').click();
        } else if (ev.key === 'Escape') {
          urlCell.querySelector('.btn-cancel').click();
        }
      });

      return;
    }
  });

  // Live search
  searchInput.addEventListener('input', () => {
    applySearch();
  });

  // Refresh button
  btnRefresh.addEventListener('click', () => {
    loadDashboard();
  });

  // Modal logic
  modalClose.addEventListener('click', () => {
    qrModal.classList.add('hidden');
  });

  qrModal.addEventListener('click', (e) => {
    if (e.target === qrModal) {
      qrModal.classList.add('hidden');
    }
  });

  // Load dashboard when the Dashboard tab is activated
  const dashboardTab = $('#tab-dashboard');
  dashboardTab.addEventListener('click', () => {
    loadDashboard();
  });

})();

