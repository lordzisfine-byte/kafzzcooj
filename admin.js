const express = require('express');
const fs = require('fs-extra');
const path = require('path');
const multer = require('multer');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.use('/admin', express.static('admin'));
app.use('/shop', express.static('shop'));

// Ensure data directory exists
const dataDir = path.join(__dirname, 'data');
const uploadsDir = path.join(__dirname, 'public', 'uploads');
fs.ensureDirSync(dataDir);
fs.ensureDirSync(uploadsDir);

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ storage: storage });

// Products data file path
const productsFile = path.join(dataDir, 'products.json');

// Initialize products file if it doesn't exist
if (!fs.existsSync(productsFile)) {
  fs.writeJsonSync(productsFile, []);
}

// API Routes

// Get all products
app.get('/api/products', (req, res) => {
  try {
    const products = fs.readJsonSync(productsFile);
    res.json(products);
  } catch (error) {
    res.status(500).json({ error: 'Failed to read products' });
  }
});

// Create new product
app.post('/api/products', upload.single('image'), (req, res) => {
  try {
    const products = fs.readJsonSync(productsFile);
    
    const newProduct = {
      id: Date.now().toString(),
      name: req.body.name,
      description: req.body.description,
      price: parseFloat(req.body.price),
      stock: parseInt(req.body.stock),
      category: req.body.category,
      image: req.file ? `/uploads/${req.file.filename}` : null,
      createdAt: new Date().toISOString()
    };

    products.push(newProduct);
    fs.writeJsonSync(productsFile, products);
    
    // Notify connected clients via SSE
    notifyClients('products-updated');
    
    res.json(newProduct);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create product' });
  }
});

// Delete product
app.delete('/api/products/:id', (req, res) => {
  try {
    let products = fs.readJsonSync(productsFile);
    const productId = req.params.id;
    
    // Remove image file if exists
    const productToDelete = products.find(p => p.id === productId);
    if (productToDelete && productToDelete.image) {
      const imagePath = path.join(__dirname, 'public', productToDelete.image);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }
    
    products = products.filter(p => p.id !== productId);
    fs.writeJsonSync(productsFile, products);
    
    // Notify connected clients via SSE
    notifyClients('products-updated');
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

// Update product
app.put('/api/products/:id', upload.single('image'), (req, res) => {
  try {
    const products = fs.readJsonSync(productsFile);
    const productId = req.params.id;
    const productIndex = products.findIndex(p => p.id === productId);
    
    if (productIndex === -1) {
      return res.status(404).json({ error: 'Product not found' });
    }
    
    const updatedProduct = {
      ...products[productIndex],
      name: req.body.name || products[productIndex].name,
      description: req.body.description || products[productIndex].description,
      price: req.body.price ? parseFloat(req.body.price) : products[productIndex].price,
      stock: req.body.stock ? parseInt(req.body.stock) : products[productIndex].stock,
      category: req.body.category || products[productIndex].category,
      updatedAt: new Date().toISOString()
    };
    
    // Handle new image upload
    if (req.file) {
      // Remove old image if exists
      if (products[productIndex].image) {
        const oldImagePath = path.join(__dirname, 'public', products[productIndex].image);
        if (fs.existsSync(oldImagePath)) {
          fs.unlinkSync(oldImagePath);
        }
      }
      updatedProduct.image = `/uploads/${req.file.filename}`;
    }
    
    products[productIndex] = updatedProduct;
    fs.writeJsonSync(productsFile, products);
    
    // Notify connected clients via SSE
    notifyClients('products-updated');
    
    res.json(updatedProduct);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// Server-Sent Events for real-time updates
const clients = new Set();

app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  
  const clientId = Date.now();
  clients.add(res);
  
  req.on('close', () => {
    clients.delete(res);
  });
});

function notifyClients(event) {
  clients.forEach(client => {
    client.write(`data: ${JSON.stringify({ event })}\n\n`);
  });
}

// Serve admin panel
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin', 'index.html'));
});

// Serve shop
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'shop', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});