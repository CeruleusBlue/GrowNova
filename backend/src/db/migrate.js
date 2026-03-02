const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../../..', '.env') });
const { pool } = require('../config/db');
const logger = require('../config/logger');

async function migrate() {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('COMMIT');
        logger.info('✅ Database migration completed successfully');
    } catch (err) {
        await client.query('ROLLBACK');
        logger.error('❌ Migration failed:', err);
        process.exit(1);
    } finally {
        client.release();
        await pool.end();
    }
}

migrate();
