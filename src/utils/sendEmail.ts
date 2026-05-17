import nodemailer from "nodemailer";

export const sendInvoiceEmail = async (order: any) => {
  try {
    // 1. Create the Transporter
    const transporter = nodemailer.createTransport({
      service: process.env.EMAIL_SERVICE,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    // 2. Build the HTML Table for the Items
    const itemsHtml = order.items
      .map(
        (item: any) => `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #eee;">
          <strong>${item.name}</strong><br/>
          <span style="font-size: 12px; color: #777;">SKU: ${item.sku} | Size: ${item.purchasedUnit}</span>
        </td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">৳${item.priceAtPurchase.toFixed(2)}</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">৳${(item.priceAtPurchase * item.quantity).toFixed(2)}</td>
      </tr>
    `,
      )
      .join("");

    // 3. Construct the Full Email HTML
    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; border: 1px solid #eaeaea; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #27ae60; padding: 20px; text-align: center; color: white;">
          <h1 style="margin: 0;">Nut & Spice Store</h1>
          <p style="margin: 5px 0 0 0;">Thank you for your order!</p>
        </div>
        
        <div style="padding: 30px;">
          <h2 style="color: #2c3e50; margin-top: 0;">Order Summary</h2>
          <p><strong>Order ID:</strong> #${order._id.toString().substring(0, 8).toUpperCase()}</p>
          <p><strong>Date:</strong> ${new Date(order.createdAt).toLocaleDateString()}</p>
          <!-- <p><strong>Payment Method:</strong> ${order.paymentMethod}</p> -->
          <p><strong>Payment Method: </strong>Cash On Delivery</p>


          <table style="width: 100%; border-collapse: collapse; margin-top: 20px; margin-bottom: 20px;">
            <thead>
              <tr style="background-color: #f8f9fa; text-align: left;">
                <th style="padding: 10px; border-bottom: 2px solid #ddd;">Item</th>
                <th style="padding: 10px; border-bottom: 2px solid #ddd; text-align: center;">Qty</th>
                <th style="padding: 10px; border-bottom: 2px solid #ddd; text-align: right;">Price</th>
                <th style="padding: 10px; border-bottom: 2px solid #ddd; text-align: right;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3" style="padding: 10px; text-align: right; font-weight: bold;">Grand Total:</td>
                <td style="padding: 10px; text-align: right; font-weight: bold; color: #27ae60; font-size: 1.2em;">
                  ৳${order.totalAmount.toFixed(2)}
                </td>
              </tr>
            </tfoot>
          </table>

          <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px;">
            <h3 style="margin-top: 0; color: #2c3e50; font-size: 1em;">Shipping Details:</h3>
            <p style="margin: 0; color: #555;">
              ${order.shippingAddress.street}<br/>
              ${order.shippingAddress.city}, ${order.shippingAddress.postalCode}<br/>
              ${order.shippingAddress.country}
            </p>
          </div>
        </div>
        
        <div style="background-color: #f8f9fa; padding: 15px; text-align: center; font-size: 12px; color: #777; border-top: 1px solid #eaeaea;">
          <p style="margin: 0;">If you have any questions, reply to this email or contact support.</p>
        </div>
      </div>
    `;

    // 4. Send the Email
    const mailOptions = {
      from: `"Nut & Spice" <${process.env.EMAIL_USER}>`,
      to: order.shippingAddress.email, // Dynamic email from checkout!
      subject: `Order Confirmation - #${order._id.toString().substring(0, 8).toUpperCase()}`,
      html: emailHtml,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log("✉️ Invoice Email Sent:", info.messageId);
  } catch (error) {
    // We log the error but don't throw it, so a failed email doesn't crash the checkout process
    console.error("❌ Error sending invoice email:", error);
  }
};
