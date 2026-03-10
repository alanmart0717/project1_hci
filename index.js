let pendingRatingIdx = null;
let pendingRemoveIdx = null;
let debounceTimer = null;

  /* ── Helpers ── */
  function starsDisplay(rating) {
    if (rating === null) return '';
    let s = '';
    for (let i = 1; i <= 5; i++) {
      if (rating >= i) s += '★';
      else if (rating >= i - 0.5) s += '½';
      else s += '☆';
    }
    return s + ` (${rating})`;
  }

  /* ── Open Library Search ── */
  function debounceSearch() {
    clearTimeout(debounceTimer);
    const q = document.getElementById('book-search-input').value.trim();
    if (!q) { clearResults(); return; }
    debounceTimer = setTimeout(() => searchOpenLibrary(q), 500);
  }

  function clearResults() {
    document.getElementById('results-list').innerHTML = '';
    document.getElementById('no-results-add').style.display = 'none';
  }

  async function searchOpenLibrary(q) {
    const spinner = document.getElementById('spinner');
    const resultsList = document.getElementById('results-list');
    const noResultsMsg = document.getElementById('no-results-add');

    spinner.style.display = 'block';
    resultsList.innerHTML = '';
    noResultsMsg.style.display = 'none';

    try {
      const res = await fetch(`https://openlibrary.org/search.json?title=${encodeURIComponent(q)}&limit=10&fields=key,title,author_name,subject,series,cover_i,first_publish_year`);
      const data = await res.json();
      spinner.style.display = 'none';

      if (!data.docs || data.docs.length === 0) {
        noResultsMsg.style.display = 'block';
        return;
      }

      data.docs.forEach(doc => {
        const title  = doc.title || 'Unknown Title';
        const author = doc.author_name ? doc.author_name[0] : 'Unknown Author';
        const genre  = doc.subject ? doc.subject[0] : 'General';
        const series = doc.series ? doc.series[0] : 'Standalone';
        const year   = doc.first_publish_year ? `First published ${doc.first_publish_year}` : '';
        const cover  = doc.cover_i
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
          : 'https://placehold.co/52x72?text=No+Cover';

        const alreadyAdded = books.some(b => b.title.toLowerCase() === title.toLowerCase() && b.author.toLowerCase() === author.toLowerCase());

        const item = document.createElement('div');
        item.className = 'result-item';
        item.innerHTML = `
          <img class="result-cover" src="${cover}" alt="${title}" onerror="this.src='https://placehold.co/52x72?text=No+Cover'">
          <div class="result-info">
            <div class="result-title">${title}</div>
            <div class="result-author">${author}</div>
            <div class="result-meta">${year}</div>
          </div>
          <button class="add-btn" onclick="addFromSearch(this, '${escStr(title)}','${escStr(author)}','${escStr(genre)}','${escStr(series)}','${escStr(cover)}')" ${alreadyAdded ? 'disabled' : ''}>
            ${alreadyAdded ? 'Added' : '+ Add'}
          </button>`;
        resultsList.appendChild(item);
      });
    } catch (err) {
      spinner.style.display = 'none';
      noResultsMsg.textContent = 'Something went wrong. Please try again.';
      noResultsMsg.style.display = 'block';
    }
  }

  function escStr(s) { return s.replace(/'/g, "\\'").replace(/"/g, '&quot;'); }

  function addFromSearch(btn, title, author, genre, series, cover) {
    books.push({ title, author, genre, series, cover, status: 'To Read', rating: null });
    btn.textContent = 'Added';
    btn.disabled = true;
    renderCatalog();
    renderStatusList();
    const msg = document.getElementById('success-msg');
    msg.style.display = 'block';
    setTimeout(() => msg.style.display = 'none', 3000);
  }

  /* ── Catalog ── */
  function getGroupKey(b, by) {
    if (by === 'title')  return b.title[0].toUpperCase();
    if (by === 'author') return b.author.split(' ').pop();
    if (by === 'series') return b.series;
    if (by === 'status') return b.status;
    return b.genre;
  }

  function renderCatalog() {
    const q   = document.getElementById('search-input').value.toLowerCase();
    const by  = document.getElementById('group-select').value;
    const content   = document.getElementById('catalog-content');
    const noResults = document.getElementById('no-results');
    content.innerHTML = '';

    const filtered = books.filter(b =>
      b.title.toLowerCase().includes(q)  ||
      b.author.toLowerCase().includes(q) ||
      b.genre.toLowerCase().includes(q)  ||
      b.series.toLowerCase().includes(q)
    );

    if (!filtered.length) { noResults.style.display = 'block'; return; }
    noResults.style.display = 'none';

    const grouped = {};
    filtered.forEach(b => {
      const k = getGroupKey(b, by);
      if (!grouped[k]) grouped[k] = [];
      grouped[k].push(b);
    });

    Object.keys(grouped).sort().forEach(key => {
      const section = document.createElement('div');
      section.className = 'group-section';

      const rated = grouped[key].filter(b => b.rating !== null);
      const avgHTML = rated.length
        ? `<span class="group-avg">★ ${(rated.reduce((s, b) => s + b.rating, 0) / rated.length).toFixed(1)} avg</span>`
        : '';

      section.innerHTML = `<div class="group-heading">${key}${avgHTML}</div>`;

      const scroll = document.createElement('div');
      scroll.className = 'book-scroll';

      grouped[key].forEach(b => {
        const card = document.createElement('div');
        card.className = 'book-card';
        const meta = (by === 'author' || by === 'series') ? b.genre : b.author;
        card.innerHTML = `
          <img src="${b.cover}" alt="${b.title}" onerror="this.src='https://placehold.co/150x210?text=No+Cover'">
          <div class="book-info">
            <div class="book-title" title="${b.title}">${b.title}</div>
            <div class="book-author">${meta}</div>
            <div class="card-stars">${starsDisplay(b.rating)}</div>
          </div>
          <button class="remove-btn" onclick="openRemovePopup(${books.indexOf(b)})">Remove Book</button>`;
        scroll.appendChild(card);
      });

      section.appendChild(scroll);
      content.appendChild(section);
    });
  }

  /* ── Status List ── */
  function renderStatusList() {
    const q = (document.getElementById('status-search')?.value || '').toLowerCase();
    const list = document.getElementById('status-list');
    list.innerHTML = '';
    books
      .filter(b => b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q))
      .forEach(b => {
        const i = books.indexOf(b);
        const item = document.createElement('div');
        item.className = 'status-item';
        item.innerHTML = `
          <div class="status-item-left">
            <div class="status-item-title" title="${b.title}">${b.title}</div>
            <div class="status-item-stars">${starsDisplay(b.rating)}</div>
          </div>
          <div class="status-item-right">
            <select onchange="handleStatusChange(${i}, this.value)">
              ${['To Read','Reading','Completed'].map(s =>
                `<option ${b.status === s ? 'selected' : ''}>${s}</option>`
              ).join('')}
            </select>
          </div>`;
        list.appendChild(item);
      });
  }

  function handleStatusChange(i, val) {
    books[i].status = val;
    if (val === 'Completed') openPopup(i);
    else renderCatalog();
  }

  /* ── Remove Popup ── */
  function openRemovePopup(i) {
    pendingRemoveIdx = i;
    document.getElementById('remove-msg').textContent = `Are you sure you want to remove "${books[i].title}"?`;
    document.getElementById('remove-overlay').classList.add('show');
  }

  function closeRemovePopup() {
    document.getElementById('remove-overlay').classList.remove('show');
    pendingRemoveIdx = null;
  }

  function confirmRemove() {
    if (pendingRemoveIdx === null) return;
    books.splice(pendingRemoveIdx, 1);
    closeRemovePopup();
    renderCatalog();
    renderStatusList();
  }

  document.getElementById('remove-overlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeRemovePopup();
  });

  /* ── Popup ── */
  function openPopup(i) {
    pendingRatingIdx = i;
    document.getElementById('popup-title').textContent = books[i].title;
    document.querySelectorAll('#star-rating input').forEach(r => r.checked = false);
    if (books[i].rating !== null) {
      const r = document.querySelector(`#star-rating input[value="${books[i].rating}"]`);
      if (r) r.checked = true;
    }
    document.getElementById('popup-overlay').classList.add('show');
  }

  function closePopup() {
    document.getElementById('popup-overlay').classList.remove('show');
    pendingRatingIdx = null;
    renderStatusList();
    renderCatalog();
  }

  function saveRating() {
    const checked = document.querySelector('#star-rating input:checked');
    if (pendingRatingIdx !== null && checked)
      books[pendingRatingIdx].rating = parseFloat(checked.value);
    closePopup();
  }

  document.getElementById('popup-overlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closePopup();
  });

  /* ── Navigation ── */
  function showPage(name) {
    if (event) event.preventDefault();
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
    document.getElementById('page-' + name).classList.add('active');
    const link = document.getElementById('link-' + name);
    if (link) link.classList.add('active');
    if (name === 'status') renderStatusList();
  }

  renderCatalog();