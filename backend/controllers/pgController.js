const pgModel = require('../models/pgModel');
const fs = require('fs');
const path = require('path');


// Remove uploaded files if saving the PG fails
const removeUploadedFiles = (files) => {
    if (!files || files.length === 0) return;

    files.forEach((file) => {
        const filePath = path.join(
            __dirname,
            '..',
            'uploads',
            file.filename
        );

        fs.unlink(filePath, (error) => {
            if (error) {
                console.error('Unable to remove uploaded file:', error);
            }
        });
    });
};


// Add a new PG with photographs and amenities
const addPg = async (req, res) => {
    try {
        const {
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
        } = req.body;

        const owner_id = req.user.user_id;

        let parsedAmenities = [];

        try {
            if (amenities) {
                parsedAmenities = typeof amenities === 'string'
                    ? JSON.parse(amenities)
                    : amenities;

                if (!Array.isArray(parsedAmenities)) {
                    throw new Error('Amenities must be an array.');
                }

                if (!parsedAmenities.every(item => typeof item === 'string')) {
                    throw new Error('Invalid amenity values.');
                }
            }
        } catch (error) {
            removeUploadedFiles(req.files);

            return res.status(400).json({
                success: false,
                message: 'Invalid amenities data.'
            });
        }

        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Please upload at least one PG photograph.'
            });
        }

        if (
            !pg_name ||
            !pg_type ||
            !state ||
            !city ||
            !address ||
            monthly_rent === undefined ||
            !sharing_type
        ) {
            removeUploadedFiles(req.files);

            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields.'
            });
        }

        if (
            !Number.isFinite(Number(monthly_rent)) ||
            Number(monthly_rent) <= 0
        ) {
            removeUploadedFiles(req.files);

            return res.status(400).json({
                success: false,
                message: 'Invalid monthly rent.'
            });
        }

        if (
            !Number.isInteger(Number(owner_id)) ||
            Number(owner_id) <= 0
        ) {
            removeUploadedFiles(req.files);

            return res.status(400).json({
                success: false,
                message: 'Invalid owner information.'
            });
        }

        const pgData = {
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
            amenities: parsedAmenities
        };

        const pgId = await pgModel.createPg(pgData, req.files);

        if (!pgId) {
            removeUploadedFiles(req.files);

            return res.status(403).json({
                success: false,
                message: 'Owner account not found or not authorized.'
            });
        }

        return res.status(201).json({
            success: true,
            message: 'PG, photographs and amenities submitted successfully.',
            pg_id: pgId,
            photos_count: req.files.length,
            amenities: parsedAmenities
        });

    } catch (error) {
        removeUploadedFiles(req.files);

        console.error('Add PG Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to save PG and photographs.'
        });
    }
};


// ========================================
// UPDATE EXISTING PG
// ========================================

