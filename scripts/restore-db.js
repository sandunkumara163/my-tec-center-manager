/**
 * Automated Local Database Restore Script
 * Restores collections from a specified local backup folder into MongoDB Atlas.
 * Usage: node scripts/restore-db.js [optional_folder_name]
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

async function runRestore() {
  console.log('==================================================');
  console.log('   My TEC Center Manager - Database Restore Tool  ');
  console.log('==================================================');

  const backupsBase = path.resolve(__dirname, '..', 'backups');
  if (!fs.existsSync(backupsBase)) {
    console.error('No backups directory found.');
    return;
  }

  // Determine which backup to restore
  let targetDir = process.argv[2];
  if (!targetDir) {
    // Find the latest backup
    const folders = fs
      .readdirSync(backupsBase)
      .filter((f) => fs.statSync(path.join(backupsBase, f)).isDirectory() && f.startsWith('backup_'))
      .sort()
      .reverse();

    if (folders.length === 0) {
      console.error('No backup folders found in backups/ directory.');
      return;
    }
    targetDir = path.join(backupsBase, folders[0]);
    console.log(`No folder specified. Using latest backup: ${folders[0]}`);
  } else {
    if (!path.isAbsolute(targetDir)) {
      targetDir = path.resolve(backupsBase, targetDir);
    }
  }

  if (!fs.existsSync(targetDir)) {
    console.error(`Backup folder does not exist: ${targetDir}`);
    return;
  }

  console.log(`Restoring from: ${targetDir}`);
  console.log('Connecting to MongoDB Atlas...');

  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to Database.\n');

    const db = mongoose.connection.db;
    const files = fs.readdirSync(targetDir).filter((f) => f.endsWith('.json') && !f.startsWith('_'));

    if (files.length === 0) {
      console.log('No JSON data files found in backup folder.');
      await mongoose.disconnect();
      return;
    }

    for (const file of files) {
      const collName = path.basename(file, '.json');
      const filePath = path.join(targetDir, file);
      const raw = fs.readFileSync(filePath, 'utf8');
      const docs = JSON.parse(raw);

      if (!Array.isArray(docs)) {
        console.log(`Skipping invalid format in ${file}`);
        continue;
      }

      const coll = db.collection(collName);
      // Clean existing records before restoring
      await coll.deleteMany({});

      if (docs.length > 0) {
        // Restore ObjectId format
        const parsedDocs = docs.map((d) => {
          if (d._id && typeof d._id === 'string' && /^[0-9a-fA-F]{24}$/.test(d._id)) {
            d._id = new mongoose.Types.ObjectId(d._id);
          }
          return d;
        });
        await coll.insertMany(parsedDocs);
      }

      console.log(`  [RESTORED] ${collName.padEnd(20)} : ${docs.length} documents`);
    }

    console.log('\n==================================================');
    console.log('Database restore completed successfully!');
    console.log('==================================================');
  } catch (error) {
    console.error('Restore failed with error:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Database connection closed.');
  }
}

runRestore();
