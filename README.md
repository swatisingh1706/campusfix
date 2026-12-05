# 🏫 CampusFix — Campus Issue Reporting & Tracking System

<p align="center">
  <b>Making Campus Problem Reporting Simple, Transparent, and Trackable.</b>
</p>

<p align="center">
  A MERN Stack web application that helps students report campus-related issues and enables administrators to manage, monitor, and resolve them through a centralized platform.
</p>

---

## 📌 Overview

CampusFix is a web-based campus issue management system designed to bridge the communication gap between students and campus administration.

Students can report issues related to infrastructure, electricity, cleanliness, network connectivity, and other campus facilities. Administrators can access reported issues, monitor their progress, update statuses, and manage submissions from a dedicated dashboard.

The platform provides a structured and transparent way to handle campus complaints, reducing dependence on informal reporting methods.

## ✨ Key Features

### 👨‍🎓 Student Features
- **User Authentication:** Secure registration and login using JWT authentication.
- **Report an Issue:** Submit campus-related complaints with a title, description, and category.
- **Track Issues:** View previously submitted issues and monitor their current status.
- **Status Updates:** Stay informed as issues move from Pending to In Progress and Resolved.
- **Personal Dashboard:** Access submitted complaints in one place.

### 🛡️ Admin Features
- **Admin Authentication:** Role-based access to administrative functionality.
- **Centralized Issue Management:** View all issues submitted by students.
- **Status Management:** Update issue statuses to track resolution progress.
- **Issue Control:** Manage and delete reported issues.
- **Dashboard Analytics:** View issue-related statistics and insights.
- **CSV Export:** Export issue records for reporting and further analysis.

### 🎨 User Experience
- Modern and responsive user interface.
- Dark and light theme support.
- Toast notifications for important actions.
- Clear status indicators and organized dashboards.
- Loading and empty states for improved usability.

### 🔖 Issue Reference Tracking
- Every issue receives a unique reference ID.
- Makes individual complaints easier to identify and track.

---

## 🧰 Tech Stack

| Technology | Purpose |
|---|---|
| React.js | Frontend user interface |
| Vite | Frontend development and build tool |
| Node.js | Backend runtime |
| Express.js | REST API development |
| MongoDB Atlas | Cloud database |
| Mongoose | MongoDB object modeling |
| JWT | Authentication |
| bcryptjs | Password hashing |
| CSS | Styling and responsive design |

---

## 🏗️ Project Architecture

CampusFix follows a client-server architecture.

```text
                 ┌──────────────────────┐
                 │       Users          │
                 │  Student / Admin     │
                 └──────────┬───────────┘
                            │
                            ▼
                 ┌──────────────────────┐
                 │   React + Vite       │
                 │     Frontend         │
                 └──────────┬───────────┘
                            │
                       REST API
                            │
                            ▼
                 ┌──────────────────────┐
                 │   Node.js + Express  │
                 │      Backend        │
                 └──────────┬───────────┘
                            │
                  JWT Authentication
                            │
                            ▼
                 ┌──────────────────────┐
                 │    MongoDB Atlas     │
                 │      Database        │
                 └──────────────────────┘
```

## 📂 Project Structure

```text
campus_fix/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── index.css
│   ├── package.json
│   └── package-lock.json
│
├── backend/
│   ├── middleware/
│   │   └── authMiddleware.js
│   ├── models/
│   │   ├── User.js
│   │   └── Issue.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   └── issueRoutes.js
│   ├── server.js
│   ├── package.json
│   └── package-lock.json
│
├── .gitignore
└── README.md
```

## ⚙️ Getting Started

Follow these steps to run CampusFix locally.

### Prerequisites

Make sure you have installed:

- Node.js and npm
- MongoDB Atlas account or a MongoDB connection URI
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/swatisingh1706/campusfix.git
cd campusfix
```

### 2. Set Up the Backend

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend` directory:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
```

Replace the placeholder values with your own configuration.

Start the backend server:

```bash
npm run dev
```

The backend will run on:

`http://localhost:5000`

### 3. Set Up the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL provided by Vite, usually:

`http://localhost:5173`

## 🔌 API Endpoints

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a student |
| POST | `/api/auth/login` | Authenticate a user |

### Issue Management

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/issues` | Submit a new issue |
| GET | `/api/issues` | Retrieve issues based on user role |
| PATCH | `/api/issues/:id/status` | Update issue status (Admin) |
| DELETE | `/api/issues/:id` | Delete an issue (Admin) |

**Note:** Protected endpoints require a valid JWT token. Administrative operations require admin authorization.

## 🔄 Application Workflow

1. A student registers or logs into CampusFix.
2. The student submits a campus issue by selecting a category and providing relevant details.
3. The issue is stored in MongoDB.
4. The student can view the submitted issue and track its status.
5. The administrator logs into the admin dashboard.
6. The administrator reviews reported issues and updates their status.
7. Students can see the latest status of their complaints.

## 🔐 Security

- Passwords are hashed before being stored.
- JWT-based authentication protects private routes.
- Role-based authorization separates student and admin permissions.
- Environment variables are used for sensitive configuration.
- Backend middleware validates access to protected endpoints.

## 📸 Screenshots

Screenshots of the application will be added here.

| Login Page | Student Dashboard |
|---|---|
| Add screenshot here | Add screenshot here |

| Report an Issue | Admin Dashboard |
|---|---|
| Add screenshot here | Add screenshot here |

## 🚀 Future Enhancements

- Email notifications for issue status updates.
- Real-time notifications for newly reported issues.
- Advanced issue filtering and search.
- Department-wise issue assignment.
- More detailed administrative reports.

## 🎯 Project Objective

CampusFix aims to make campus issue management more organized, accessible, and transparent by providing students and administrators with a common digital platform.

## 👩‍💻 Developed By

**Swati Singh**

B.Tech — Computer Science and Engineering (AI & ML)

GitHub: [@swatisingh1706](https://github.com/swatisingh1706)

---

<p align="center">
  <b>CampusFix — Every Campus Deserves a Better Fix.</b>
</p>