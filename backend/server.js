require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const db = require('./config/database');

const pgRoutes = require('./routes/pgRoutes');
const authRoutes = require('./routes/authRoutes');
const enquiryRoutes = require('./routes/enquiryRoutes');

const app = express();

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Authentication APIs
app.use('/api/auth', authRoutes);

// PG APIs
app.use('/api/pgs', pgRoutes);

// Enquiry APIs
app.use('/api/enquiries', enquiryRoutes);

// Test database connection
app.get('/test-db', async (req, res) => {
    try {
        await db.query('SELECT 1');

        res.json({
            success: true,
            message: 'MySQL connected successfully!'
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: 'Database connection failed'
        });
    }
});

// Serve the frontend
const frontendPath = path.join(__dirname, '../frontend');
app.use(express.static(frontendPath));

app.get('/', (req, res) => {
    res.sendFile(path.join(frontendPath, 'pg.html'));
});

const PORT = process.env.PORT || 3500;

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});