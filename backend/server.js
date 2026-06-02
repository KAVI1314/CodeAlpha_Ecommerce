const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// MongoDB connection (use MongoDB Atlas or local)
mongoose.connect('mongodb://127.0.0.1:27017/ecommerce', {
    useNewUrlParser: true,
    useUnifiedTopology: true
}).then(() => console.log('MongoDB connected'))
    .catch(err => console.log(err));

// ========== SCHEMAS ==========
const ProductSchema = new mongoose.Schema({
    name: String,
    price: Number,
    description: String,
    category: String,
    stock: Number,
    imageUrl: String
});

const UserSchema = new mongoose.Schema({
    name: String,
    email: { type: String, unique: true },
    password: String,
    createdAt: { type: Date, default: Date.now }
});

const OrderSchema = new mongoose.Schema({
    userId: mongoose.Schema.Types.ObjectId,
    items: [{
        productId: mongoose.Schema.Types.ObjectId,
        name: String,
        price: Number,
        quantity: Number
    }],
    total: Number,
    status: { type: String, default: 'pending' },
    createdAt: { type: Date, default: Date.now }
});

const Product = mongoose.model('Product', ProductSchema);
const User = mongoose.model('User', UserSchema);
const Order = mongoose.model('Order', OrderSchema);

// ========== MIDDLEWARE ==========
const auth = (req, res, next) => {
    const token = req.header('Authorization');
    if (!token) return res.status(401).json({ error: 'Access denied' });

    try {
        const verified = jwt.verify(token, 'secretkey123');
        req.userId = verified.userId;
        next();
    } catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

// ========== ROUTES ==========
// Register
app.post('/api/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);
        const user = new User({ name, email, password: hashedPassword });
        await user.save();
        res.json({ message: 'Registration successful!' });
    } catch (err) {
        res.status(400).json({ error: 'Email already exists' });
    }
});

// Login
app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ error: 'User not found' });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(400).json({ error: 'Invalid password' });

    const token = jwt.sign({ userId: user._id }, 'secretkey123');
    res.json({ token, userId: user._id, name: user.name });
});

// Get products
app.get('/api/products', async (req, res) => {
    const products = await Product.find();
    res.json(products);
});

// Create order
app.post('/api/orders', auth, async (req, res) => {
    const { items, total } = req.body;
    const order = new Order({ userId: req.userId, items, total });
    await order.save();
    res.json({ message: 'Order placed!', orderId: order._id });
});

// Get user orders
app.get('/api/orders', auth, async (req, res) => {
    const orders = await Order.find({ userId: req.userId });
    res.json(orders);
});

// ========== SEED PRODUCTS ==========
const seedProducts = async () => {
    const count = await Product.countDocuments();
    if (count === 0) {
        await Product.insertMany([
            { name: "Gaming Laptop", price: 999, description: "High performance gaming laptop", category: "Electronics", stock: 10, imageUrl: "💻" },
            { name: "Wireless Headphones", price: 79, description: "Noise cancellation", category: "Audio", stock: 25, imageUrl: "🎧" },
            { name: "Smart Watch", price: 199, description: "Fitness tracker", category: "Wearables", stock: 15, imageUrl: "⌚" },
            { name: "4K Camera", price: 499, description: "Professional camera", category: "Photography", stock: 5, imageUrl: "📷" }
        ]);
        console.log('Products seeded!');
    }
};
seedProducts();

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));