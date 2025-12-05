import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default async function handler(req, res) {
  if (req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  
  const dataDir = path.join(__dirname, '../data');
  const productsFile = path.join(dataDir, 'products.json');
  
  await fs.ensureDir(dataDir);
  
  try {
    const { id } = req.query;
    let products = [];
    
    if (await fs.pathExists(productsFile)) {
      products = await fs.readJson(productsFile);
    }
    
    // Remove product
    const updatedProducts = products.filter(p => p.id !== id);
    await fs.writeJson(productsFile, updatedProducts);
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete product' });
  }
}