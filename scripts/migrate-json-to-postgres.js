require('dotenv').config();

const { closeDatabase, initializeDatabase } = require('../database');

initializeDatabase()
  .then(() => {
    console.log('PostgreSQL migration check completed. JSON files were preserved.');
  })
  .catch((error) => {
    console.error(`PostgreSQL migration failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => closeDatabase());