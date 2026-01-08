const express = require('express');
const router = express.Router();
const Post = require('../models/Post');
const multer = require('multer');
const path = require('path');

// Configuración Multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'public/uploads'),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname.replace(/\s/g, '_'))
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

// Middleware: Proteger rutas y obtener ID de usuario
const auth = (req, res, next) => {
    // Usamos userId guardado en la sesión
    if (!req.session.userId) return res.status(401).json({ error: 'No autorizado' }); 
    req.userId = req.session.userId; // Adjuntamos el ID para usarlo
    req.username = req.session.username;
    next();
};

// GET: Obtener Posts (Con Paginación)
router.get('/', async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = 10;
    
    try {
        const posts = await Post.find({ 
            isDeleted: false, 
            $or: [{ type: 'post' }, { type: 'repost' }] 
        })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('author', 'username avatarUrl') // Traer nombre y avatar del autor
        .populate({
            path: 'repostOfId',
            populate: { path: 'author', select: 'username avatarUrl' } 
        });

        res.json(posts);
    } catch (err) {
        res.status(500).json({ error: 'Error cargando feed' });
    }
});

// POST: Crear
router.post('/', auth, upload.single('media'), async (req, res) => {
    const { content, type, replyToId, repostOfId } = req.body;
    
    try {
        let postData = { 
            author: req.userId, // Usamos el ID del usuario
            content: content || '', 
            type: type || 'post' 
        };

        if (req.file) {
            postData.mediaUrl = '/uploads/' + req.file.filename;
            postData.mediaType = req.file.mimetype.startsWith('video') ? 'video' : 'image';
        }

        if (type === 'reply' && replyToId) postData.replyToId = replyToId;
        if (type === 'repost' && repostOfId) postData.repostOfId = repostOfId;

        const newPost = new Post(postData);
        await newPost.save();
        
        // Populate para devolver al frontend
        const populated = await Post.findById(newPost._id)
            .populate('author', 'username avatarUrl')
            .populate({
                path: 'repostOfId',
                populate: { path: 'author', select: 'username avatarUrl' }
            });
            
        res.status(201).json(populated);
    } catch (err) {
        res.status(500).json({ error: 'Error creando post' });
    }
});

// DELETE: Soft Delete
router.delete('/:id', auth, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post) return res.status(404).json({ error: 'Post no encontrado' });

        // Verificar propiedad (el ID del post debe coincidir con el ID de la sesión)
        if (post.author.toString() !== req.userId) {
            return res.status(403).json({ error: 'No eres el dueño de este post' });
        }

        post.isDeleted = true; 
        await post.save();
        res.json({ success: true, id: post._id });
    } catch (err) {
        res.status(500).json({ error: 'Error al eliminar' });
    }
});

// LIKE Toggle
router.post('/:id/like', auth, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post) return res.status(404).json({ error: 'No encontrado' });

        const userId = req.userId;
        const index = post.likedBy.map(id => id.toString()).indexOf(userId.toString());
        
        // La lista likedBy ahora contiene ObjectIds, lo gestionamos con los métodos de Mongoose
        if (index === -1) {
            post.likedBy.push(userId);
            post.likes++;
        } else {
            post.likedBy.splice(index, 1);
            post.likes--;
        }

        await post.save();
        
        // Respondemos con el array likedBy para que el frontend pueda determinar el estado del like
        res.json({ id: post._id, likes: post.likes, likedBy: post.likedBy });
    } catch (err) {
        res.status(500).json({ error: 'Error en like' });
    }
});

module.exports = router;