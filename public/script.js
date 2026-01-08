const socket = io();
// Elementos del DOM
const postsList = document.getElementById('postsList');
const postForm = document.getElementById('postForm');
const contentInput = document.getElementById('content');
const charCountSpan = document.getElementById('charCount');
const postButton = document.querySelector('.post-btn');
const loginModal = document.getElementById('authModal');
const authForm = document.getElementById('authForm');
const switchBtn = document.getElementById('switchBtn');
const modalTitle = document.getElementById('modalTitle');
const appContainer = document.querySelector('.app-container');
const mediaFile = document.getElementById('mediaFile');
const mediaPreviewDiv = document.getElementById('mediaPreview');
const loadingTrigger = document.getElementById('loading'); // Elemento de carga
const THEME_KEY = 'tfeed-theme';
const themeToggleBtn = document.getElementById('themeToggleBtn');
const notificationBtn = document.getElementById('notificationBtn');
const profileModal = document.getElementById('profileModal');
const profileForm = document.getElementById('profileForm');
const avatarFileInput = document.getElementById('avatarFile');

// Estado de la aplicación
let currentUser = null; // Objeto { id, username, avatarUrl, following }
let currentTheme = localStorage.getItem(THEME_KEY) || 'light';
let isRegistering = false;
let page = 1; 
let isLoading = false;
let hasMorePosts = true; 
const MAX_CHARS = 280;
const ACTION_COLOR = '#657786';

// --- UTILERÍAS Y RENDER ---

function formatTime(isoDate) {
    const date = new Date(isoDate);
    const options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    return date.toLocaleDateString('es-ES', options);
}

// Renderizado del Post Principal
function renderPost(post, prepend = false) {
    if (post.type === 'reply' || post.isDeleted || document.getElementById(post._id)) return; 
    
    // Asignación de datos del autor
    const author = post.author;
    const authorUsername = author.username || 'Usuario Desconocido';
    const authorAvatar = author.avatarUrl || '/uploads/default_avatar.png';
    const authorId = author._id || author; 
    
    // Comprobaciones de estado
    const isMine = authorId === currentUser.id;
    const isLiked = post.likedBy.includes(currentUser.id);
    const likeIcon = isLiked ? '❤️' : '🤍';
    
    // Botón Seguir/Dejar de Seguir
    const isFollowing = currentUser.following.includes(authorId);
    const followBtnHtml = (currentUser.id !== authorId)
        ? `<button class="action-btn follow-btn" data-user-id="${authorId}" onclick="toggleFollow('${authorId}')">
            ${isFollowing ? 'Dejar de Seguir' : 'Seguir'}
          </button>`
        : '';

    // Contenido multimedia
    let mediaHtml = '';
    if (post.mediaUrl) {
        mediaHtml = post.mediaType === 'video' 
            ? `<div class="post-media"><video src="${post.mediaUrl}" controls></video></div>`
            : `<div class="post-media"><img src="${post.mediaUrl}" alt="media"></div>`;
    }
    
    // Contenido del Repost
    let postTextHtml = post.content;
    if (post.type === 'repost' && post.repostOfId) {
        const original = post.repostOfId;
        const originalAuthor = original.author ? original.author.username : 'Desconocido';

        postTextHtml = `
            ${post.content === '' ? '' : `<p>${post.content}</p>`} 
            <div class="reposted-post">
                <div class="reposted-author">@${originalAuthor}</div>
                <div class="reposted-message">${original.content.substring(0, 100)}${original.content.length > 100 ? '...' : ''}</div>
            </div>
        `;
    }

    const div = document.createElement('div');
    div.className = 'post-item';
    div.id = post._id;

    div.innerHTML = `
        <div class="post-item-content">
            <div class="post-header">
                <div class="author-info">
                    <img src="${authorAvatar}" class="author-avatar" alt="Avatar">
                    <strong>@${authorUsername}</strong>
                    <span class="post-time">· ${formatTime(post.createdAt)}</span>
                    ${followBtnHtml}
                </div>
                ${isMine ? `<button class="action-btn delete-btn" onclick="deletePost('${post._id}')">🗑️</button>` : ''}
            </div>
            <div class="post-text">${postTextHtml}</div>
            ${mediaHtml}
            
            <div class="post-actions">
                <button class="action-btn reply-btn" onclick="toggleReplyArea('${post._id}')">💬</button>
                <button class="action-btn repost-btn" onclick="repostPost('${post._id}')">🔁 Repost</button>
                <button class="action-btn like-btn" data-id="${post._id}" onclick="toggleLike('${post._id}')">
                    <span class="like-icon">${likeIcon}</span>
                    <span class="like-count">${post.likes}</span>
                </button>
            </div>
        </div>
    `;

    if(prepend) postsList.prepend(div);
    else postsList.appendChild(div);
}

