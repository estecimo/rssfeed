const API_URL = 'api.php';

const btnUpdateNews = document.getElementById('btn-update-news');
const formAddFeed = document.getElementById('form-add-feed');
const inputFeedUrl = document.getElementById('input-feed-url');
const feedList = document.getElementById('feed-list');
const statusMessage = document.getElementById('status-message');
const selectSort = document.getElementById('select-sort');
const inputSearch = document.getElementById('input-search');
const newsGrid = document.getElementById('news-grid');
const spinner = document.getElementById('loading-spinner');
const btnLoadMore = document.getElementById('btn-load-more');
const loadMoreContainer = document.getElementById('load-more-container');

let debounceTimer;
let currentPage = 1;

document.addEventListener('DOMContentLoaded', () => {
    loadFeeds();
    loadNews();

    formAddFeed.addEventListener('submit', handleAddFeed);
    btnUpdateNews.addEventListener('click', handleUpdateNews);

    selectSort.addEventListener('change', () => {
        currentPage = 1;
        loadNews();
    });

    if (btnLoadMore) {
        btnLoadMore.addEventListener('click', () => {
            currentPage++;
            loadNews(true);
        });
    }

    inputSearch.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            currentPage = 1;
            loadNews();
        }, 500);
    });
});

function showStatus(message, type) {
    const iconError = '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="currentColor" class="me-2" viewBox="0 0 16 16"><path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z"/><path d="M7.002 11a1 1 0 1 1 2 0 1 1 0 0 1-2 0zM7.1 4.995a.905.905 0 1 1 1.8 0l-.35 3.507a.552.552 0 0 1-1.1 0L7.1 4.995z"/></svg>';
    const iconSuccess = '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="currentColor" class="me-2" viewBox="0 0 16 16"><path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z"/><path d="M10.97 4.97a.235.235 0 0 0-.02.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-1.071-1.05z"/></svg>';
    const icon = type === 'error' ? iconError : iconSuccess;
    statusMessage.innerHTML = `<div class="custom-alert custom-alert-${type === 'error' ? 'danger' : 'success'} shadow-sm status-message-container" role="alert">${icon} ${message}</div>`;
    setTimeout(() => {
        statusMessage.innerHTML = '';
    }, 4000);
}

function showSpinner(show) {
    if (show) {
        spinner.classList.remove('hidden');
    } else {
        spinner.classList.add('hidden');
    }
}

async function loadFeeds() {
    try {
        const res = await fetch(`${API_URL}?action=get_feeds`);
        const data = await res.json();

        feedList.innerHTML = '';
        if (data.success && data.feeds) {
            data.feeds.forEach(feed => {
                const li = document.createElement('li');
                li.className = 'feed-item';

                const displayUrl = feed.url.replace(/^https?:\/\//, '').substring(0, 30) + '...';

                li.innerHTML = `
                    <span title="${feed.url}">${displayUrl}</span>
                    <button class="icon-btn delete-btn" onclick="deleteFeed(${feed.id})" title="Eliminar Feed">
                        <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="currentColor" viewBox="0 0 16 16"><path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0V6z"/><path fill-rule="evenodd" d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1v1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4H4.118zM2.5 3V2h11v1h-11z"/></svg>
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
    try {
        const res = await fetch(`${API_URL}?action=delete_feed`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });
        const data = await res.json();
        if (data.success) {
            loadFeeds();
            loadNews();
        } else {
            alert(data.error || 'Error al eliminar');
        }
    } catch (error) {
        alert('Error de red al eliminar');
    }
}

async function handleUpdateNews() {
    const originalIcon = btnUpdateNews.innerHTML;
    btnUpdateNews.innerHTML = '<span class="custom-spinner custom-spinner-sm me-2" role="status" aria-hidden="true"></span> Actualizando...';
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

async function loadNews(append = false) {
    const sortVal = selectSort.value;
    const [sortBy, order] = sortVal.split('_');
    const search = inputSearch.value.trim();

    try {
        const res = await fetch(`${API_URL}?action=get_news&sort=${sortBy}&order=${order}&search=${encodeURIComponent(search)}&page=${currentPage}&limit=20`);
        const data = await res.json();

        if (!append) {
            newsGrid.innerHTML = '';
        }

        if (data.success && data.news) {
            if (data.news.length === 0 && !append) {
                newsGrid.innerHTML = '<p class="text-muted empty-state">No se encontraron noticias. Prueba añadiendo un feed y actualizando.</p>';
                if (loadMoreContainer) loadMoreContainer.classList.add('hidden');
                return;
            }

            if (data.news.length < 20) {
                if (loadMoreContainer) loadMoreContainer.classList.add('hidden');
            } else {
                if (loadMoreContainer) loadMoreContainer.classList.remove('hidden');
            }

            const fragment = document.createDocumentFragment();

            data.news.forEach(item => {
                const card = document.createElement('article');
                card.className = 'news-card';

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

                let tagsHtml = '';
                if (item.categories) {
                    const cats = item.categories.split(',').slice(0, 3);
                    tagsHtml = `<div class="news-tags">
                        ${cats.map(c => `<span class="tag">${c.trim()}</span>`).join('')}
                    </div>`;
                }

                let cleanDesc = item.description ? item.description.replace(/<img /g, '<img loading="lazy" ') : 'Sin descripción disponible.';

                card.innerHTML = `
                    <div class="news-meta">
                        <span><svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="currentColor" class="me-1" viewBox="0 0 16 16" style="vertical-align: -0.125em;"><path d="M8 3.5a.5.5 0 0 0-1 0V9a.5.5 0 0 0 .252.434l3.5 2a.5.5 0 0 0 .496-.868L8 8.71V3.5z"/><path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16zm7-8A7 7 0 1 1 1 8a7 7 0 0 1 14 0z"/></svg> ${formattedDate}</span>
                    </div>
                    <h3 class="news-title">
                        <a href="${item.url}" target="_blank" rel="noopener noreferrer">${item.title}</a>
                    </h3>
                    <div class="news-desc">
                        ${cleanDesc}
                    </div>
                    ${tagsHtml}
                    <a href="${item.url}" target="_blank" rel="noopener noreferrer" class="read-more">
                        Leer más <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="currentColor" class="ms-1" viewBox="0 0 16 16" style="vertical-align: -0.125em;"><path fill-rule="evenodd" d="M1 8a.5.5 0 0 1 .5-.5h11.793l-3.147-3.146a.5.5 0 0 1 .708-.708l4 4a.5.5 0 0 1 0 .708l-4 4a.5.5 0 0 1-.708-.708L13.293 8.5H1.5A.5.5 0 0 1 1 8z"/></svg>
                    </a>
                `;
                fragment.appendChild(card);
            });

            newsGrid.appendChild(fragment);
        }

    } catch (error) {
        console.error('Error loading news:', error);
        newsGrid.innerHTML = '<p class="error-state">Error cargando las noticias.</p>';
    }
}
