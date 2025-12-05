import { IncomingForm } from 'formidable';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const dataDir = path.join(__dirname, '../data');
  const uploadsDir = path.join(__dirname, '../public/uploads');
  const productsFile = path.join(dataDir, 'products.json');
  
  await fs.ensureDir(dataDir);
  await fs.ensureDir(uploadsDir);
  
  const form = new IncomingForm({
    uploadDir: uploadsDir,
    keepExtensions: true,
  });
  
  form.parse(req, async (err, fields, files) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to parse form data' });
    }
    
    try {
      let products = [];
      if (await fs.pathExists(productsFile)) {
        products = await fs.readJson(productsFile);
      }
      
      const newProduct = {
        id: Date.now().toString(),
        name: fields.name,
        description: fields.description,
        price: parseFloat(fields.price),
        stock: parseInt(fields.stock),
        category: fields.category,
        image: files.image ? `/uploads/${path.basename(files.image.path)}` : null,
        createdAt: new Date().toISOString(),
      };
      
      products.push(newProduct);
      await fs.writeJson(productsFile, products);
      
      res.json(newProduct);
    } catch (error) {
      res.status(500).json({ error: 'Failed to create product' });
    }
  });
}