// --- PAGINACIÓN ---
async function loadPosts() {
    if(isLoading || !hasMorePosts) return;
    isLoading = true;
    loadingTrigger.style.display = 'block';

    try {
        const res = await fetch(`/api/posts?page=${page}&limit=10`);
        const posts = await res.json();
        
        posts.forEach(p => renderPost(p));
        
        if(posts.length === 10) {
            page++;
        } else {
            hasMorePosts = false;
        }
        
    } catch(err) { console.error('Error cargando posts:', err); }
    finally {
        isLoading = false;
        loadingTrigger.style.display = 'none';
    }
}

// --- LÓGICA DE AUTH ---
// --- LÓGICA DE TEMAS (Día/Noche) ---
function applyTheme(theme) {
    document.body.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    // themeToggleBtn.textContent = theme === 'dark' ? '☀️' : '🌙'; // Icono
}

// Verificar Sesión al inicio
async function checkSession() {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    if (data.user) {
        currentUser = data.user;
        authModal.style.display = 'none';
        appContainer.classList.remove('hidden-app');
        document.getElementById('currentUserDisplay').textContent = `@${currentUser.username}`;
        
        // Iniciar carga del feed y scroll
        loadPosts();
        setupInfiniteScroll(); 
        socket.emit('joinNotifications', currentUser.id);
    }
}

// Lógica de Login/Registro
switchBtn.addEventListener('click', (e) => {
    e.preventDefault();
    isRegistering = !isRegistering;
    modalTitle.textContent = isRegistering ? 'Registro' : 'Login';
    switchBtn.textContent = isRegistering ? 'Volver al Login' : 'Crear cuenta';
});

authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const url = isRegistering ? '/api/auth/register' : '/api/auth/login';

    try {
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        
        if (data.success) {
            location.reload();
        } else {
            alert(data.error);
        }
    } catch (err) { console.error(err); }
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    location.reload();
});


// --- LÓGICA DE ACTIONS ---

// Habilitar/Deshabilitar botón de Post
function updatePostButtonState() {
    const contentText = contentInput.value.trim();
    const fileSelected = mediaFile.files.length > 0;
    const isValidLength = contentText.length <= MAX_CHARS;
    
    const canPost = (contentText.length > 0 && isValidLength) || fileSelected;
    
    postButton.disabled = !canPost;

    if (contentText.length > MAX_CHARS) {
        document.getElementById('charCount').style.color = 'red';
    } else {
        document.getElementById('charCount').style.color = ACTION_COLOR;
    }
}

// Botón de Like
async function toggleLike(id) {
    if (!currentUser) return alert('Debes iniciar sesión para dar like.');
    await fetch(`/api/posts/${id}/like`, { method: 'POST' });
}

// Botón de Soft Delete
async function deletePost(id) {
    if(!confirm('¿Seguro que quieres eliminar este post?')) return;
    
    await fetch(`/api/posts/${id}`, { method: 'DELETE' });
    socket.emit('postDeleted', id);
}

// Botón de Follow
async function toggleFollow(targetId) {
    if (!currentUser) return alert('Debes iniciar sesión.');

    try {
        const res = await fetch(`/api/users/${targetId}/follow`, { method: 'POST' });
        const data = await res.json();
        
        if (data.success) {
            // Actualizar estado de seguimiento en el cliente
            if (data.isFollowing) {
                currentUser.following.push(targetId);
            } else {
                currentUser.following = currentUser.following.filter(id => id !== targetId);
            }
            // Forzar recarga del feed para actualizar todos los botones
            window.location.reload(); 
        } else {
            alert(data.error);
        }
    } catch (e) {
        alert('Error al procesar seguimiento.');
    }
}

// Botón Repost
async function repostPost(repostOfId) {
    if (!currentUser) return alert('Debes iniciar sesión para hacer repost.');
    if (!confirm('¿Seguro?')) return;
    
    await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            content: '', 
            type: 'repost',
            repostOfId: repostOfId
        })
    });
}

// Inicializar tema
applyTheme(currentTheme);

themeToggleBtn.addEventListener('click', () => {
    currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(currentTheme);
});


// --- LÓGICA DE PERFIL Y BAJA ---

