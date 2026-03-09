// app.js

const API_URL = 'api.php';

// DOM Elements
const btnUpdateNews = document.getElementById('btn-update-news');
const formAddFeed = document.getElementById('form-add-feed');
const inputFeedUrl = document.getElementById('input-feed-url');
const feedList = document.getElementById('feed-list');
const statusMessage = document.getElementById('status-message');
const selectSort = document.getElementById('select-sort');
const inputSearch = document.getElementById('input-search');
const newsGrid = document.getElementById('news-grid');
const spinner = document.getElementById('loading-spinner');

// State
let debounceTimer;

// Init
document.addEventListener('DOMContentLoaded', () => {
    loadFeeds();
    loadNews();

    // Event Listeners
    formAddFeed.addEventListener('submit', handleAddFeed);
    btnUpdateNews.addEventListener('click', handleUpdateNews);

    selectSort.addEventListener('change', loadNews);

    // Live Search with debounce
    inputSearch.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            loadNews();
        }, 500); // 500ms delay for performance
    });
});

// Utility fn
function showStatus(message, type) {
    statusMessage.textContent = message;
    statusMessage.className = `status-msg ${type}`;
    setTimeout(() => {
        statusMessage.textContent = '';
        statusMessage.className = 'status-msg';
    }, 4000);
}

function showSpinner(show) {
    if (show) {
        spinner.classList.remove('hidden');
    } else {
        spinner.classList.add('hidden');
    }
}

// Feeds Logic
async function loadFeeds() {
    try {
        const res = await fetch(`${API_URL}?action=get_feeds`);
        const data = await res.json();

        feedList.innerHTML = '';
        if (data.success && data.feeds) {
            data.feeds.forEach(feed => {
                const li = document.createElement('li');
                li.className = 'feed-item';

                // Truncate URL for display
                const displayUrl = feed.url.replace(/^https?:\/\//, '').substring(0, 30) + '...';

                li.innerHTML = `
                    <span title="${feed.url}">${displayUrl}</span>
                    <button class="icon-btn delete-btn" onclick="deleteFeed(${feed.id})" title="Eliminar Feed">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                `;
                feedList.appendChild(li);
            });
        }
    } catch (error) {
        console.error('Error loading feeds:', error);
    }
}

async function handleAddFeed(e) {
    e.preventDefault();
    const url = inputFeedUrl.value.trim();
    if (!url) return;

    try {
        const res = await fetch(`${API_URL}?action=add_feed`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
        });

        const data = await res.json();
        if (data.success) {
            showStatus('Feed añadido correctamente.', 'success');
            inputFeedUrl.value = '';
            loadFeeds();
        } else {
            showStatus(data.error || 'Error al añadir el feed.', 'error');
        }
    } catch (error) {
        showStatus('Error de conexión.', 'error');
    }
}

window.deleteFeed = async function (id) {
    // Eliminación directa sin confirm() nativo para evitar bloqueos del navegador
    try {
        const res = await fetch(`${API_URL}?action=delete_feed`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });
        const data = await res.json();
        if (data.success) {
            loadFeeds();
            // loadNews() optionally to remove deleted feed news, wait, DB has CASCADE delete.
            loadNews();
        } else {
            alert(data.error || 'Error al eliminar');
        }
    } catch (error) {
        alert('Error de red al eliminar');
    }
}

// News Logic
async function handleUpdateNews() {
    // UI feedback
    const originalIcon = btnUpdateNews.innerHTML;
    btnUpdateNews.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Actualizando...';
    btnUpdateNews.disabled = true;
    showSpinner(true);

    try {
        const res = await fetch(`${API_URL}?action=update_news`);
        const data = await res.json();

        if (data.success) {
            showStatus(data.message, 'success');
            loadNews();
        } else {
            showStatus(data.error || 'Error al actualizar noticias.', 'error');
        }
    } catch (error) {
        showStatus('Error de conexión durante la actualización.', 'error');
    } finally {
        btnUpdateNews.innerHTML = originalIcon;
        btnUpdateNews.disabled = false;
        showSpinner(false);
    }
}

async function loadNews() {
    const sortVal = selectSort.value;
    const [sortBy, order] = sortVal.split('_'); // e.g. pub_date_desc -> ['pub_date', 'desc']
    const search = inputSearch.value.trim();

    try {
        const res = await fetch(`${API_URL}?action=get_news&sort=${sortBy}&order=${order}&search=${encodeURIComponent(search)}`);
        const data = await res.json();

        newsGrid.innerHTML = '';

        if (data.success && data.news) {
            if (data.news.length === 0) {
                newsGrid.innerHTML = '<p class="text-muted" style="padding: 2rem; grid-column: 1/-1; text-align: center;">No se encontraron noticias. Prueba añadiendo un feed y actualizando.</p>';
                return;
            }

            // Using DocumentFragment for slight optimization in rendering
            const fragment = document.createDocumentFragment();

            data.news.forEach(item => {
                const card = document.createElement('article');
                card.className = 'news-card';

                // Format Date
                let formattedDate = 'Fecha desconocida';
                if (item.pub_date) {
                    const d = new Date(item.pub_date);
                    if (!isNaN(d.getTime())) {
                        formattedDate = d.toLocaleString('es-ES', {
                            day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                        });
                    } else {
                        formattedDate = item.pub_date;
                    }
                }

                // Process Categories
                let tagsHtml = '';
                if (item.categories) {
                    const cats = item.categories.split(',').slice(0, 3); // max 3 tags to keep design tidy
                    tagsHtml = `<div class="news-tags">
                        ${cats.map(c => `<span class="tag">${c.trim()}</span>`).join('')}
                    </div>`;
                }

                card.innerHTML = `
                    <div class="news-meta">
                        <span><i class="fa-regular fa-clock"></i> ${formattedDate}</span>
                    </div>
                    <h3 class="news-title">
                        <a href="${item.url}" target="_blank" rel="noopener noreferrer">${item.title}</a>
                    </h3>
                    <div class="news-desc">
                        ${item.description || 'Sin descripción disponible.'}
                    </div>
                    ${tagsHtml}
                    <a href="${item.url}" target="_blank" rel="noopener noreferrer" class="read-more">
                        Leer más <i class="fa-solid fa-arrow-right"></i>
                    </a>
                `;
                fragment.appendChild(card);
            });

            newsGrid.appendChild(fragment);
        }

    } catch (error) {
        console.error('Error loading news:', error);
        newsGrid.innerHTML = '<p class="text-muted" style="padding: 2rem; grid-column: 1/-1; color: var(--danger);">Error cargando las noticias.</p>';
    }
}
