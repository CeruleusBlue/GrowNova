require('dotenv').config();
const app = require('./app');
const { testConnection } = require('./config/db');
const { connectRedis } = require('./config/redis');
const alertWorker = require('./workers/alertWorker');
const logger = require('./config/logger');

const PORT = process.env.PORT || 4000;
const isDev = process.env.NODE_ENV !== 'production';

async function bootstrap() {
    // ── PostgreSQL ────────────────────────────────────────────────────
    try {
        await testConnection();
        logger.info('✅ PostgreSQL connected');
    } catch (err) {
        if (isDev) {
            logger.warn('⚠️  PostgreSQL not available — DB routes will return 503');
            logger.warn(`   Reason: ${err.message}`);
            logger.warn('   Fix: Start PostgreSQL then run: npm run migrate');
        } else {
            logger.error('❌ PostgreSQL connection required in production:', err.message);
            process.exit(1);
        }
    }

    // ── Redis ─────────────────────────────────────────────────────────
    try {
        await connectRedis();
        logger.info('✅ Redis connected');
    } catch (err) {
        if (isDev) {
            logger.warn('⚠️  Redis not available — caching disabled');
            logger.warn(`   Reason: ${err.message}`);
        } else {
            logger.error('❌ Redis connection required in production:', err.message);
            process.exit(1);
        }
    }

    // ── HTTP Server ───────────────────────────────────────────────────
    app.listen(PORT, () => {
        logger.info('');
        logger.info('🚀 ─────────────────────────────────────────────');
        logger.info(`   GrowNova OS API  →  http://localhost:${PORT}`);
        logger.info(`   Swagger Docs     →  http://localhost:${PORT}/api/docs`);
        logger.info(`   Health Check     →  http://localhost:${PORT}/health`);
        logger.info(`   Environment      →  ${process.env.NODE_ENV}`);
        logger.info('─────────────────────────────────────────────────');
    });

    // ── Alert Workers (only if DB available) ─────────────────────────
    try {
        alertWorker.start();
        logger.info('⏰ Alert workers scheduled (IST timezone)');
    } catch (err) {
        logger.warn('⚠️  Alert workers skipped:', err.message);
    }
}

bootstrap();
