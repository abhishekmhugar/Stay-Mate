const db = require('../config/database');

const formatPgRows = (rows) => {
    return rows.map((pg) => {
        const photoPaths = pg.photo_paths || '';

        let amenities = [];

        if (Array.isArray(pg.amenities)) {
            amenities = pg.amenities;
        } else if (pg.amenities) {
            try {
                amenities = JSON.parse(pg.amenities);
            } catch (error) {
                amenities = [];
            }
        }

        return {
            ...pg,
            amenities,
            photos: photoPaths
                ? photoPaths.split('|||')
                : []
        };
    });
};


const createPg = async (pgData, files) => {
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const sql = `
            INSERT INTO pgs (
                owner_id,
                pg_name,
                description,
                pg_type,
                state,
                city,
                locality,
                address,
                pincode,
                contact_phone,
                monthly_rent,
                security_deposit,
                sharing_type,
                available_rooms,
                food_available,
                amenities
            )
            SELECT
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            FROM users
            WHERE user_id = ? AND role = 'owner'
        `;

        const values = [
            pgData.owner_id,
            pgData.pg_name,
            pgData.description || null,
            pgData.pg_type,
            pgData.state,
            pgData.city,
            pgData.locality || null,
            pgData.address,
            pgData.pincode || null,
            pgData.contact_phone || null,
            pgData.monthly_rent,
            pgData.security_deposit || 0,
            pgData.sharing_type,
            pgData.available_rooms || 0,
            pgData.food_available ?? false,
            JSON.stringify(pgData.amenities || []),
            pgData.owner_id
        ];

        const [result] = await connection.execute(sql, values);

        if (result.affectedRows === 0) {
            await connection.rollback();
            return null;
        }

        const pgId = result.insertId;

        const imageSql = `
            INSERT INTO pg_images (
                pg_id,
                image_url,
                public_id,
                is_primary
            )
            VALUES (?, ?, ?, ?)
        `;

        for (let i = 0; i < files.length; i++) {
            const imageUrl = `/uploads/${files[i].filename}`;

            await connection.execute(imageSql, [
                pgId,
                imageUrl,
                null,
                i === 0 ? 1 : 0
            ]);
        }

        await connection.commit();

        return pgId;

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
};


// GET ALL APPROVED PGs
const getAllApprovedPgs = async () => {
    const sql = `
        SELECT
            p.pg_id,
            p.owner_id,
            p.pg_name,
            p.description,
            p.pg_type,
            p.state,
            p.city,
            p.locality,
            p.address,
            p.pincode,
            p.contact_phone,
            p.monthly_rent,
            p.security_deposit,
            p.sharing_type,
            p.available_rooms,
            p.food_available,
            p.amenities,
            p.status,
            p.created_at,

            (
                SELECT GROUP_CONCAT(
                    image_url
                    ORDER BY is_primary DESC, image_id ASC
                    SEPARATOR '|||'
                )
                FROM pg_images
                WHERE pg_id = p.pg_id
            ) AS photo_paths

        FROM pgs p
        WHERE p.status = 'approved'
        ORDER BY p.created_at DESC
    `;

    const [rows] = await db.execute(sql);

    return formatPgRows(rows);
};


// GET OWNER'S PGs
const getMyPgs = async (ownerId) => {
    const sql = `
        SELECT
            p.pg_id,
            p.owner_id,
            p.pg_name,
            p.description,
            p.pg_type,
            p.state,
            p.city,
            p.locality,
            p.address,
            p.pincode,
            p.contact_phone,
            p.monthly_rent,
            p.security_deposit,
            p.sharing_type,
            p.available_rooms,
            p.food_available,
            p.amenities,
            p.status,
            p.created_at,

            (
                SELECT GROUP_CONCAT(
                    image_url
                    ORDER BY is_primary DESC, image_id ASC
                    SEPARATOR '|||'
                )
                FROM pg_images
                WHERE pg_id = p.pg_id
            ) AS photo_paths

        FROM pgs p
        WHERE p.owner_id = ?
        ORDER BY p.created_at DESC
    `;

    const [rows] = await db.execute(sql, [ownerId]);

    return formatPgRows(rows);
};


