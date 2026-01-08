require('dotenv').config();
const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const cors = require('cors');
const socketIo = require('socket.io');
const session = require('express-session');
const MongoStore = require('connect-mongo'); // <--- 1. NUEVO: Importar esto
const path = require('path');
const fs = require('fs');

// Importar Rutas y Modelos
const authRoutes = require('./routes/auth');
const postRoutes = require('./routes/posts');
const userRoutes = require('./routes/user');
const Notification = require('./models/Notification');
const Post = require('./models/Post'); // <--- 2. NUEVO: Importar modelo Post (evita crash en Likes)

const app = express();
const server = http.createServer(app);

app.set('trust proxy', 1); // Correcto para Render

// Carpetas
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.use(express.static('public'));
app.use('/uploads', express.static(UPLOAD_DIR));

// Middleware de Sesión MEJORADO
const sessionMiddleware = session({
    secret: process.env.SESSION_SECRET || 'secreto_dev',
    resave: false,
    saveUninitialized: false,
    // 3. NUEVO: Configuración para guardar sesión en MongoDB
    store: MongoStore.create({
        mongoUrl: process.env.MONGODB_URI,
        ttl: 14 * 24 * 60 * 60 // La sesión dura 14 días (opcional)
    }),
    cookie: { 
        secure: process.env.NODE_ENV === 'production', 
        httpOnly: true,
        maxAge: 86400000 
    }
});

app.use(sessionMiddleware);
app.use(cors());
app.use(express.json());

// DB
mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('✅ DB Conectada'))
    .catch(err => console.error('❌ Error DB:', err));
// Rutas
app.use('/api/auth', authRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/users', userRoutes); // Montaje de rutas de usuario

// Socket.io
const io = socketIo(server, { cors: { origin: "*" } });
io.on('connection', (socket) => {
    
    // 1. Escuchar cuando un post es creado y retransmitir (Feed)
    socket.on('postCreated', (post) => io.emit('newPost', post));

    // 2. Escuchar la acción de Like y emitir notificación privada (Campana)
    socket.on('likeAction', async (data) => {
        // Emitir evento público (actualiza contadores)
        io.emit('updateLike', data); 
        
        // Si fue un LIKE (isLiked = true)
        if (data.isLiked) {
            const post = await Post.findById(data.id);
            if (post && post.author.toString() !== data.userId) { // Si no es mi propio post
                // Crear notificación
                const newNotif = new Notification({
                    recipient: post.author,
                    sender: data.userId, // El ID de quien dio like
                    type: 'LIKE',
                    postId: post._id
                });
                await newNotif.save();
                
                // Emitir solo al usuario receptor (usamos un canal privado)
                io.to(post.author.toString()).emit('newNotification', newNotif);
            }
        }
    });

    // 3. Unirse a un canal privado de notificaciones (al loguearse)
    socket.on('joinNotifications', (userId) => {
        socket.join(userId); // El canal es el ID del usuario
        // Aquí podrías cargar y enviar notificaciones antiguas
    });

    socket.on('postDeleted', (id) => io.emit('removePost', id));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`🚀 Server en ${PORT}`));