# StayMate – PG Accommodation Portal

## 1. Project Description

StayMate is a web-based PG (Paying Guest) accommodation portal developed to help students find suitable PG accommodations and allow PG owners to manage and list their properties.

The application provides a simple interface where students can explore available PG accommodations, view property details, and send enquiries. PG owners can register, log in, add their properties, upload photos, and manage enquiries.

## 2. Features

### Student Features
- Student registration and login.
- Browse available PG accommodations.
- Search and filter PG listings.
- View detailed PG information and photos.
- Send enquiries to PG owners.

### PG Owner Features
- Owner registration and login.
- Add new PG accommodation listings.
- Upload multiple PG photos.
- View and manage listed properties.
- Receive and manage student enquiries.

### General Features
- Role-based authentication.
- JWT-based authorization.
- MySQL database integration.
- Responsive frontend interface.
- Image upload functionality.

## 3. Technologies Used

**Frontend**
- HTML
- CSS
- JavaScript

**Backend**
- Node.js
- Express.js
- REST APIs
- JSON Web Token (JWT)
- Multer

**Database**
- MySQL

**Development Tools**
- Visual Studio Code
- MySQL Workbench
- Git and GitHub

## 4. Project Structure

```text
Stay-Mate/
│
├── frontend/
│   ├── pg.html
│   ├── pg.css
│   └── pg.js
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── uploads/
│   ├── server.js
│   ├── package.json
│   └── package-lock.json
│
├── selenium_test/
│
├── .gitignore
└── README.md
```

## 5. Installation Requirements

Install the following software before running the project:

- Node.js and npm
- MySQL Server
- MySQL Workbench (optional)
- Visual Studio Code
- Git

## 6. Setup Instructions

### Step 1: Clone the Repository

```bash
git clone https://github.com/abhishekmhugar/Stay-Mate.git
cd Stay-Mate
```

### Step 2: Install Backend Dependencies

```bash
cd backend
npm install
```

### Step 3: Configure Environment Variables

Create a `.env` file inside the backend folder.

Add the required configuration:

```env
PORT=3000
DB_HOST=localhost
DB_USER=your_mysql_username
DB_PASSWORD=your_mysql_password
DB_NAME=your_database_name
JWT_SECRET=your_secret_key
```

Use the actual variable names expected by the backend source code.

### Step 4: Configure MySQL Database

- Start your MySQL server.
- Create the project database.
- Execute the SQL table creation queries.
- Update the database credentials in the `.env` file.

### Step 5: Start the Backend Server

```bash
node server.js
```

The backend server will run at:

```text
http://localhost:3000
```

### Step 6: Run the Frontend

Open the `frontend/pg.html` file using a browser or VS Code Live Server.

Ensure that the frontend API base URL points to the running backend server.

## 7. Application Access

The application supports two user roles:

- Student
- PG Owner

Users can register using their details and log in using their registered credentials.

**Demo credentials:** Use registered test accounts after setting up the database. No default username or password is provided.

## 8. GitHub Repository

Project Source Code:

https://github.com/abhishekmhugar/Stay-Mate

## 9. Future Enhancements

- Online PG booking functionality.
- Online payment integration.
- Improved search and location-based filtering.
- Admin dashboard.
- Email notifications.

## 10. Conclusion

StayMate provides a simple platform connecting students looking for PG accommodations with PG owners. It demonstrates the implementation of frontend development, backend REST APIs, authentication, image uploads, and database management using modern web technologies.
