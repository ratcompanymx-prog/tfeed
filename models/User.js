const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    username: { // Usamos username como correo único
        type: String,
        required: true,
        unique: true,
        trim: true,
        minlength: 3
    },
    password: {
        type: String,
        required: true
    },
    displayName: { type: String, default: 'Usuario' }, // Nombre visible
    avatarUrl: { 
        type: String,
        default: '/uploads/default_avatar.png' 
    },
    following: { 
        type: [mongoose.Schema.Types.ObjectId],
        ref: 'User',
        default: []
    },
    // NUEVO: Comunidades que el usuario sigue
    followingCommunities: {
        type: [String], // Almacenamos el nombre/ID de la comunidad
        default: []
    },
    isActive: { // Para "Dar de baja" la cuenta
        type: Boolean,
        default: true
    }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);