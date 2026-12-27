import toast from "react-hot-toast";
import { api, errMsg } from "./api";
import { Booking } from "../types";

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

/** Razorpay (UPI/cards) when keys are configured on the server, otherwise a built-in demo payment. */
export async function payForBooking(b: Booking, user: { name: string; email: string; phone: string }, onDone: () => void) {
  try {
    const { data: order } = await api.post("/payments/order", { bookingId: b.id });
    if (order.demo) {
      if (!window.confirm(`Demo payment mode (no Razorpay keys set).\n\nPay ₹${b.price} for this job?`)) return;
      await api.post("/payments/verify", { bookingId: b.id });
      toast.success("Payment successful (demo)");
      return onDone();
    }
    if (!(await loadRazorpay()) || !window.Razorpay) return void toast.error("Could not load Razorpay. Check your connection.");
    new window.Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      order_id: order.orderId,
      name: "FixNow",
      description: b.issue.slice(0, 60),
      prefill: { name: user.name, email: user.email, contact: user.phone },
      theme: { color: "#12161F" },
      handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        try {
          await api.post("/payments/verify", { bookingId: b.id, ...resp });
          toast.success("Payment successful");
          onDone();
        } catch (e) {
          toast.error(errMsg(e));
        }
      },
    }).open();
  } catch (e) {
    toast.error(errMsg(e));
  }
}
