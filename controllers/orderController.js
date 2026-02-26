import { db } from "../config/firebase.js";
import { getEstimatedDelivery } from "../utils/helpers.js";

export const createOrder = async (req, res) => {
  try {
    const {
      customerName,
      email,
      phone,
      items,
      shippingAddress,
      paymentMethod,
      subtotal,
      shipping,
      tax,
      totalAmount,
    } = req.body;

    if (!customerName || !email || !phone || !items || !shippingAddress || !paymentMethod || !totalAmount) {
      return res.status(400).json({ error: "All fields are required" });
    }

    const orderId = "ORD" + Date.now();

    const docRef = await db.collection("orders").add({
      orderId,
      customerName,
      email,
      phone,
      items,
      shippingAddress,
      paymentMethod,
      paymentStatus: paymentMethod === "COD" ? "pending" : "paid",
      orderStatus: "pending",
      subtotal,
      shipping,
      tax,
      totalAmount,
      createdAt: new Date().toISOString(),
      estimatedDelivery: getEstimatedDelivery(),
    });

    res.json({
      success: true,
      message: "Order placed successfully",
      orderId: orderId,
      docId: docRef.id,
    });
  } catch (error) {
    console.error("🔥 Order Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const getAllOrders = async (req, res) => {
  try {
    const snapshot = await db.collection("orders").orderBy("createdAt", "desc").get();
    if (snapshot.empty) return res.json({ success: true, orders: [] });

    const orders = [];
    snapshot.forEach((doc) => orders.push({ id: doc.id, ...doc.data() }));
    res.json({ success: true, orders });
  } catch (error) {
    console.error("🔥 Get Orders Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const getOrdersByCustomer = async (req, res) => {
  try {
    const { email } = req.params;
    
    if (!email) {
      return res.status(400).json({ 
        success: false, 
        error: "Email is required" 
      });
    }

    console.log(`📦 Fetching orders for customer: ${email}`);

    const snapshot = await db
      .collection("orders")
      .where("email", "==", email)
      .orderBy("createdAt", "desc")
      .get();

    if (snapshot.empty) {
      console.log(`ℹ️  No orders found for ${email}`);
      return res.json({ 
        success: true, 
        orders: [],
        message: "No orders found for this customer"
      });
    }

    const orders = [];
    snapshot.forEach((doc) => {
      orders.push({ 
        id: doc.id, 
        ...doc.data() 
      });
    });

    console.log(`✅ Found ${orders.length} orders for ${email}`);

    res.json({ 
      success: true, 
      orders,
      count: orders.length
    });
  } catch (error) {
    console.error("🔥 Get Customer Orders Error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Internal Server Error",
      message: error.message 
    });
  }
};

export const trackOrder = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!orderId) {
      return res.status(400).json({ 
        success: false, 
        error: "Order ID is required" 
      });
    }

    console.log(`🔍 Tracking order: ${orderId}`);

    const snapshot = await db
      .collection("orders")
      .where("orderId", "==", orderId)
      .get();

    if (snapshot.empty) {
      console.log(`❌ Order not found: ${orderId}`);
      return res.status(404).json({ 
        success: false, 
        error: "Order not found" 
      });
    }

    const order = snapshot.docs[0].data();
    
    console.log(`✅ Order found: ${orderId} - Status: ${order.orderStatus}`);
    
    res.json({ 
      success: true, 
      order: {
        id: snapshot.docs[0].id,
        ...order
      }
    });
  } catch (error) {
    console.error("🔥 Get Order Details Error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Internal Server Error" 
    });
  }
};

export const getCustomerStats = async (req, res) => {
  try {
    const { email } = req.params;
    
    if (!email) {
      return res.status(400).json({ 
        success: false, 
        error: "Email is required" 
      });
    }

    console.log(`📊 Calculating stats for: ${email}`);

    const snapshot = await db
      .collection("orders")
      .where("email", "==", email)
      .get();

    if (snapshot.empty) {
      console.log(`ℹ️  No orders to calculate stats for ${email}`);
      return res.json({ 
        success: true, 
        stats: {
          totalOrders: 0,
          totalSpent: 0,
          activeOrders: 0,
          deliveredOrders: 0,
          pendingOrders: 0
        }
      });
    }

    let totalSpent = 0;
    let activeOrders = 0;
    let deliveredOrders = 0;
    let pendingOrders = 0;
    let cancelledOrders = 0;

    const statusCounts = {};

    snapshot.forEach((doc) => {
      const order = doc.data();
      const status = order.orderStatus?.toLowerCase() || 'unknown';
      
      statusCounts[status] = (statusCounts[status] || 0) + 1;
      
      if (status !== 'cancelled') {
        totalSpent += order.totalAmount || 0;
      }
      
      if (status === "delivered") {
        deliveredOrders++;
      } else if (status === "pending") {
        pendingOrders++;
      } else if (status === "cancelled") {
        cancelledOrders++;
      } else if (["processing", "confirmed", "shipped"].includes(status)) {
        activeOrders++;
      }
    });

    const stats = {
      totalOrders: snapshot.size,
      totalSpent: Math.round(totalSpent),
      activeOrders,
      deliveredOrders,
      pendingOrders,
      cancelledOrders,
      statusBreakdown: statusCounts
    };

    console.log(`✅ Stats calculated for ${email}:`, stats);

    res.json({ 
      success: true, 
      stats
    });
  } catch (error) {
    console.error("🔥 Get Customer Stats Error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Internal Server Error" 
    });
  }
};

export const getRecentOrders = async (req, res) => {
  try {
    const { email } = req.params;
    const { limit = 5 } = req.query;
    
    if (!email) {
      return res.status(400).json({ 
        success: false, 
        error: "Email is required" 
      });
    }

    console.log(`🔔 Fetching recent orders for notifications: ${email}`);

    const snapshot = await db
      .collection("orders")
      .where("email", "==", email)
      .orderBy("createdAt", "desc")
      .limit(parseInt(limit))
      .get();

    const orders = [];
    snapshot.forEach((doc) => {
      const order = doc.data();
      orders.push({ 
        orderId: order.orderId,
        orderStatus: order.orderStatus,
        totalAmount: order.totalAmount,
        createdAt: order.createdAt,
        items: order.items?.map(item => ({
          name: item.name,
          quantity: item.quantity
        }))
      });
    });

    console.log(`✅ Found ${orders.length} recent orders for notifications`);

    res.json({ 
      success: true, 
      orders
    });
  } catch (error) {
    console.error("🔥 Get Recent Orders Error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Internal Server Error" 
    });
  }
};

export const updateOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { orderStatus } = req.body;

    if (!orderStatus)
      return res.status(400).json({ success: false, error: "Order status is required" });

    console.log(`✏️  Updating order ${orderId} to status: ${orderStatus}`);

    const snapshot = await db.collection("orders").where("orderId", "==", orderId).get();
    if (snapshot.empty)
      return res.status(404).json({ success: false, error: "Order not found" });

    const docId = snapshot.docs[0].id;
    await db.collection("orders").doc(docId).update({
      orderStatus,
      updatedAt: new Date().toISOString(),
    });

    console.log(`✅ Order ${orderId} updated to ${orderStatus}`);

    res.json({ success: true, message: "Order status updated successfully" });
  } catch (error) {
    console.error("🔥 Update Order Status Error:", error);
    res.status(500).json({ success: false, error: "Internal Server Error" });
  }
};