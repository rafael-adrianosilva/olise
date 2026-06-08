// ═══════════════════════════════════════════════
// YT2MP3 — Frontend Logic
// ═══════════════════════════════════════════════

(function () {
  'use strict';

  // ── Elementos ──────────────────────────────
  const urlInput = document.getElementById('urlInput');
  const linkCount = document.getElementById('linkCount');
  const btnConvert = document.getElementById('btnConvert');
  const btnClear = document.getElementById('btnClear');
  const btnDownloadAll = document.getElementById('btnDownloadAll');
  const resultsSection = document.getElementById('resultsSection');
  const jobsList = document.getElementById('jobsList');
  const statusSummary = document.getElementById('statusSummary');
  const bgParticles = document.getElementById('bgParticles');

  // ── Estado ─────────────────────────────────
  let jobs = []; // Array de objetos { id, url, title, status, error }
  let isProcessing = false;

  // ── Inicialização ──────────────────────────
  init();

  function init() {
    createParticles();
    bindEvents();
  }

  // ── Partículas de fundo ────────────────────
  function createParticles() {
    for (let i = 0; i < 20; i++) {
      const particle = document.createElement('div');
      particle.className = 'particle';
      particle.style.left = Math.random() * 100 + '%';
      particle.style.top = Math.random() * 100 + '%';
      particle.style.animationDelay = Math.random() * 4 + 's';
      particle.style.animationDuration = (3 + Math.random() * 3) + 's';
      bgParticles.appendChild(particle);
    }
  }

  // ── Eventos ────────────────────────────────
  function bindEvents() {
    urlInput.addEventListener('input', updateLinkCount);
    btnConvert.addEventListener('click', startProcess);
    btnClear.addEventListener('click', clearInput);
    btnDownloadAll.addEventListener('click', downloadAll);

    // Ctrl+Enter para converter
    urlInput.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.key === 'Enter') {
        startProcess();
      }
    });
  }

  // ── Contar links ───────────────────────────
  function updateLinkCount() {
    const urls = getUrls();
    linkCount.textContent = urls.length;
  }

  function getUrls() {
    return urlInput.value
      .split('\n')
      .map(u => u.trim())
      .filter(u => u.length > 0);
  }

  // ── Limpar input ───────────────────────────
  function clearInput() {
    urlInput.value = '';
    updateLinkCount();
    urlInput.focus();
  }

  // ── Iniciar processo (buscar info) ─────────
  async function startProcess() {
    if (isProcessing) return;

    const urls = getUrls();
    if (urls.length === 0) {
      shakeElement(urlInput);
      urlInput.focus();
      return;
    }

    // Validar URLs básica
    const invalidUrls = urls.filter(u => !isYouTubeUrl(u));
    if (invalidUrls.length > 0) {
      alert(`Links inválidos detectados:\n\n${invalidUrls.join('\n')}\n\nUse links do YouTube válidos.`);
      return;
    }

    if (urls.length > 20) {
      alert('Máximo de 20 links por vez.');
      return;
    }

    isProcessing = true;
    btnConvert.disabled = true;
    btnConvert.innerHTML = '<span class="spinner"></span> Processando...';

    showResults();

    // Limpar jobs antigos na tela
    jobsList.innerHTML = '';
    jobs = [];

    // Criar os jobs
    urls.forEach((url, index) => {
      const id = 'job_' + Date.now() + '_' + index;
      const job = {
        id,
        url,
        title: 'Buscando informações...',
        status: 'queue', // queue | converting | done | error
        error: ''
      };
      jobs.push(job);
      renderJobCard(job);
    });

    updateSummary();

    // Processar cada job de forma assíncrona concorrente
    const promises = jobs.map(async (job) => {
      try {
        // Atualiza para 'converting' quando inicia o request
        updateJobState(job.id, { status: 'converting', title: 'Carregando metadados...' });

        const response = await fetch(`/api/info?url=${encodeURIComponent(job.url)}`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Erro ao carregar detalhes.');
        }

        updateJobState(job.id, {
          status: 'done',
          title: data.title || 'Música do YouTube',
          duration: data.duration
        });

      } catch (err) {
        updateJobState(job.id, {
          status: 'error',
          title: 'Falha ao processar link',
          error: err.message
        });
      }
    });

    await Promise.all(promises);

    isProcessing = false;
    btnConvert.disabled = false;
    btnConvert.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
        <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>
      </svg>
      Converter para MP3
    `;

    updateSummary();
  }

  // ── Validação de URL do YouTube ────────────
  function isYouTubeUrl(url) {
    return /^(https?:\/\/)?(www\.)?(youtube\.com\/(watch\?v=|shorts\/)|youtu\.be\/|music\.youtube\.com\/watch\?v=)/i.test(url);
  }

  // ── Mostrar seção de resultados ────────────
  function showResults() {
    resultsSection.style.display = 'block';
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ── Renderizar Job Card Inicial ────────────
  function renderJobCard(job) {
    const card = document.createElement('div');
    card.className = 'job-card';
    card.id = `job-${job.id}`;
    card.innerHTML = `
      <div class="job-status-icon queue" id="icon-${job.id}">⏳</div>
      <div class="job-info">
        <div class="job-title" id="title-${job.id}">${escapeHtml(job.title)}</div>
        <div class="job-url" id="url-${job.id}">${escapeHtml(truncateUrl(job.url))}</div>
        <div class="job-status-text queue" id="status-${job.id}">Na fila</div>
        <div class="job-progress">
          <div class="job-progress-bar" id="progress-${job.id}" style="width: 15%"></div>
        </div>
      </div>
      <div class="job-actions" id="actions-${job.id}"></div>
    `;
    jobsList.appendChild(card);
  }

  // ── Atualizar Estado do Job Card ───────────
  function updateJobState(id, updates) {
    const job = jobs.find(j => j.id === id);
    if (!job) return;

    Object.assign(job, updates);

    const card = document.getElementById(`job-${id}`);
    const icon = document.getElementById(`icon-${id}`);
    const titleEl = document.getElementById(`title-${id}`);
    const statusEl = document.getElementById(`status-${id}`);
    const progressEl = document.getElementById(`progress-${id}`);
    const actionsEl = document.getElementById(`actions-${id}`);

    if (!card) return;

    // Atualizar UI baseado no status
    icon.className = `job-status-icon ${job.status}`;
    statusEl.className = `job-status-text ${job.status}`;

    if (job.status === 'converting') {
      icon.textContent = '🔄';
      statusEl.textContent = 'Obtendo informações...';
      titleEl.textContent = job.title;
      progressEl.style.width = '50%';
      progressEl.className = 'job-progress-bar';
    } else if (job.status === 'done') {
      icon.textContent = '✅';
      statusEl.textContent = 'Pronto para download!';
      titleEl.textContent = job.title;
      progressEl.style.width = '100%';
      progressEl.className = 'job-progress-bar done';

      // Adicionar botão de download direto se não existir
      if (actionsEl.children.length === 0) {
        const btn = document.createElement('button');
        btn.className = 'btn btn-download btn-sm';
        btn.innerHTML = `
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>
          </svg>
          Baixar MP3
        `;
        btn.addEventListener('click', () => downloadFile(job.url));
        actionsEl.appendChild(btn);
      }
    } else if (job.status === 'error') {
      icon.textContent = '❌';
      statusEl.textContent = 'Erro';
      titleEl.textContent = job.title;
      progressEl.style.width = '100%';
      progressEl.className = 'job-progress-bar error';

      // Remover botões se existirem
      actionsEl.innerHTML = '';

      // Mostrar mensagem de erro abaixo se não existir
      const existingError = card.querySelector('.job-error-msg');
      if (!existingError) {
        const errDiv = document.createElement('div');
        errDiv.className = 'job-error-msg';
        errDiv.textContent = job.error || 'Erro desconhecido';
        card.querySelector('.job-info').appendChild(errDiv);
      }
    }

    updateSummary();
  }

  // ── Atualizar resumo geral ─────────────────
  function updateSummary() {
    const doneCount = jobs.filter(j => j.status === 'done').length;
    const errorCount = jobs.filter(j => j.status === 'error').length;
    const pendingCount = jobs.filter(j => j.status === 'queue' || j.status === 'converting').length;

    statusSummary.textContent = `${doneCount} pronto(s) · ${pendingCount} pendente(s) · ${errorCount} erro(s)`;

    if (doneCount > 1) {
      btnDownloadAll.style.display = 'inline-flex';
    } else {
      btnDownloadAll.style.display = 'none';
    }
  }

  // ── Baixar arquivo via streaming ───────────
  function downloadFile(url) {
    const link = document.createElement('a');
    link.href = `/api/download?url=${encodeURIComponent(url)}`;
    link.download = '';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // ── Baixar todos ───────────────────────────
  function downloadAll() {
    const readyJobs = jobs.filter(j => j.status === 'done');
    readyJobs.forEach((job, index) => {
      // Pequeno timeout para evitar bloqueio de múltiplos downloads pelo navegador
      setTimeout(() => {
        downloadFile(job.url);
      }, index * 800);
    });
  }

  // ── Helpers ────────────────────────────────
  function truncateUrl(url) {
    if (url.length > 60) {
      return url.substring(0, 57) + '...';
    }
    return url;
  }

  function shakeElement(el) {
    el.style.animation = 'none';
    el.offsetHeight; // trigger reflow
    el.style.animation = 'shake 0.4s ease-in-out';
    setTimeout(() => { el.style.animation = ''; }, 400);
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Adicionar animação de shake via CSS inline
  const shakeStyle = document.createElement('style');
  shakeStyle.textContent = `
    @keyframes shake {
      0%, 100% { transform: translateX(0); }
      20% { transform: translateX(-8px); }
      40% { transform: translateX(8px); }
      60% { transform: translateX(-4px); }
      80% { transform: translateX(4px); }
    }
  `;
  document.head.appendChild(shakeStyle);

})();
