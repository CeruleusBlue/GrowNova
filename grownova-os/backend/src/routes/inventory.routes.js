const express = require('express');
const router = express.Router();
const inventoryController = require('../controllers/inventoryController');
const { verifyToken, authorizeRole } = require('../middleware/authMiddleware');

router.use(verifyToken);

router.get('/', inventoryController.getInventory);
router.post('/', authorizeRole('admin', 'staff'), inventoryController.createProduct);
router.get('/:id', inventoryController.getProduct);
router.put('/:id', authorizeRole('admin', 'staff'), inventoryController.updateProduct);
router.delete('/:id', authorizeRole('admin'), inventoryController.deleteProduct);
router.patch('/:id/stock', authorizeRole('admin', 'staff'), inventoryController.adjustStock);

module.exports = router;
