import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default async function handler(req, res) {
  const dataDir = path.join(__dirname, '../data');
  const productsFile = path.join(dataDir, 'products.json');
  
  // Ensure data directory exists
  await fs.ensureDir(dataDir);
  
  if (req.method === 'GET') {
    try {
      let products = [];
      if (await fs.pathExists(productsFile)) {
        products = await fs.readJson(productsFile);
      }
      res.json(products);
    } catch (error) {
      res.status(500).json({ error: 'Failed to read products' });
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}