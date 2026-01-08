const express = require('express');
const router = express.Router();
const User = require('../models/User');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configuración Multer para AVATAR
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // Asegúrate que la carpeta exista (ya configurado en server.js)
        cb(null, 'public/uploads'); 
    },
    filename: (req, file, cb) => cb(null, `avatar-${req.session.userId}-${Date.now()}${path.extname(file.originalname)}`)
});
const upload = multer({ storage: storage, limits: { fileSize: 5 * 1024 * 1024 } }); // 5MB

// Middleware de autenticación
const auth = (req, res, next) => {
    if (!req.session.userId) return res.status(401).json({ error: 'No autorizado' });
    req.userId = req.session.userId;
    next();
};

// 1. PUT: Actualizar Perfil (Nombre Visible y Avatar)
router.put('/profile', auth, upload.single('avatar'), async (req, res) => {
    const { displayName } = req.body;
    let updateData = { displayName: displayName || req.session.username };

    try {
        if (req.file) {
            // Actualizar la URL del avatar si se subió un archivo
            updateData.avatarUrl = `/uploads/${req.file.filename}`;
            // (Opcional: lógica para borrar el avatar antiguo del disco)
        }

        const updatedUser = await User.findByIdAndUpdate(req.userId, updateData, { new: true, select: 'username displayName avatarUrl following' });
        
        // La sesión se mantiene, pero enviamos los nuevos datos al cliente
        res.json({ success: true, user: updatedUser });
    } catch (err) {
        res.status(500).json({ error: 'Error al actualizar perfil' });
    }
});

// 2. POST: Seguir/Dejar de Seguir
router.post('/:id/follow', auth, async (req, res) => {
    // Lógica se mantiene igual
});

// 3. POST: Seguir/Dejar de Seguir Comunidad
router.post('/community/:name', auth, async (req, res) => {
    const communityName = req.params.name;
    try {
        const user = await User.findById(req.userId);
        
        const isFollowing = user.followingCommunities.includes(communityName);
        
        if (isFollowing) {
            user.followingCommunities.pull(communityName);
        } else {
            user.followingCommunities.push(communityName);
        }

        await user.save();
        res.json({ success: true, isFollowing: !isFollowing });

    } catch (err) {
        res.status(500).json({ error: 'Error al seguir comunidad' });
    }
});

// 4. POST: Dar de Baja Cuenta
router.post('/deactivate', auth, async (req, res) => {
    try {
        await User.findByIdAndUpdate(req.userId, { isActive: false });
        req.session.destroy();
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Error al desactivar cuenta' });
    }
});

module.exports = router;