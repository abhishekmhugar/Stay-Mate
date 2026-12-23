
const db = require('../config/database');

// Create a new enquiry
const createEnquiry = async (studentId, pgId, message) => {

    const sql = `
        INSERT INTO enquiries (
            student_id,
            pg_id,
            message
        )
        VALUES (?, ?, ?)
    `;

    const [result] = await db.execute(sql, [
        studentId,
        pgId,
        message
    ]);

    return result.insertId;
};


// Get enquiries received by a particular owner
const getOwnerEnquiries = async (ownerId) => {

    const sql = `
        SELECT
            e.enquiry_id,
            e.student_id,
            e.pg_id,
            e.message,
            e.status,
            e.created_at,
            e.owner_reply,
            e.replied_at,

            u.name AS student_name,
            u.email AS student_email,
            u.phone AS student_phone,

            p.pg_name

        FROM enquiries e

        JOIN users u
            ON e.student_id = u.user_id

        JOIN pgs p
            ON e.pg_id = p.pg_id

        WHERE p.owner_id = ?

        ORDER BY e.created_at DESC
    `;

    const [rows] = await db.execute(sql, [ownerId]);

    return rows;
};


const replyToEnquiry = async (enquiryId, ownerId, reply) => {

    const sql = `
        UPDATE enquiries e

        JOIN pgs p
            ON e.pg_id = p.pg_id

        SET
            e.owner_reply = ?,
            e.replied_at = CURRENT_TIMESTAMP,
            e.student_read_at = NULL

        WHERE
            e.enquiry_id = ?
            AND p.owner_id = ?
    `;

    const [result] = await db.execute(sql, [
        reply,
        enquiryId,
        ownerId
    ]);

    return result.affectedRows > 0;
};

// Get replies received by a particular student
const getStudentNotifications = async (studentId) => {

    const sql = `
        SELECT
            e.enquiry_id,
            e.pg_id,
            e.message AS student_message,
            e.owner_reply,
            e.replied_at,
            e.student_read_at,
            p.pg_name

        FROM enquiries e

        JOIN pgs p
            ON e.pg_id = p.pg_id

        WHERE
            e.student_id = ?
            AND e.owner_reply IS NOT NULL

        ORDER BY e.replied_at DESC
    `;

    const [rows] = await db.execute(sql, [studentId]);

    return rows;
};
// Mark a student's notification as read
const markNotificationRead = async (enquiryId, studentId) => {

    const sql = `
        UPDATE enquiries

        SET student_read_at = CURRENT_TIMESTAMP

        WHERE
            enquiry_id = ?
            AND student_id = ?
            AND owner_reply IS NOT NULL
            AND student_read_at IS NULL
    `;

    const [result] = await db.execute(sql, [
        enquiryId,
        studentId
    ]);

    return result.affectedRows > 0;
};

module.exports = {
    createEnquiry,
    getOwnerEnquiries,
    replyToEnquiry,
    getStudentNotifications,
    markNotificationRead
};