const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(cors());

// Base de données PostgreSQL
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://user:password@localhost:5432/finances_db',
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false,
});

// Initialiser la base au démarrage
async function initDb() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        user_id UUID PRIMARY KEY,
        created_at TIMESTAMP DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        user_id UUID NOT NULL REFERENCES users(user_id),
        date DATE NOT NULL,
        amount NUMERIC NOT NULL,
        type VARCHAR(20),
        categoryId VARCHAR(50),
        accountId VARCHAR(50),
        note TEXT,
        recurring BOOLEAN DEFAULT false,
        linkedId TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS accounts (
        accountId VARCHAR(50) PRIMARY KEY,
        user_id UUID NOT NULL REFERENCES users(user_id),
        name VARCHAR(100),
        initialBalance NUMERIC,
        readonly BOOLEAN DEFAULT false,
        data JSON,
        created_at TIMESTAMP DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS categories (
        categoryId VARCHAR(50) PRIMARY KEY,
        user_id UUID NOT NULL REFERENCES users(user_id),
        name VARCHAR(100),
        type VARCHAR(20),
        color VARCHAR(10),
        created_at TIMESTAMP DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS goals (
        id VARCHAR(50) PRIMARY KEY,
        user_id UUID NOT NULL REFERENCES users(user_id),
        name VARCHAR(100),
        target NUMERIC,
        current NUMERIC,
        deadline DATE,
        type VARCHAR(20),
        accountId VARCHAR(50),
        description TEXT,
        sources JSON,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('✓ Base de données initialisée');
  } catch (err) {
    console.error('Erreur init DB:', err);
  }
}

// Route : Créer/récupérer l'utilisateur avec son UUID
app.post('/api/user', async (req, res) => {
  try {
    const { userId } = req.body;
    
    if (!userId) return res.status(400).json({ error: 'userId requis' });
    
    // Vérifier si l'utilisateur existe
    const existing = await pool.query('SELECT user_id FROM users WHERE user_id = $1', [userId]);
    
    if (existing.rows.length === 0) {
      // Créer le nouvel utilisateur
      await pool.query('INSERT INTO users (user_id) VALUES ($1)', [userId]);
    }
    
    res.json({ userId, message: 'Utilisateur OK' });
  } catch (err) {
    console.error('Erreur /api/user:', err);
    res.status(500).json({ error: err.message });
  }
});

// Route : Récupérer toutes les données de l'utilisateur (synchro complète)
app.get('/api/sync/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    const transactions = await pool.query(
      'SELECT * FROM transactions WHERE user_id = $1 ORDER BY date DESC',
      [userId]
    );
    const accounts = await pool.query(
      'SELECT * FROM accounts WHERE user_id = $1',
      [userId]
    );
    const categories = await pool.query(
      'SELECT * FROM categories WHERE user_id = $1',
      [userId]
    );
    const goals = await pool.query(
      'SELECT * FROM goals WHERE user_id = $1',
      [userId]
    );
    
    res.json({
      transactions: transactions.rows,
      accounts: accounts.rows,
      categories: categories.rows,
      goals: goals.rows,
    });
  } catch (err) {
    console.error('Erreur /api/sync:', err);
    res.status(500).json({ error: err.message });
  }
});

// Route : Ajouter/mettre à jour une transaction
app.post('/api/transaction', async (req, res) => {
  try {
    const { userId, transaction } = req.body;
    
    if (!userId || !transaction) return res.status(400).json({ error: 'Données manquantes' });
    
    const { id, date, amount, type, categoryId, accountId, note, recurring, linkedId } = transaction;
    
    await pool.query(
      `INSERT INTO transactions (id, user_id, date, amount, type, categoryId, accountId, note, recurring, linkedId)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (id) DO UPDATE SET
         date=$3, amount=$4, type=$5, categoryId=$6, accountId=$7, note=$8, recurring=$9, linkedId=$10, updated_at=NOW()`,
      [id, userId, date, amount, type, categoryId, accountId, note, recurring, linkedId]
    );
    
    res.json({ success: true, id });
  } catch (err) {
    console.error('Erreur /api/transaction:', err);
    res.status(500).json({ error: err.message });
  }
});

// Route : Supprimer une transaction
app.delete('/api/transaction/:userId/:id', async (req, res) => {
  try {
    const { userId, id } = req.params;
    
    await pool.query(
      'DELETE FROM transactions WHERE id = $1 AND user_id = $2',
      [id, userId]
    );
    
    res.json({ success: true });
  } catch (err) {
    console.error('Erreur DELETE transaction:', err);
    res.status(500).json({ error: err.message });
  }
});

// Route : Sauvegarder les comptes
app.post('/api/accounts', async (req, res) => {
  try {
    const { userId, accounts } = req.body;
    
    if (!userId || !Array.isArray(accounts)) return res.status(400).json({ error: 'Données manquantes' });
    
    for (const acc of accounts) {
      const { id, name, initialBalance, readonly, data } = acc;
      await pool.query(
        `INSERT INTO accounts (accountId, user_id, name, initialBalance, readonly, data)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (accountId) DO UPDATE SET
           name=$3, initialBalance=$4, readonly=$5, data=$6`,
        [id, userId, name, initialBalance, readonly, data ? JSON.stringify(data) : null]
      );
    }
    
    res.json({ success: true });
  } catch (err) {
    console.error('Erreur /api/accounts:', err);
    res.status(500).json({ error: err.message });
  }
});

// Route : Sauvegarder les catégories
app.post('/api/categories', async (req, res) => {
  try {
    const { userId, categories } = req.body;
    
    if (!userId || !Array.isArray(categories)) return res.status(400).json({ error: 'Données manquantes' });
    
    for (const cat of categories) {
      const { id, name, type, color } = cat;
      await pool.query(
        `INSERT INTO categories (categoryId, user_id, name, type, color)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (categoryId) DO UPDATE SET
           name=$3, type=$4, color=$5`,
        [id, userId, name, type, color]
      );
    }
    
    res.json({ success: true });
  } catch (err) {
    console.error('Erreur /api/categories:', err);
    res.status(500).json({ error: err.message });
  }
});

// Route : Sauvegarder les objectifs
app.post('/api/goals', async (req, res) => {
  try {
    const { userId, goals } = req.body;
    
    if (!userId || !Array.isArray(goals)) return res.status(400).json({ error: 'Données manquantes' });
    
    for (const g of goals) {
      const { id, name, target, current, deadline, type, accountId, description, sources } = g;
      await pool.query(
        `INSERT INTO goals (id, user_id, name, target, current, deadline, type, accountId, description, sources)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO UPDATE SET
           name=$3, target=$4, current=$5, deadline=$6, type=$7, accountId=$8, description=$9, sources=$10`,
        [id, userId, name, target, current, deadline, type, accountId, description, sources ? JSON.stringify(sources) : null]
      );
    }
    
    res.json({ success: true });
  } catch (err) {
    console.error('Erreur /api/goals:', err);
    res.status(500).json({ error: err.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Démarrer le serveur
const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  await initDb();
  console.log(`✓ Serveur backend lancé sur le port ${PORT}`);
});
