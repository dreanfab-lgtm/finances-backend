# Déployer le backend sur Render

## Étape 1 : Créer un compte Render
- Va sur https://render.com
- Crée un compte gratuit (email + mot de passe)

## Étape 2 : Créer une base de données PostgreSQL
1. Dashboard Render → "New +" → "PostgreSQL"
2. Nom: `finances-db`
3. Region: Europe (fr)
4. PostgreSQL Version: 15
5. Plan: Free
6. Clique "Create Database"
7. **Attends 2-3 minutes** — la DB se crée
8. Une fois créée, tu verras une **URL de connexion** → **Copie-la** (elle commence par `postgresql://`)

## Étape 3 : Déployer le backend
1. Va sur GitHub et crée un repo public nommé `finances-backend`
2. Clone le repo localement :
   ```
   git clone https://github.com/TON_USERNAME/finances-backend.git
   cd finances-backend
   ```
3. Copie les fichiers du backend dedans :
   - `server.js`
   - `package.json`
   - `.env.example` → renomme en `.env` et mets l'URL PostgreSQL
4. Push sur GitHub :
   ```
   git add .
   git commit -m "Initial commit"
   git push origin main
   ```

5. Sur Render Dashboard → "New +" → "Web Service"
6. Connecte ton repo GitHub `finances-backend`
7. Configuration :
   - **Name** : `finances-backend`
   - **Environment** : Node
   - **Build Command** : `npm install`
   - **Start Command** : `node server.js`
   - **Region** : Frankfurt (Europe)
   - **Plan** : Free

8. Ajoute les **Environment Variables** :
   - **DATABASE_URL** : colle l'URL PostgreSQL de l'étape 2
   - **PORT** : `3000`

9. Clique "Create Web Service"
10. **Attends 5-10 minutes** — le service se déploie
11. Une fois déployé, tu reçois une URL du genre `https://finances-backend.onrender.com`
12. **Note cette URL**, tu en auras besoin pour l'app

## Vérifier que ça marche
Ouvre dans le navigateur : `https://finances-backend.onrender.com/health`
Tu devrais voir : `{"status":"ok","timestamp":"..."}`

**C'est bon ! Ton backend est en ligne.**