// ========================================
// UPDATE EXISTING PG
// ========================================

const updatePg = async (pgId, ownerId, pgData, files = []) => {
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const [existing] = await connection.execute(
            `SELECT pg_id
             FROM pgs
             WHERE pg_id = ? AND owner_id = ?
             FOR UPDATE`,
            [pgId, ownerId]
        );

        if (existing.length === 0) {
            await connection.rollback();
            return null;
        }

        // Update existing PG record
        await connection.execute(
            `UPDATE pgs SET
                pg_name = ?,
                description = ?,
                pg_type = ?,
                state = ?,
                city = ?,
                locality = ?,
                address = ?,
                pincode = ?,
                contact_phone = ?,
                monthly_rent = ?,
                security_deposit = ?,
                sharing_type = ?,
                available_rooms = ?,
                food_available = ?,
                amenities = ?
             WHERE pg_id = ? AND owner_id = ?`,
            [
                pgData.pg_name,
                pgData.description || null,
                pgData.pg_type,
                pgData.state,
                pgData.city,
                pgData.locality || null,
                pgData.address,
                pgData.pincode || null,
                pgData.contact_phone || null,
                pgData.monthly_rent,
                pgData.security_deposit ?? 0,
                pgData.sharing_type,
                pgData.available_rooms ?? 0,
                pgData.food_available ?? false,
                JSON.stringify(pgData.amenities || []),
                pgId,
                ownerId
            ]
        );

        let oldImageUrls = [];

        // Replace old photographs only when new photos are uploaded
        if (files.length > 0) {
            const [oldImages] = await connection.execute(
                `SELECT image_url
                 FROM pg_images
                 WHERE pg_id = ?`,
                [pgId]
            );

            oldImageUrls = oldImages.map(row => row.image_url);

            await connection.execute(
                `DELETE FROM pg_images WHERE pg_id = ?`,
                [pgId]
            );

            for (let i = 0; i < files.length; i++) {
                await connection.execute(
                    `INSERT INTO pg_images (
                        pg_id,
                        image_url,
                        public_id,
                        is_primary
                    )
                    VALUES (?, ?, ?, ?)`,
                    [
                        pgId,
                        `/uploads/${files[i].filename}`,
                        null,
                        i === 0 ? 1 : 0
                    ]
                );
            }
        }

        await connection.commit();

        return {
            oldImageUrls
        };

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
};


// ========================================
// EXISTING DELETE FUNCTION — UNCHANGED
// ========================================

const deletePg = async (pgId, ownerId) => {
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const [pgRows] = await connection.execute(
            `SELECT pg_id
             FROM pgs
             WHERE pg_id = ? AND owner_id = ?
             FOR UPDATE`,
            [pgId, ownerId]
        );

        if (pgRows.length === 0) {
            await connection.rollback();
            return null;
        }

        const [imageRows] = await connection.execute(
            `SELECT image_url
             FROM pg_images
             WHERE pg_id = ?`,
            [pgId]
        );

        await connection.execute(
            `DELETE FROM enquiries WHERE pg_id = ?`,
            [pgId]
        );

        await connection.execute(
            `DELETE FROM pg_images WHERE pg_id = ?`,
            [pgId]
        );

        await connection.execute(
            `DELETE FROM pgs
             WHERE pg_id = ? AND owner_id = ?`,
            [pgId, ownerId]
        );

        await connection.commit();

        return {
            imageUrls: imageRows.map(row => row.image_url)
        };

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
};


module.exports = {
    createPg,
    getAllApprovedPgs,
    getMyPgs,
    updatePg,
    deletePg
};