const express = require('express');
const router = express.Router();
const invoiceController = require('../controllers/invoiceController');
const { verifyToken, authorizeRole } = require('../middleware/authMiddleware');

router.use(verifyToken);

router.get('/', invoiceController.getInvoices);
router.post('/', authorizeRole('admin', 'staff'), invoiceController.createInvoice);
router.get('/:id', invoiceController.getInvoice);
router.patch('/:id/status', authorizeRole('admin', 'staff'), invoiceController.updateInvoiceStatus);
router.get('/:id/pdf', invoiceController.generatePDF);

module.exports = router;
