
const db = require('../config/database');

const findUserByEmail = async (email) => {
    const [rows] = await db.execute(
        'SELECT * FROM users WHERE email = ?',
        [email]
    );

    return rows[0] || null;
};

const createUser = async (userData) => {
    const sql = `
        INSERT INTO users (name, email, password_hash, role)
        VALUES (?, ?, ?, ?)
    `;

    const values = [
        userData.name,
        userData.email,
        userData.password_hash,
        userData.role
    ];

    const [result] = await db.execute(sql, values);

    return result.insertId;
};

module.exports = {
    findUserByEmail,
    createUser
};
