const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    recipient: { // ID del usuario que debe recibir la notificación
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    sender: { // ID del usuario que provocó la notificación
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: false
    },
    type: { // LIKE, REPLY, REPOST, COMMUNITY_POST
        type: String,
        required: true
    },
    postId: { // Post relacionado
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Post',
        required: false
    },
    isRead: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

module.exports = mongoose.model('Notification', notificationSchema);