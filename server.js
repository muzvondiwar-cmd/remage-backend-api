require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();

// --- 1. Middleware ---
app.use(cors());
app.use(express.json());

// IMPORTANT: Make the 'uploads' folder publicly accessible
// This lets the frontend see the images at http://localhost:5000/uploads/filename.jpg
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// --- 2. Database Connection ---
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('✅ MongoDB Connected'))
    .catch(err => console.log('❌ DB Connection Error:', err));

// --- 3. Local Storage Configuration ---
// Check if uploads folder exists, if not create it
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)){
    fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/'); // Save files here
    },
    filename: function (req, file, cb) {
        // Create a unique filename: timestamp + original name
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

// --- 4. Database Schema ---
const TestimonialSchema = new mongoose.Schema({
    type: { type: String, required: true }, // 'image' or 'video'
    url: { type: String, required: true },
    caption: String,
    createdAt: { type: Date, default: Date.now }
});
const Testimonial = mongoose.model('Testimonial', TestimonialSchema);

// --- 5. Routes ---

// Get All
app.get('/api/testimonials', async (req, res) => {
    try {
        const items = await Testimonial.find().sort({ createdAt: -1 });
        res.json(items);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Upload New (Admin)
app.post('/api/testimonials', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

        // Create the full URL so the frontend can display it
        // NOTE: Change 'http://localhost:5000' to your real domain when deploying!
        const baseUrl = `${req.protocol}://${req.get('host')}`;
        const fileUrl = `${baseUrl}/uploads/${req.file.filename}`;

        const newItem = new Testimonial({
            type: req.file.mimetype.startsWith('video') ? 'video' : 'image',
            url: fileUrl,
            caption: req.body.caption
        });

        await newItem.save();
        res.json(newItem);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete
app.delete('/api/testimonials/:id', async (req, res) => {
    try {
        await Testimonial.findByIdAndDelete(req.params.id);
        res.json({ message: 'Deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));