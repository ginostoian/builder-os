/**
 * Puts our plans and billing portal into Stripe. See src/server/stripe-setup.ts, which the owner admin also uses.
 *
 *   STRIPE_SECRET_KEY=sk_test_... pnpm stripe:setup
 */
import Stripe from "stripe";
import { setUpPlans } from "../src/server/stripe-setup";

const key = process.env.STRIPE_SECRET_KEY;
if (!key) {
  console.error("Set STRIPE_SECRET_KEY first (test key for previews, live key for production).");
  process.exit(1);
}

setUpPlans(new Stripe(key), process.env.STRIPE_PORTAL_CONFIGURATION?.trim()).then(
  ({ log, portalId }) => {
    console.log(log.join("\n"));
    console.log(`\nBilling portal configuration: ${portalId}`);
    console.log("Set STRIPE_PORTAL_CONFIGURATION to it in Vercel, if it isn't already.");
  },
  (error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
