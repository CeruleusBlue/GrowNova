const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { verifyToken, authorizeRole } = require('../middleware/authMiddleware');

router.use(verifyToken);

router.get('/', authorizeRole('admin'), userController.getUsers);
router.post('/', authorizeRole('admin'), userController.createUser);
router.put('/:id', userController.updateUser);
router.patch('/:id/toggle', authorizeRole('admin'), userController.toggleUser);
router.post('/change-password', userController.changePassword);

module.exports = router;
