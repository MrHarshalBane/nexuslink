const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function requiredInProduction(name, value) {
  if (process.env.NODE_ENV === 'production' && !value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: parseInt(process.env.PORT || '3000', 10),
  mongoUri: process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/nexuslink',
  jwtSecret: process.env.JWT_SECRET || 'dev_only_change_me_nexuslink_jwt_secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  imagekit: {
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY || '',
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY || '',
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT || ''
  },
  seedOnStart: process.env.SEED_ON_START === 'true'
};

requiredInProduction('MONGODB_URI', process.env.MONGODB_URI || process.env.MONGO_URI);
requiredInProduction('JWT_SECRET', process.env.JWT_SECRET);
requiredInProduction('IMAGEKIT_PUBLIC_KEY', env.imagekit.publicKey);
requiredInProduction('IMAGEKIT_PRIVATE_KEY', env.imagekit.privateKey);
requiredInProduction('IMAGEKIT_URL_ENDPOINT', env.imagekit.urlEndpoint);

if (!env.isProd && env.jwtSecret === 'dev_only_change_me_nexuslink_jwt_secret') {
  console.warn('[Config] Using development fallback JWT_SECRET. Set JWT_SECRET in server/.env.');
}

module.exports = env;
