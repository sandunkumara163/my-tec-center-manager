/**
 * Automated Local Database Backup Script
 * Connects to MongoDB Atlas and exports all collections as JSON files into a timestamped local folder.
 */
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dns = require('dns');
require('dotenv').config({ path: '.env.local' });

try {
  dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
} catch (e) {}

const defaultMongoUri =
  'mongodb+srv://sandunkumara163_db_user:s1UjWP7JCqaWgRAo@cluster0.t6r9kbr.mongodb.net/my_tec_db?retryWrites=true&w=majority';

const MONGODB_URI = process.env.MONGODB_URI || defaultMongoUri;

async function runBackup() {
  console.log('==================================================');
  console.log('   My TEC Center Manager - Local Database Backup  ');
  console.log('==================================================');
  console.log('Connecting to MongoDB Atlas...');

  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected successfully to Database!\n');

    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();

    if (collections.length === 0) {
      console.log('No collections found in database.');
      await mongoose.disconnect();
      return;
    }

    // Generate timestamp for backup folder
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
    
    const backupDir = path.resolve(__dirname, '..', 'backups', `backup_${timestamp}`);
    fs.mkdirSync(backupDir, { recursive: true });

    console.log(`Saving backup to: ${backupDir}\n`);

    let totalDocs = 0;

    for (const collInfo of collections) {
      const collName = collInfo.name;
      // Skip system collections if any
      if (collName.startsWith('system.')) continue;

      const coll = db.collection(collName);
      const docs = await coll.find({}).toArray();

      const filePath = path.join(backupDir, `${collName}.json`);
      fs.writeFileSync(filePath, JSON.stringify(docs, null, 2), 'utf8');

      console.log(`  [OK] Exported ${collName.padEnd(20)} : ${docs.length} documents -> ${collName}.json`);
      totalDocs += docs.length;
    }

    // Write a metadata file
    const meta = {
      backupDate: now.toISOString(),
      databaseName: db.databaseName,
      totalCollections: collections.length,
      totalDocuments: totalDocs,
    };
    fs.writeFileSync(path.join(backupDir, '_backup_info.json'), JSON.stringify(meta, null, 2), 'utf8');

    console.log('\n==================================================');
    console.log(`Backup completed successfully!`);
    console.log(`Total collections : ${collections.length}`);
    console.log(`Total documents   : ${totalDocs}`);
    console.log(`Backup Location   : ${backupDir}`);
    console.log('==================================================');
  } catch (error) {
    console.error('Backup failed with error:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Database connection closed.');
  }
}

runBackup();
