const mongoose = require('mongoose');

const postSchema = new mongoose.Schema({
    author: {
        type: mongoose.Schema.Types.ObjectId, // Referencia al usuario
        ref: 'User',
        required: true
    },
    content: { type: String, maxlength: 280 },
    likes: { type: Number, default: 0 },
    likedBy: { type: [mongoose.Schema.Types.ObjectId], default: [] }, // Array de ObjectIds
    mediaUrl: { type: String },
    mediaType: { type: String },
    
    // Estructura
    type: { type: String, enum: ['post', 'reply', 'repost'], default: 'post' },
    replyToId: { type: mongoose.Schema.Types.ObjectId, ref: 'Post' },
    repostOfId: { type: mongoose.Schema.Types.ObjectId, ref: 'Post' },

    // Moderación
    isDeleted: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('Post', postSchema);