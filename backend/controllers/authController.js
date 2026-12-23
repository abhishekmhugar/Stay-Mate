
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const authModel = require('../models/authModel');

const register = async (req, res) => {
    try {
        const { name, email, password, role } = req.body;

        if (!name || !email || !password || !role) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields.'
            });
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (cleanName.length < 2) {
            return res.status(400).json({
                success: false,
                message: 'Name must contain at least 2 characters.'
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid email address.'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: 'Password must contain at least 8 characters.'
            });
        }

        if (!['student', 'owner'].includes(role)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid account role.'
            });
        }

        const existingUser = await authModel.findUserByEmail(cleanEmail);

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'An account with this email already exists. Please login.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const userId = await authModel.createUser({
            name: cleanName,
            email: cleanEmail,
            password_hash: hashedPassword,
            role
        });

        return res.status(201).json({
            success: true,
            message: 'Account created successfully. Please login.',
            user_id: userId
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'An account with this email already exists. Please login.'
            });
        }

        console.error('Registration Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Internal server error.'
        });
    }
};


const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please enter your email and password.'
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        const user = await authModel.findUserByEmail(cleanEmail);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Account not found. Please register first.'
            });
        }

        const passwordMatches = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: 'Incorrect email or password.'
            });
        }

        if (!process.env.JWT_SECRET) {
            throw new Error('JWT_SECRET is missing from .env');
        }

        const token = jwt.sign(
            {
                user_id: user.user_id,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        return res.status(200).json({
            success: true,
            message: 'Login successful.',
            token,
            user: {
                user_id: user.user_id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error('Login Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Internal server error.'
        });
    }
};

module.exports = {
    register,
    login
};
