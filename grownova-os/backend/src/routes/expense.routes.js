const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { diskStorage, MulterError } = require('multer');
const multer = require('multer');
const expenseController = require('../controllers/expenseController');
const { verifyToken, authorizeRole } = require('../middleware/authMiddleware');

// Ensure upload directory exists
const uploadDir = path.join(process.cwd(), 'uploads', 'receipts');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, `receipt-${uniqueSuffix}${path.extname(file.originalname)}`);
    },
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    fileFilter: (req, file, cb) => {
        const allowed = /\.(jpeg|jpg|png|pdf)$/i;
        if (allowed.test(path.extname(file.originalname))) return cb(null, true);
        cb(new Error('Only JPEG, PNG, PDF files are allowed'));
    },
});

router.use(verifyToken);

router.get('/', expenseController.getExpenses);
router.get('/categories', expenseController.getCategorySummary);
router.post('/', authorizeRole('admin', 'staff'), expenseController.createExpense);
router.delete('/:id', authorizeRole('admin', 'staff'), expenseController.deleteExpense);
router.post('/ocr', authorizeRole('admin', 'staff'), upload.single('receipt'), expenseController.uploadReceipt);

module.exports = router;
