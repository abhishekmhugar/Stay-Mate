
const enquiryModel = require('../models/enquiryModel');

// Student sends an enquiry
const sendEnquiry = async (req, res) => {
    try {
        const studentId = req.user.user_id;

        const { pg_id, message } = req.body;

        if (!pg_id || !message || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: 'PG ID and enquiry message are required.'
            });
        }

        const pgId = Number(pg_id);

        if (!Number.isInteger(pgId) || pgId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid PG ID.'
            });
        }

        const enquiryId = await enquiryModel.createEnquiry(
            studentId,
            pgId,
            message.trim()
        );

        res.status(201).json({
            success: true,
            message: 'Enquiry sent successfully!',
            enquiry_id: enquiryId
        });

    } catch (error) {
        console.error('Send Enquiry Error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to send enquiry.'
        });
    }
};


// Owner views enquiries for their PGs
const getOwnerEnquiries = async (req, res) => {
    try {
        const ownerId = req.user.user_id;

        const enquiries = await enquiryModel.getOwnerEnquiries(ownerId);

        res.status(200).json({
            success: true,
            count: enquiries.length,
            enquiries
        });

    } catch (error) {
        console.error('Get Owner Enquiries Error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to fetch enquiries.'
        });
    }
};


// Owner replies to a student's enquiry
const replyToEnquiry = async (req, res) => {
    try {
        const ownerId = req.user.user_id;
        const enquiryId = Number(req.params.id);
        const { reply } = req.body;

        if (!Number.isInteger(enquiryId) || enquiryId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid enquiry ID.'
            });
        }

        if (typeof reply !== 'string' || !reply.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Reply message is required.'
            });
        }

        const updated = await enquiryModel.replyToEnquiry(
            enquiryId,
            ownerId,
            reply.trim()
        );

        if (!updated) {
            return res.status(404).json({
                success: false,
                message: 'Enquiry not found or you do not own this PG.'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Reply sent successfully!'
        });

    } catch (error) {
        console.error('Reply To Enquiry Error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to send reply.'
        });
    }
};


// Student views replies from PG owners
const getStudentNotifications = async (req, res) => {
    try {
        const studentId = req.user.user_id;

        const notifications =
            await enquiryModel.getStudentNotifications(studentId);

        res.status(200).json({
            success: true,
            count: notifications.length,
            unread_count: notifications.filter(
                notification => !notification.student_read_at
            ).length,
            notifications
        });

    } catch (error) {
        console.error('Get Student Notifications Error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to fetch notifications.'
        });
    }
};


// Student marks a notification as read
const markNotificationRead = async (req, res) => {
    try {
        const studentId = req.user.user_id;
        const enquiryId = Number(req.params.id);

        if (!Number.isInteger(enquiryId) || enquiryId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid enquiry ID.'
            });
        }

        const updated = await enquiryModel.markNotificationRead(
            enquiryId,
            studentId
        );

        if (!updated) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found or already read.'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Notification marked as read.'
        });

    } catch (error) {
        console.error('Mark Notification Read Error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to mark notification as read.'
        });
    }
};

module.exports = {
    sendEnquiry,
    getOwnerEnquiries,
    replyToEnquiry,
    getStudentNotifications,
    markNotificationRead
};
