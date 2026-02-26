import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import { db } from "./config/firebase.js";
// Import routes
import enquiryRoutes from "./routes/enquiryRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import demoOtpRoutes from "./routes/demoOtpRoutes.js"; 
import signupOtpRoutes from "./routes/signupOtpRoutes.js";     // NEW
import orderRoutes from "./routes/orderRoutes.js";
import productRoutes from "./routes/productRoutes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();
const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// API Routes
app.use("/api", enquiryRoutes);
app.use("/api", authRoutes);
app.use("/api", demoOtpRoutes);  
app.use("/api", signupOtpRoutes);    // NEW - Demo Request OTP
app.use("/api", orderRoutes);
app.use("/api", productRoutes);

// Admin Setup Route
app.post("/api/setup-admin", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    console.log(`🔧 Setting up admin: ${email}`);

    const hashedPassword = await bcrypt.hash(password, 10);
    console.log("🔒 Password hashed successfully");

    const userSnap = await db.collection("users")
      .where("email", "==", email)
      .get();

    if (!userSnap.empty) {
      const docId = userSnap.docs[0].id;
      await db.collection("users").doc(docId).update({
        password: hashedPassword,
        updatedAt: new Date().toISOString(),
      });
      console.log(`✅ Admin password updated: ${docId}`);
      
      res.json({
        success: true,
        message: "Admin password updated successfully",
        email: email,
        action: "updated"
      });
    } else {
      const docRef = await db.collection("users").add({
        fullName: "Admin",
        email: email,
        phone: "6874534901",
        password: hashedPassword,
        userType: "admin",
        createdAt: new Date().toISOString(),
      });
      console.log(`✅ New admin created: ${docRef.id}`);
      
      res.json({
        success: true,
        message: "New admin created successfully",
        email: email,
        action: "created",
        adminId: docRef.id
      });
    }
  } catch (error) {
    console.error("🔥 Setup Admin Error:", error);
    res.status(500).json({ 
      error: "Internal Server Error", 
      message: error.message 
    });
  }
});

// Start Server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════╗
║     🚀 SERVER RUNNING SUCCESSFULLY                ║
║     📡 Port: ${PORT}                              ║
║     🌐 API Base URL: http://localhost:${PORT}/api ║
║     ⚡ Status: Ready to accept requests           ║
║                                                   ║
║     📋 AVAILABLE ROUTES:                          ║
║     ✉️  Enquiry: POST /api/send-enquiry          ║
║     👤 Auth: POST /api/register, /api/login       ║
║     🎯 Demo OTP: POST /api/demo/send-otp          ║
║                  POST /api/demo/verify-otp 
 📱 Signup OTP: POST /api/signup/send-email-otp    ║
║                    POST /api/signup/verify-email-otp  ║
║                    POST /api/signup/send-phone-otp    ║
║                    POST /api/signup/verify-phone-otp  ║
║     📦 Orders: /api/orders/*                      ║
║     🛍️  Products: /api/products/*                 ║
║     🔧 Admin Setup: POST /api/setup-admin         ║
╚═══════════════════════════════════════════════════╝
  `);
});