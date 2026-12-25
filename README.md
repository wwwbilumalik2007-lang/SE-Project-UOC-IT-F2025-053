# Online Marketplace System

**Name:** ABDUL BASIT
**Roll No:** UOC-BSIT-F2025-053
**Course:** Software Engineering

## About
This is my Software Engineering semester project: an Online Marketplace (E-Commerce) System. It lets sellers list products and customers browse items, add them to a cart and place orders online. An admin can manage users, products and orders. All the data is stored in a database.

## Main Features
- User registration and login
- Product listing and categories
- Search and browse products
- Shopping cart and checkout
- Order management
- Admin panel

## Files
- **Source code:** all project code and folders
- **Database:** the .sql file with the tables and sample data
- **Documents:** project report or SRS (if any)
- **Screenshots:** pictures of the running project (if any)

## How to run this project (VS Code + XAMPP)

**You need:** [VS Code](https://code.visualstudio.com), [XAMPP](https://www.apachefriends.org) and [Node.js](https://nodejs.org) (LTS).

1. **Download:** click **Code > Download ZIP** on this page, then extract it.
2. **Start XAMPP:** start **Apache** and **MySQL**.
3. **Database:** open http://localhost/phpmyadmin, create a new empty database named `uoc_marketplace`, then import `database/uoc_marketplace_ready.sql`.
4. **Open the project:** in VS Code, choose **File > Open Folder** and select the folder that contains `server.js`.
5. **Settings:** copy `.env.example`, rename the copy to `.env`, and set `DB_PORT` to the MySQL port shown in XAMPP (usually 3306).
6. **Run:** choose **Terminal > New Terminal**, select **Command Prompt**, then run:

```
npm install
npm start
```

7. **Open the shop:** http://localhost:3000

Keep the terminal and MySQL running while you use the site.

### Demo logins

Password for all accounts: `Password@123`

| Role | Email |
|---|---|
| Admin | `admin@uocmarketplace.pk` |
| Seller | `almadina@uocmarketplace.pk` |
| Customer | `customer1@uocmarketplace.pk` |

### Common problems

- **`ECONNREFUSED`:** MySQL is not running, or `DB_PORT` in `.env` is wrong.
- **`npm` is not recognized:** install Node.js, then reopen VS Code.
- **Port 3000 already in use:** close the other terminal running the project.
