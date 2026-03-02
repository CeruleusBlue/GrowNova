require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');
const path = require('path');

const rateLimiter = require('./middleware/rateLimiter');
const auditLogger = require('./middleware/auditLogger');
const errorHandler = require('./middleware/errorHandler');

// Routes
const authRoutes = require('./routes/auth.routes');
const inventoryRoutes = require('./routes/inventory.routes');
const invoiceRoutes = require('./routes/invoice.routes');
const expenseRoutes = require('./routes/expense.routes');
const userRoutes = require('./routes/user.routes');
const businessRoutes = require('./routes/business.routes');
const webhookRoutes = require('./routes/webhook.routes');
const alertRoutes = require('./routes/alert.routes');
const customerRoutes = require('./routes/customer.routes');

const app = express();

// Trust proxy (for AWS/load balancer)
app.set('trust proxy', 1);

// Security headers
app.use(helmet());

// CORS
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3001',
    credentials: true,
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// HTTP request logging
if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('combined'));
}

// Rate limiting (global)
app.use('/api/', rateLimiter);

// Audit logging middleware
app.use(auditLogger);

// Health check
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        service: 'GrowNova OS API',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
    });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/users', userRoutes);
app.use('/api/business', businessRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/customers', customerRoutes);

// WhatsApp Webhook (no rate limit — Meta needs fast verification)
app.use('/webhook', webhookRoutes);

// Swagger API Docs
try {
    const swaggerDoc = YAML.load(path.join(__dirname, 'docs/swagger.yaml'));
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDoc, {
        customSiteTitle: 'GrowNova OS API',
        customCss: '.swagger-ui .topbar { background: #1a1a2e; }',
    }));
} catch (e) {
    // Swagger optional in dev
}

// 404 handler
app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
});

// Global error handler
app.use(errorHandler);

module.exports = app;
