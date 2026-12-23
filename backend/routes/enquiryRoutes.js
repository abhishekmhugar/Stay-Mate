
const express = require('express');
const router = express.Router();

const enquiryController = require('../controllers/enquiryController');

const {
    verifyToken,
    requireOwner,
    requireStudent
} = require('../middleware/authMiddleware');


// Student sends an enquiry
router.post(
    '/',
    verifyToken,
    requireStudent,
    enquiryController.sendEnquiry
);


// Owner views enquiries for their PGs
router.get(
    '/my',
    verifyToken,
    requireOwner,
    enquiryController.getOwnerEnquiries
);


// Owner replies to a student's enquiry
router.post(
    '/:id/reply',
    verifyToken,
    requireOwner,
    enquiryController.replyToEnquiry
);

// Student receives owner replies
router.get(
    '/notifications',
    verifyToken,
    requireStudent,
    enquiryController.getStudentNotifications
);


// Student marks a notification as read
router.patch(
    '/:id/read',
    verifyToken,
    requireStudent,
    enquiryController.markNotificationRead
);

module.exports = router;
