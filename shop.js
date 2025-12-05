class Shop {
    constructor() {
        this.products = [];
        this.filteredProducts = [];
        this.cart = JSON.parse(localStorage.getItem('twst-cart')) || [];
        this.events = null;
        
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.loadProducts();
        this.updateCartUI();
        this.setupSSE();
    }
    
    bindEvents() {
        // Search input
        document.getElementById('searchInput').addEventListener('input', (e) => {
            this.filterProducts();
        });
        
        // Category filter
        document.querySelectorAll('#categoryList li').forEach(item => {
            item.addEventListener('click', (e) => {
                document.querySelectorAll('#categoryList li').forEach(li => {
                    li.classList.remove('active');
                });
                e.target.classList.add('active');
                this.filterProducts();
            });
        });
        
        // Price filter
        document.getElementById('priceRange').addEventListener('input', (e) => {
            document.getElementById('maxPrice').textContent = e.target.value;
            this.filterProducts();
        });
        
        // Sort options
        document.getElementById('sortSelect').addEventListener('change', () => {
            this.filterProducts();
        });
        
        // Cart icon
        document.querySelector('.cart-icon').addEventListener('click', () => {
            this.openCart();
        });
        
        // Cart modal close
        document.querySelector('.close').addEventListener('click', () => {
            this.closeCart();
        });
        
        document.querySelector('.close-cart').addEventListener('click', () => {
            this.closeCart();
        });
        
        // Checkout button
        document.getElementById('checkoutBtn').addEventListener('click', () => {
            this.checkout();
        });
    }
    
    async loadProducts() {
        try {
            const response = await fetch('/api/products');
            this.products = await response.json();
            this.filterProducts();
        } catch (error) {
            console.error('Error loading products:', error);
        }
    }
    
    filterProducts() {
        const searchTerm = document.getElementById('searchInput').value.toLowerCase();
        const activeCategory = document.querySelector('#categoryList li.active').dataset.category;
        const maxPrice = parseInt(document.getElementById('priceRange').value);
        const sortBy = document.getElementById('sortSelect').value;
        
        this.filteredProducts = this.products.filter(product => {
            // Search filter
            const matchesSearch = product.name.toLowerCase().includes(searchTerm) ||
                                product.description.toLowerCase().includes(searchTerm);
            
            // Category filter
            const matchesCategory = activeCategory === 'all' || product.category === activeCategory;
            
            // Price filter
            const matchesPrice = product.price <= maxPrice;
            
            return matchesSearch && matchesCategory && matchesPrice;
        });
        
        // Sort products
        this.sortProducts(sortBy);
        
        this.renderProducts();
    }
    
    sortProducts(sortBy) {
        switch(sortBy) {
            case 'price-low':
                this.filteredProducts.sort((a, b) => a.price - b.price);
                break;
            case 'price-high':
                this.filteredProducts.sort((a, b) => b.price - a.price);
                break;
            case 'name':
                this.filteredProducts.sort((a, b) => a.name.localeCompare(b.name));
                break;
            case 'newest':
                this.filteredProducts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
                break;
        }
    }
    
    renderProducts() {
        const grid = document.getElementById('productsGrid');
        
        if (this.filteredProducts.length === 0) {
            grid.innerHTML = `
                <div class="no-products">
                    <i class="fas fa-search" style="font-size: 48px; color: #ccc;"></i>
                    <p>No products found. Try different filters!</p>
                </div>
            `;
            return;
        }
        
        grid.innerHTML = this.filteredProducts.map(product => {
            const inCart = this.cart.find(item => item.id === product.id);
            const cartQuantity = inCart ? inCart.quantity : 0;
            
            return `
                <div class="product-card" data-id="${product.id}">
                    <div class="product-image">
                        ${product.image ? 
                            `<img src="${product.image}" alt="${product.name}">` :
                            `<div class="placeholder"><i class="fas fa-image"></i></div>`
                        }
                    </div>
                    <div class="product-info">
                        <h3 class="product-title">${product.name}</h3>
                        <p class="product-description">${product.description}</p>
                        <div class="product-price">$${product.price.toFixed(2)}</div>
                        <div class="product-stock ${this.getStockClass(product.stock)}">
                            <i class="fas fa-box"></i>
                            ${product.stock} in stock
                        </div>
                        <div class="product-actions">
                            <button class="btn btn-secondary view-details" data-id="${product.id}">
                                <i class="fas fa-eye"></i> Details
                            </button>
                            <button class="btn btn-primary add-to-cart" data-id="${product.id}" 
                                    ${product.stock === 0 || cartQuantity >= product.stock ? 'disabled' : ''}>
                                <i class="fas fa-cart-plus"></i> 
                                ${cartQuantity > 0 ? `(${cartQuantity}) Add More` : 'Add to Cart'}
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
        // Add event listeners
        document.querySelectorAll('.add-to-cart').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const productId = e.target.closest('.add-to-cart').dataset.id;
                this.addToCart(productId);
            });
        });
        
        document.querySelectorAll('.view-details').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const productId = e.target.closest('.view-details').dataset.id;
                this.viewProductDetails(productId);
            });
        });
    }
    
    getStockClass(stock) {
        if (stock > 10) return 'in-stock';
        if (stock > 0) return 'low-stock';
        return 'out-of-stock';
    }
    
    addToCart(productId) {
        const product = this.products.find(p => p.id === productId);
        if (!product) return;
        
        const cartItem = this.cart.find(item => item.id === productId);
        
        if (cartItem) {
            if (cartItem.quantity < product.stock) {
                cartItem.quantity++;
            } else {
                alert('Cannot add more items. Stock limit reached.');
                return;
            }
        } else {
            this.cart.push({
                id: product.id,
                name: product.name,
                price: product.price,
                image: product.image,
                quantity: 1
            });
        }
        
        this.saveCart();
        this.updateCartUI();
        this.filterProducts(); // Re-render to update button states
    }
    
    removeFromCart(productId) {
        this.cart = this.cart.filter(item => item.id !== productId);
        this.saveCart();
        this.updateCartUI();
        this.filterProducts();
    }
    
    updateCartQuantity(productId, quantity) {
        const cartItem = this.cart.find(item => item.id === productId);
        if (cartItem) {
            const product = this.products.find(p => p.id === productId);
            if (product && quantity <= product.stock && quantity > 0) {
                cartItem.quantity = quantity;
                this.saveCart();
                this.updateCartUI();
                this.filterProducts();
            }
        }
    }
    
    saveCart() {
        localStorage.setItem('twst-cart', JSON.stringify(this.cart));
    }
    
    updateCartUI() {
        const cartCount = this.cart.reduce((sum, item) => sum + item.quantity, 0);
        document.querySelector('.cart-count').textContent = cartCount;
    }
    
    openCart() {
        const modal = document.getElementById('cartModal');
        modal.classList.add('show');
        this.renderCart();
    }
    
    closeCart() {
        const modal = document.getElementById('cartModal');
        modal.classList.remove('show');
    }
    
    renderCart() {
        const cartItems = document.getElementById('cartItems');
        const cartTotal = document.getElementById('cartTotal');
        
        if (this.cart.length === 0) {
            cartItems.innerHTML = `
                <div class="empty-cart">
                    <i class="fas fa-shopping-cart"></i>
                    <p>Your cart is empty</p>
                </div>
            `;
            cartTotal.textContent = '0.00';
            return;
        }
        
        let total = 0;
        
        cartItems.innerHTML = this.cart.map(item => {
            const subtotal = item.price * item.quantity;
            total += subtotal;
            
            return `
                <div class="cart-item" data-id="${item.id}">
                    <div class="cart-item-image">
                        ${item.image ? 
                            `<img src="${item.image}" alt="${item.name}">` :
                            `<div class="placeholder"><i class="fas fa-image"></i></div>`
                        }
                    </div>
                    <div class="cart-item-details">
                        <div class="cart-item-name">${item.name}</div>
                        <div class="cart-item-price">$${item.price.toFixed(2)}</div>
                    </div>
                    <div class="cart-item-quantity">
                        <button class="quantity-btn decrease">-</button>
                        <span class="quantity">${item.quantity}</span>
                        <button class="quantity-btn increase">+</button>
                        <button class="btn btn-danger remove-item" style="margin-left: 10px;">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            `;
        }).join('');
        
        cartTotal.textContent = total.toFixed(2);
        
        // Add event listeners to cart items
        document.querySelectorAll('.decrease').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const productId = e.target.closest('.cart-item').dataset.id;
                const cartItem = this.cart.find(item => item.id === productId);
                if (cartItem && cartItem.quantity > 1) {
                    this.updateCartQuantity(productId, cartItem.quantity - 1);
                }
            });
        });
        
        document.querySelectorAll('.increase').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const productId = e.target.closest('.cart-item').dataset.id;
                const cartItem = this.cart.find(item => item.id === productId);
                if (cartItem) {
                    this.updateCartQuantity(productId, cartItem.quantity + 1);
                }
            });
        });
        
        document.querySelectorAll('.remove-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const productId = e.target.closest('.cart-item').dataset.id;
                this.removeFromCart(productId);
            });
        });
    }
    
    viewProductDetails(productId) {
        const product = this.products.find(p => p.id === productId);
        if (product) {
            alert(`
                ${product.name}
                \nPrice: $${product.price.toFixed(2)}
                \nDescription: ${product.description}
                \nCategory: ${product.category}
                \nStock: ${product.stock} available
                \nAdded: ${new Date(product.createdAt).toLocaleDateString()}
            `);
        }
    }
    
    checkout() {
        if (this.cart.length === 0) {
            alert('Your cart is empty!');
            return;
        }
        
        const total = this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        
        if (confirm(`Proceed to checkout with total: $${total.toFixed(2)}?`)) {
            alert('Checkout complete! Thank you for your purchase.');
            this.cart = [];
            this.saveCart();
            this.updateCartUI();
            this.closeCart();
            this.filterProducts();
        }
    }
    
    setupSSE() {
        // Setup Server-Sent Events connection for real-time updates
        this.events = new EventSource('/api/events');
        
        this.events.onmessage = (event) => {
            const data = JSON.parse(event.data);
            
            if (data.event === 'products-updated') {
                this.loadProducts();
                this.filterProducts();
            }
        };
        
        this.events.onerror = () => {
            // Try to reconnect after 5 seconds
            setTimeout(() => {
                this.setupSSE();
            }, 5000);
        };
    }
}

// Initialize shop when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new Shop();
});