const updatePg = async (req, res) => {
    try {
        const pgId = Number(req.params.id);
        const ownerId = req.user.user_id;

        if (!Number.isInteger(pgId) || pgId <= 0) {
            removeUploadedFiles(req.files);

            return res.status(400).json({
                success: false,
                message: 'Invalid PG ID.'
            });
        }

        const {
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
        } = req.body;

        let parsedAmenities = [];

        try {
            if (amenities) {
                parsedAmenities = typeof amenities === 'string'
                    ? JSON.parse(amenities)
                    : amenities;
            }

            if (
                !Array.isArray(parsedAmenities) ||
                !parsedAmenities.every(item => typeof item === 'string')
            ) {
                throw new Error('Invalid amenities.');
            }

        } catch (error) {
            removeUploadedFiles(req.files);

            return res.status(400).json({
                success: false,
                message: 'Invalid amenities data.'
            });
        }

        if (
            !pg_name ||
            !pg_type ||
            !state ||
            !city ||
            !address ||
            monthly_rent === undefined ||
            !sharing_type
        ) {
            removeUploadedFiles(req.files);

            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields.'
            });
        }

        if (
            !Number.isFinite(Number(monthly_rent)) ||
            Number(monthly_rent) <= 0
        ) {
            removeUploadedFiles(req.files);

            return res.status(400).json({
                success: false,
                message: 'Invalid monthly rent.'
            });
        }

        if (
            security_deposit !== undefined &&
            (
                !Number.isFinite(Number(security_deposit)) ||
                Number(security_deposit) < 0
            )
        ) {
            removeUploadedFiles(req.files);

            return res.status(400).json({
                success: false,
                message: 'Invalid security deposit.'
            });
        }

        if (
            available_rooms !== undefined &&
            (
                !Number.isInteger(Number(available_rooms)) ||
                Number(available_rooms) < 0
            )
        ) {
            removeUploadedFiles(req.files);

            return res.status(400).json({
                success: false,
                message: 'Invalid available rooms value.'
            });
        }

        const pgData = {
            pg_name,
            description,
            pg_type,
            state,
            city,
            locality,
            address,
            pincode,
            contact_phone,
            monthly_rent: Number(monthly_rent),
            security_deposit: Number(security_deposit || 0),
            sharing_type,
            available_rooms: Number(available_rooms || 0),
            food_available: ['1', 'true', 'yes'].includes(
                String(food_available).toLowerCase()
            ),
            amenities: parsedAmenities
        };

        const result = await pgModel.updatePg(
            pgId,
            ownerId,
            pgData,
            req.files || []
        );

        if (!result) {
            removeUploadedFiles(req.files);

            return res.status(404).json({
                success: false,
                message: 'PG not found or you are not authorized to update it.'
            });
        }

        // Remove old physical photographs after successful database update
        for (const imageUrl of result.oldImageUrls) {
            const filename = path.basename(imageUrl);

            const imagePath = path.join(
                __dirname,
                '..',
                'uploads',
                filename
            );

            try {
                await fs.promises.unlink(imagePath);
            } catch (error) {
                if (error.code !== 'ENOENT') {
                    console.error('Unable to remove old PG photo:', error);
                }
            }
        }

        return res.status(200).json({
            success: true,
            message: 'PG listing updated successfully.',
            pg_id: pgId,
            photos_updated: (req.files || []).length > 0
        });

    } catch (error) {
        removeUploadedFiles(req.files);

        console.error('Update PG Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to update PG listing.'
        });
    }
};


// Get all approved PGs (for students)
const getAllPgs = async (req, res) => {
    try {
        const pgs = await pgModel.getAllApprovedPgs();

        return res.status(200).json({
            success: true,
            count: pgs.length,
            data: pgs
        });

    } catch (error) {
        console.error('Get PGs Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Internal server error.'
        });
    }
};


// Get PGs belonging to the logged-in owner
const getMyPgs = async (req, res) => {
    try {
        const ownerId = req.user.user_id;

        const pgs = await pgModel.getMyPgs(ownerId);

        return res.status(200).json({
            success: true,
            count: pgs.length,
            data: pgs
        });

    } catch (error) {
        console.error('Get My PGs Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Internal server error.'
        });
    }
};


// Existing Delete PG function — preserved
const deletePg = async (req, res) => {
    try {
        const pgId = Number(req.params.id);
        const ownerId = req.user.user_id;

        if (
            !Number.isInteger(pgId) ||
            pgId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid PG ID.'
            });
        }

        const result = await pgModel.deletePg(pgId, ownerId);

        if (!result) {
            return res.status(404).json({
                success: false,
                message: 'PG not found or you are not authorized to delete it.'
            });
        }

        for (const imageUrl of result.imageUrls) {
            const filename = path.basename(imageUrl);

            const imagePath = path.join(
                __dirname,
                '..',
                'uploads',
                filename
            );

            try {
                await fs.promises.unlink(imagePath);
            } catch (error) {
                if (error.code !== 'ENOENT') {
                    console.error('Unable to delete PG image:', error);
                }
            }
        }

        return res.status(200).json({
            success: true,
            message: 'PG and its photographs deleted successfully.'
        });

    } catch (error) {
        console.error('Delete PG Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to delete PG.'
        });
    }
};


module.exports = {
    addPg,
    updatePg,
    getAllPgs,
    getMyPgs,
    deletePg
};