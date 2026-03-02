const Redis = require('ioredis');
const logger = require('./logger');

let redisClient = null;

async function connectRedis() {
    return new Promise((resolve, reject) => {
        redisClient = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
            password: process.env.REDIS_PASSWORD || undefined,
            retryStrategy: (times) => {
                if (times > 3) return null; // Stop retrying after 3 attempts
                return Math.min(times * 200, 1000);
            },
            enableOfflineQueue: false,
            connectTimeout: 5000,
            maxRetriesPerRequest: 1,
        });

        const timeout = setTimeout(() => {
            redisClient.disconnect();
            reject(new Error('Redis connection timed out after 5s'));
        }, 5500);

        redisClient.on('ready', () => {
            clearTimeout(timeout);
            logger.info('Redis ready');
            resolve(redisClient);
        });

        redisClient.on('error', (err) => {
            clearTimeout(timeout);
            logger.error('Redis error:', err.message);
            reject(err);
        });
    });
}

function getRedis() {
    return redisClient; // May be null if Redis unavailable — callers must handle
}

module.exports = { connectRedis, getRedis };
