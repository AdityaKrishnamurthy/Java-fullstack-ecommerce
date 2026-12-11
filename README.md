# 🛒 Java Full-Stack E-Commerce Platform

A full-stack e-commerce web application built using **Java Spring Boot, React, and MongoDB**, featuring customer shopping functionality and an administrative dashboard.

## 📌 Project Overview

This project provides an online shopping platform where users can browse products, manage shopping carts, place orders, track purchases, and submit product reviews. Administrators can manage products, categories, orders, and users through a dedicated dashboard.

## ✨ Key Features

### 👤 User Features
- Secure user authentication using JWT.
- User registration and login.
- Product browsing and search.
- Shopping cart management.
- Wishlist management.
- Order placement and tracking.
- Product reviews and ratings.
- User profile management.

### 🛠️ Admin Features
- Admin dashboard and analytics.
- Product management (Add, Update, Delete).
- Category management.
- Order management.
- User management.

## 💻 Technology Stack

| Layer | Technologies |
|---|---|
| Backend | Java 21, Spring Boot 3.2 |
| Security | Spring Security, JWT |
| Database | MongoDB |
| Data Access | Spring Data MongoDB |
| Frontend | React 18, Vite 5 |
| Styling | Tailwind CSS |
| State Management | Zustand |
| Build Tool | Maven |
| Version Control | Git, GitHub |

## 🏗️ Project Structure

```text
java-fullstack-ecommerce/
│
├── backend/
│   ├── src/
│   │   └── main/
│   │       ├── java/
│   │       └── resources/
│   ├── pom.xml
│   └── mvnw.cmd
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── store/
│   └── package.json
│
├── JAVA PROJECT IMAGES/
├── .gitignore
├── README.md
├── SETUP.md
└── Dockerfile
```

## ⚙️ Installation & Setup

### Prerequisites

- Java 21
- Node.js 18 or later
- MongoDB
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/bvikas013/java-fullstack-ecommerce.git

cd java-fullstack-ecommerce
```

### 2. Configure MongoDB and Backend

Start your local MongoDB server.

Create a `.env` file inside the `backend` directory:

```env
MONGODB_URI=mongodb://localhost:27017/ecommerce
JWT_SECRET=your-secret-key
```

Navigate to the backend:

```bash
cd backend
```

Run the Spring Boot application on Windows:

```powershell
.\mvnw.cmd spring-boot:run
```

Backend URL: `http://localhost:8080`

### 3. Configure and Run Frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside the frontend directory:

```env
VITE_API_URL=http://localhost:8080/api
```

Start the frontend:

```bash
npm run dev
```

Frontend URL: `http://localhost:5173`

## 📸 Application Screenshots

Screenshots of the application are available in the `JAVA PROJECT IMAGES` directory.

## 🔐 Security

- JWT-based authentication.
- Spring Security integration.
- Environment variables for sensitive configuration.
- `.env` files excluded from version control.

**Never commit actual credentials, database passwords, or JWT secrets.**

## 📄 License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

---

**Repository:** [bvikas013/java-fullstack-ecommerce](https://github.com/bvikas013/java-fullstack-ecommerce)

