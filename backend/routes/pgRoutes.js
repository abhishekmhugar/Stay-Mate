const express = require('express');
const router = express.Router();

const pgController = require('../controllers/pgController');

const {
    verifyToken,
    requireOwner
} = require('../middleware/authMiddleware');

const uploadPgPhotos = require('../middleware/uploadMiddleware');


// Owner submits a new PG
router.post(
    '/',
    verifyToken,
    requireOwner,
    uploadPgPhotos.array('photos', 5),
    pgController.addPg
);


// Owner gets their own PG listings
router.get(
    '/my',
    verifyToken,
    requireOwner,
    pgController.getMyPgs
);


// Owner updates an existing PG
router.put(
    '/:id',
    verifyToken,
    requireOwner,
    uploadPgPhotos.array('photos', 5),
    pgController.updatePg
);


// Owner deletes their own PG
router.delete(
    '/:id',
    verifyToken,
    requireOwner,
    pgController.deletePg
);


// Students can see approved PGs
router.get(
    '/',
    pgController.getAllPgs
);


module.exports = router;