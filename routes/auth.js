const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');

// Registro
router.post('/register', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Faltan datos' });

    try {
        const existingUser = await User.findOne({ username });
        if (existingUser) return res.status(400).json({ error: 'El usuario ya existe' });

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = new User({ username, password: hashedPassword });
        await newUser.save();

        req.session.userId = newUser._id;
        req.session.username = newUser.username; // Guardamos el username en la sesión
        
        res.json({ success: true, user: { id: newUser._id, username: newUser.username } });
    } catch (err) {
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Login
router.post('/login', async (req, res) => {
    const { username, password } = req.body;
    try {
        const user = await User.findOne({ username });
        if (!user) return res.status(400).json({ error: 'Usuario no encontrado' });

        const validPass = await bcrypt.compare(password, user.password);
        if (!validPass) return res.status(400).json({ error: 'Contraseña incorrecta' });

        req.session.userId = user._id;
        req.session.username = user.username;

        res.json({ success: true, user: { id: user._id, username: user.username } });
    } catch (err) {
        res.status(500).json({ error: 'Error de login' });
    }
});

// Verificar Sesión
router.get('/me', async (req, res) => {
    if (req.session.userId) {
        const user = await User.findById(req.session.userId).select('username avatarUrl following followingCommunities displayName');
        if (user && user.isActive) { // Verifica también si la cuenta está activa
             res.json({ user: { id: user._id, username: user.username, avatarUrl: user.avatarUrl, following: user.following || [], followingCommunities: user.followingCommunities || [], displayName: user.displayName } });
        } else {
             req.session.destroy(); // Si está inactiva, destruye la sesión
             res.json({ user: null });
        }
    } else {
        res.json({ user: null });
    }
});

// Logout
router.post('/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

module.exports = router;