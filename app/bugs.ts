/** Every fault that can be switched on, and what it would cost a shop. */
export const BUGS = {
  "double-order": { title: "Two clicks, two orders", cost: "The customer is charged twice for one basket." },
  "lost-centavo": { title: "The missing centavo", cost: "Totals drift, and the books never quite match." },
  "stacked-discount": { title: "The code that works twice", cost: "Anyone can repeat a discount code until the price is tiny." },
  "oversell": { title: "Sold what isn't there", cost: "You take money for stock you don't have." },
  "someone-elses-order": { title: "The neighbour's order", cost: "Changing a number in the address bar shows another customer's name and address." },
  "still-signed-in": { title: "Signed out, still in", cost: "On a shared computer, the next person can use the account." },
  "price-from-browser": { title: "Name your own price", cost: "The shop believes whatever price the browser sends." },
  "negative-quantity": { title: "Minus one hammer", cost: "A negative quantity takes money off the bill." },
  "sorted-as-text": { title: "1,250 before 89", cost: "Cheapest-first isn't, so shoppers give up looking." },
  "wrong-day": { title: "Delivered yesterday", cost: "The delivery date moves back a day for customers in Asia." },
  "note-runs-code": { title: "The note that runs", cost: "A customer's note can take over the screen of whoever opens the order." },
  "false-thanks": { title: "Thank you for nothing", cost: "The order failed, but the page says thank you. Nobody finds out for days." },
  "lost-form": { title: "Type it all again", cost: "One hiccup wipes the form, and the customer leaves." },
  "unlabelled-field": { title: "The nameless box", cost: "A screen reader can't say what the field is for. The two screens look the same, which is why nobody notices." },
  "mouse-only": { title: "No mouse, no sale", cost: "People who use a keyboard can't add anything to the basket." },
  "cut-off-total": { title: "Off the edge", cost: "On a phone, the total runs off the side of the screen." },
} as const;
export type Bug = keyof typeof BUGS;