// Abrir modal de perfil (debes crear el HTML de este modal en index.html)
document.getElementById('editProfileBtn').addEventListener('click', () => {
    profileModal.style.display = 'flex';
    // Precargar datos del usuario actual en el formulario
});

// Cargar Avatar
profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const formData = new FormData();
    const displayName = document.getElementById('displayNameInput').value;
    const avatarFile = document.getElementById('avatarFile').files[0];

    formData.append('displayName', displayName);
    if (avatarFile) formData.append('avatar', avatarFile);

    const res = await fetch('/api/users/profile', {
        method: 'PUT',
        body: formData // Envía el formulario con el archivo
    });

    const data = await res.json();
    if (data.success) {
        alert('Perfil actualizado. Recargando...');
        window.location.reload();
    } else {
        alert(data.error);
    }
});

// Dar de Baja Cuenta
document.getElementById('deactivateBtn').addEventListener('click', async () => {
    if (!confirm('ADVERTENCIA: ¿Estás seguro de que quieres desactivar permanentemente tu cuenta?')) return;
    
    const res = await fetch('/api/users/deactivate', { method: 'POST' });
    const data = await res.json();

    if (data.success) {
        alert('Cuenta desactivada. Serás desconectado.');
        window.location.reload(); 
    } else {
        alert('Error al desactivar la cuenta.');
    }
});


// --- LÓGICA DE NOTIFICACIONES ---

socket.on('newNotification', (notif) => {
    // Manejo visual de la campana (ej: añadir clase 'active' o un punto rojo)
    notificationBtn.classList.add('has-new'); 
    console.log('Nueva Notificación:', notif);
});
// --- LÓGICA MULTIMEDIA Y FORMULARIO ---

postForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    
    const content = contentInput.value.trim();
    const file = mediaFile.files[0];
    
    if (!content && !file) return;

    postButton.disabled = true;

    const formData = new FormData();
    formData.append('content', content);
    formData.append('type', 'post');
    if (file) formData.append('media', file);
    
    try {
        const res = await fetch('/api/posts', { method: 'POST', body: formData });
        const newPost = await res.json();
        socket.emit('postCreated', newPost);
    } catch (err) {
        console.error('Error al enviar post:', err);
    }
    
    postForm.reset();
    mediaFile.value = null; 
    mediaPreviewDiv.innerHTML = '';
    mediaPreviewDiv.classList.add('hidden');
    updatePostButtonState(); 
});

mediaBtn.addEventListener('click', () => { mediaFile.click(); });

mediaFile.addEventListener('change', () => {
    const file = mediaFile.files[0];
    mediaPreviewDiv.innerHTML = '';
    mediaPreviewDiv.classList.add('hidden');
    
    if (file) {
        const url = URL.createObjectURL(file);
        
        if (file.type.startsWith('image/')) {
            mediaPreviewDiv.innerHTML = `<img src="${url}" alt="Vista previa" style="max-width: 100%; border-radius: 8px;">`;
        } else if (file.type.startsWith('video/')) {
            mediaPreviewDiv.innerHTML = `<video src="${url}" controls style="max-width: 100%; border-radius: 8px;"></video>`;
        }
        
        mediaPreviewDiv.classList.remove('hidden');
    }
    updatePostButtonState(); 
});

contentInput.addEventListener('input', updatePostButtonState);


// --- SOCKET LISTENERS ---

socket.on('newPost', (post) => { renderPost(post, true); });
socket.on('removePost', (id) => { const el = document.getElementById(id); if(el) el.remove(); });
socket.on('updateLike', ({id, likes, isLiked}) => {
    let likeBtn = document.querySelector(`#${id}.post-item .like-btn`);
    if (!likeBtn) likeBtn = document.querySelector(`#reply-${id} .small-reply-like-btn`);

    if (likeBtn) {
        const countSpan = likeBtn.querySelector('.small-like-count') || likeBtn.querySelector('.like-count');
        const iconSpan = likeBtn.querySelector('.small-like-icon') || likeBtn.querySelector('.like-icon');
        
        if (countSpan) countSpan.textContent = likes;
        if (iconSpan) iconSpan.textContent = isLiked ? '❤️' : '🤍';
    }
});


// --- INFINITE SCROLL ---

function setupInfiniteScroll() {
    const observer = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && !isLoading) {
            loadPosts();
        }
    }, { rootMargin: '200px' });
    
    observer.observe(loadingTrigger);
}


// --- INICIALIZACIÓN ---
checkSession();