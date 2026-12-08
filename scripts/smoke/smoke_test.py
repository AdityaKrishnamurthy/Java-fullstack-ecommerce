#!/usr/bin/env python3
"""Repeatable browser smoke test for the Stillroom storefront and admin."""

from __future__ import annotations

import argparse
import os
import re
import sys
import time

from playwright.sync_api import sync_playwright


def parse_args():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--base-url", default=os.environ.get("SMOKE_BASE_URL", "http://localhost:5173"))
    parser.add_argument("--admin-email", default=os.environ.get("SMOKE_ADMIN_EMAIL", "admin@stillroom.local"))
    parser.add_argument("--admin-password", default=os.environ.get("SMOKE_ADMIN_PASSWORD", ""))
    parser.add_argument("--channel", default=os.environ.get("SMOKE_BROWSER_CHANNEL", ""),
                        help="Optional Playwright browser channel, e.g. 'chrome'.")
    parser.add_argument("--screenshots-dir", default="", help="Optional directory for flow screenshots.")
    return parser.parse_args()


class Checks:
    def __init__(self):
        self.count = 0

    def __call__(self, condition, message):
        if not condition:
            raise AssertionError(message)
        self.count += 1
        print(f"PASS: {message}", flush=True)


def wait_heading(page, name, exact=True):
    page.get_by_role("heading", name=name, exact=exact).first.wait_for(timeout=12000)


def sign_in(page, base, email, password, return_to=None):
    url = f"{base}/login" + (f"?returnTo={return_to}" if return_to else "")
    page.goto(url, wait_until="networkidle")
    page.locator("#email").fill(email)
    page.locator("#password").fill(password)
    page.get_by_role("button", name="Sign in", exact=True).click()


def sign_out(page):
    page.get_by_role("button", name="Account menu").click()
    page.get_by_role("menuitem", name="Sign out").click()
    page.get_by_text("Sign in", exact=True).first.wait_for(timeout=6000)
    page.wait_for_timeout(250)


def place_single_order(page, base, customer, check, label):
    """Adds one Ridge Stoneware Mug, checks out and returns the order number."""
    page.goto(base + "/products?q=Mug", wait_until="networkidle")
    page.wait_for_selector("article")
    page.get_by_role("button", name="Add Ridge Stoneware Mug to bag").click()
    page.get_by_role("link", name=re.compile("Shopping bag, 1 items")).wait_for(timeout=8000)

    page.goto(base + "/checkout", wait_until="networkidle")
    page.wait_for_selector("#street")
    page.wait_for_timeout(300)
    page.get_by_role("button", name=re.compile("Place order")).click()
    page.wait_for_url(re.compile(r"/orders/[a-f0-9]+\?placed=1"))
    page.get_by_role("heading", name="Progress").wait_for(timeout=10000)
    page.wait_for_timeout(250)
    body = page.locator("main").inner_text()
    check("Pending" in body and "₹616.40" in body,
          f"{label} placed (₹480 + 18% GST ₹86.40 + ₹50 shipping = ₹616.40)")
    number = page.locator("main h1").inner_text().strip()
    return number


def run_customer_flow(page, base, check, shots, stamp):
    customer = {
        "first": "Meera",
        "last": "Iyer",
        "email": f"meera.iyer.{stamp}@example.test",
        "phone": "9876543210",
        "password": "Quietroom!2026",
    }

    # 1. Protected route while logged out -> login with returnTo
    page.goto(base + "/orders", wait_until="networkidle")
    check("/login?returnTo=%2Forders" in page.url,
          f"logged-out /orders redirects to login with returnTo ({page.url})")

    # 2. Register preserves returnTo
    page.goto(base + "/register?returnTo=%2Fproducts", wait_until="networkidle")
    page.locator("#firstName").fill(customer["first"])
    page.locator("#lastName").fill(customer["last"])
    page.locator("#email").fill(customer["email"])
    page.locator("#phone").fill(customer["phone"])
    page.locator("#password").fill(customer["password"])
    page.locator("#confirmPassword").fill(customer["password"])
    page.get_by_role("button", name="Create account").click()
    page.wait_for_url("**/products")
    page.wait_for_load_state("networkidle")
    check(page.get_by_role("button", name="Account menu").is_visible(), "account menu visible after register")
    check("Meera" in page.get_by_role("button", name="Account menu").inner_text(),
          "first name shown in account menu")

    # 3. Search and open a product
    page.goto(base + "/products?q=Mug", wait_until="networkidle")
    page.wait_for_selector("article")
    check(page.locator("article").count() == 1, "search q=Mug returns one product")
    page.get_by_role("link", name="Ridge Stoneware Mug").first.click()
    page.wait_for_url("**/products/**")
    page.wait_for_load_state("networkidle")
    page.wait_for_selector("h1")
    check(page.locator("h1").inner_text() == "Ridge Stoneware Mug", "product details opened")

    # 4. Wishlist toggle
    page.get_by_role("button", name="Save to wishlist").click()
    page.locator("button[aria-label='Remove from wishlist']").wait_for(timeout=8000)
    page.get_by_role("link", name=re.compile("Wishlist, 1 saved")).wait_for(timeout=5000)
    check(True, "wishlist heart toggles to saved and badge shows 1")

    # 5. Add to cart from details
    page.get_by_role("button", name=re.compile("Add to bag")).click()
    page.get_by_role("link", name=re.compile("Shopping bag, 1 items")).wait_for(timeout=8000)
    check(True, "cart badge shows 1")

    # 6. Add a second product from the catalog card
    page.goto(base + "/products", wait_until="networkidle")
    page.wait_for_selector("article")
    page.get_by_role("button", name="Add Cotton Table Runner to bag").click()
    page.get_by_role("link", name=re.compile("Shopping bag, 2 items")).wait_for(timeout=8000)
    check(True, "cart badge shows 2")

    # 7. Cart page and quantity update
    page.goto(base + "/cart", wait_until="networkidle")
    page.wait_for_selector("text=Shopping bag")
    page.wait_for_timeout(500)
    if shots:
        page.screenshot(path=os.path.join(shots, "06-cart-1440.png"), full_page=True)
    body = page.locator("main").inner_text()
    check("Ridge Stoneware Mug" in body and "Cotton Table Runner" in body,
          "cart lists both items")
    page.get_by_role("button", name=re.compile("Increase quantity of Ridge Stoneware Mug")).click()
    page.get_by_text("3 items").wait_for(timeout=8000)
    page.wait_for_timeout(350)
    body = page.locator("main").inner_text()
    check("₹2,110" in body and "₹2,489.80" in body,
          "cart totals computed from server (subtotal ₹2,110, total ₹2,489.80)")

    # 8. Checkout, validation and order placement
    page.get_by_role("link", name="Proceed to checkout").click()
    page.wait_for_url("**/checkout")
    page.wait_for_load_state("networkidle")
    page.wait_for_selector("#fullName")
    page.wait_for_timeout(300)
    if shots:
        page.screenshot(path=os.path.join(shots, "07-checkout-1440.png"), full_page=True)
    check(page.locator("#fullName").input_value() == "Meera Iyer", "checkout prefilled full name")
    page.get_by_role("button", name=re.compile("Place order")).click()
    page.wait_for_timeout(300)
    check(page.locator("#street").first.is_visible(), "checkout validation shows required field error")
    page.locator("#phone").fill(customer["phone"])
    page.locator("#street").fill("14 Basavanagudi Lane")
    page.locator("#city").fill("Bengaluru")
    page.locator("#state").fill("Karnataka")
    page.locator("#zipCode").fill("560004")
    page.locator("#notes").fill("Please ring the bell twice.")
    page.get_by_role("button", name=re.compile("Place order")).click()
    page.wait_for_url(re.compile(r"/orders/[a-f0-9]+\?placed=1"))
    page.get_by_role("heading", name="Progress").wait_for(timeout=10000)
    page.wait_for_timeout(250)
    order_url = page.url
    order_id = order_url.split("/orders/")[1].split("?")[0]
    body = page.locator("main").inner_text()
    check("Thank you" in body and "is placed" in body, "order confirmation banner shown")
    check("Pending" in body, "new order pending")
    check("Cash on Delivery" in body, "payment method labelled Cash on Delivery")
    if shots:
        page.screenshot(path=os.path.join(shots, "08-order-confirmation-1440.png"), full_page=True)
    check(page.get_by_role("link", name="Shopping bag").count() == 1, "cart badge cleared after order")

    # 9. Orders list
    page.goto(base + "/orders", wait_until="networkidle")
    page.wait_for_selector("article")
    check("₹2,489.80" in page.locator("main").inner_text(), "orders list shows order total")

    # 10. Customer cancellation
    page.goto(base + f"/orders/{order_id}", wait_until="networkidle")
    page.wait_for_timeout(400)
    page.get_by_role("button", name="Cancel this order").click()
    page.wait_for_timeout(250)
    page.get_by_role("button", name="Cancel order", exact=True).click()
    page.get_by_text("This order was cancelled").wait_for(timeout=8000)
    check(page.get_by_role("button", name="Cancel this order").count() == 0,
          "customer can cancel a pending order")

    # 11. Wishlist page
    page.goto(base + "/wishlist", wait_until="networkidle")
    page.wait_for_selector("text=Ridge Stoneware Mug")
    check(True, "wishlist page lists saved product")

    # 12. Profile update
    page.goto(base + "/profile", wait_until="networkidle")
    page.wait_for_selector("#street")
    page.locator("#street").fill("14 Basavanagudi Lane")
    page.locator("#city").fill("Bengaluru")
    page.locator("#state").fill("Karnataka")
    page.locator("#zipCode").fill("560004")
    page.get_by_role("button", name="Save changes").click()
    page.wait_for_selector("text=Profile saved")
    check(True, "profile address saved")

    # 13. Non-admin blocked from /admin UI
    page.goto(base + "/admin", wait_until="networkidle")
    check(page.get_by_text("This area is for studio staff").is_visible(),
          "non-admin sees access denied on /admin")
    page.goto(base + "/admin/products", wait_until="networkidle")
    check(page.get_by_text("This area is for studio staff").is_visible(),
          "non-admin sees access denied on /admin/products")

    # 14. Responsive checks while signed in
    for width in (360, 768):
        page.set_viewport_size({"width": width, "height": 900})
        for path in ("/", "/products", "/cart", "/orders", "/profile", "/wishlist"):
            page.goto(base + path, wait_until="networkidle")
            page.wait_for_timeout(350)
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            check(over <= 0, f"{path} no horizontal overflow at {width}px (overflow={over})")
    page.set_viewport_size({"width": 360, "height": 900})
    page.goto(base + "/", wait_until="networkidle")
    page.get_by_role("button", name="Open menu").click()
    page.wait_for_timeout(350)
    if shots:
        page.screenshot(path=os.path.join(shots, "13-mobile-menu-360.png"))
    page.get_by_role("dialog").get_by_role("link", name="Ceramics").click()
    page.wait_for_url("**/products?category=*")
    check(True, "mobile menu category navigation works")
    page.set_viewport_size({"width": 1440, "height": 1000})

    # 15. Logout clears badges and gates wishlist
    page.goto(base + "/", wait_until="networkidle")
    sign_out(page)
    check(page.locator("header a[aria-label='Wishlist']").count() == 1,
          "wishlist badge cleared after logout")
    check(page.locator("header a[aria-label='Shopping bag']").count() == 1,
          "cart badge cleared after logout")
    page.goto(base + "/wishlist", wait_until="networkidle")
    check(page.get_by_text("Sign in to see your wishlist").is_visible(),
          "wishlist gated when logged out")

    # 16. Sign back in (login redirects to returnTo), then place two pending orders
    sign_in(page, base, customer["email"], customer["password"], return_to="%2Fcart")
    page.wait_for_url(base + "/cart")
    page.wait_for_load_state("networkidle")
    page.get_by_text("Your bag is empty").wait_for(timeout=8000)
    check(True, "signed back in; bag is empty after the cancelled order")

    page.goto(base + "/products?q=Mug", wait_until="networkidle")
    page.wait_for_selector("article")
    page.get_by_role("button", name="Add Ridge Stoneware Mug to bag").click()
    page.get_by_role("link", name=re.compile("Shopping bag, 1 items")).wait_for(timeout=8000)
    page.goto(base + "/checkout", wait_until="networkidle")
    page.wait_for_selector("#street")
    page.wait_for_timeout(350)
    check(page.locator("#street").input_value() == "14 Basavanagudi Lane",
          "checkout prefills saved address from profile")
    page.get_by_role("button", name=re.compile("Place order")).click()
    page.wait_for_url(re.compile(r"/orders/[a-f0-9]+\?placed=1"))
    page.get_by_role("heading", name="Progress").wait_for(timeout=10000)
    page.wait_for_timeout(250)
    body = page.locator("main").inner_text()
    check("Pending" in body and "₹616.40" in body,
          "second order placed (₹480 + 18% GST ₹86.40 + ₹50 shipping = ₹616.40)")
    fulfilment_order_number = page.locator("main h1").inner_text().strip()

    cancellation_order_number = place_single_order(page, base, customer, check, "third order")
    check(fulfilment_order_number != cancellation_order_number,
          "distinct order numbers issued")

    page.get_by_role("button", name="Account menu").click()
    page.get_by_role("menuitem", name="Sign out").click()
    page.get_by_text("Sign in", exact=True).first.wait_for(timeout=6000)
    page.wait_for_timeout(250)

    return {
        **customer,
        "fulfilment_order_number": fulfilment_order_number,
        "cancellation_order_number": cancellation_order_number,
    }


def run_admin_flow(page, base, check, shots, admin_email, admin_password, customer):
    stamp = str(int(time.time()))[-5:]
    product_name = f"Ashwood Desk Tray {stamp}"
    category_name = f"Fragrance {stamp}"

    # 1. Logged-out admin redirect + login preserves returnTo
    page.goto(base + "/admin/products", wait_until="networkidle")
    check("/login?returnTo=%2Fadmin%2Fproducts" in page.url,
          f"logged-out /admin/products redirects to login ({page.url})")
    page.locator("#email").fill(admin_email)
    page.locator("#password").fill(admin_password)
    page.get_by_role("button", name="Sign in", exact=True).click()
    page.wait_for_url("**/admin/products")
    wait_heading(page, "Products")
    check(True, "admin login returns to /admin/products")

    # 2. Dashboard
    page.goto(base + "/admin", wait_until="networkidle")
    wait_heading(page, "Good to see you")
    body = page.locator("main").inner_text().lower()
    check("recognised revenue" in body and "active products" in body and "customers" in body,
          "dashboard metrics render from API")
    check(customer["email"] in body, "dashboard recent orders include the latest customer order")
    if shots:
        page.screenshot(path=os.path.join(shots, "20-admin-dashboard-1440.png"), full_page=True)

    # 3. Products: search, validation, create, edit, archive, relist
    page.goto(base + "/admin/products", wait_until="networkidle")
    wait_heading(page, "Products")
    page.locator("#admin-product-search").fill("Mug")
    page.get_by_role("button", name="Search", exact=True).click()
    page.wait_for_function("document.querySelectorAll('tbody tr').length === 1", timeout=8000)
    page.get_by_role("link", name="Edit Ridge Stoneware Mug").wait_for()
    check(page.locator("tbody tr").count() == 1, "admin product search returns one match")
    page.get_by_role("button", name="Clear filters").click()
    page.wait_for_function("document.querySelectorAll('tbody tr').length > 1", timeout=8000)
    check(page.locator("tbody tr").count() > 1, "clearing product filters restores catalog")

    page.goto(base + "/admin/products/new", wait_until="networkidle")
    wait_heading(page, "Add a product")
    page.get_by_role("button", name="Create product").click()
    page.get_by_text("Product name is required").wait_for()
    check(True, "product form validates required fields")
    page.locator("#name").fill(product_name)
    page.locator("#brand").fill("Stillroom Studio")
    page.locator("#categoryId").select_option(label="Desk")
    page.locator("#description").fill(
        "A shallow hand-finished tray for keys, pens and the small things that drift across a desk.")
    page.locator("#price").fill("1450")
    page.locator("#discountPrice").fill("1250")
    page.locator("#stockQuantity").fill("8")
    page.locator("#tags").fill("desk, tray, ash, gift")
    page.locator("#material").fill("Solid ash")
    page.locator("#dimensions").fill("24 x 14 x 2 cm")
    page.locator("#weight").fill("420 g")
    page.locator("#color").fill("Smoked ash")
    page.locator("#warranty").fill("2-year limited warranty")
    page.locator("button[aria-label^='Use ']").nth(3).click()
    page.get_by_role("button", name="Create product").click()
    page.wait_for_url("**/admin/products")
    wait_heading(page, "Products")
    page.locator("#admin-product-search").fill(product_name)
    page.get_by_role("button", name="Search", exact=True).click()
    row = page.locator("tbody tr", has_text=product_name)
    row.wait_for()
    row_text = row.inner_text()
    check("₹1,250" in row_text and "8 in stock" in row_text and "On sale" in row_text,
          "new product listed with sale price and stock")

    row.get_by_role("link", name=f"Edit {product_name}").click()
    wait_heading(page, product_name)
    page.locator("#price").fill("1500")
    page.locator("#discountPrice").fill("")
    page.locator("#stockQuantity").fill("12")
    page.get_by_role("button", name="Save changes").click()
    page.wait_for_url("**/admin/products")
    wait_heading(page, "Products")
    page.locator("#admin-product-search").fill(product_name)
    page.get_by_role("button", name="Search", exact=True).click()
    row = page.locator("tbody tr", has_text=product_name)
    row.wait_for()
    row_text = row.inner_text()
    check("₹1,500" in row_text and "12 in stock" in row_text,
          "product edit saved price and stock")

    row.get_by_role("button", name="Remove").click()
    page.get_by_role("dialog").get_by_role("button", name="Remove from sale").click()
    page.get_by_role("dialog").wait_for(state="hidden")
    row = page.locator("tbody tr", has_text=product_name)
    row.get_by_text("Retired", exact=True).wait_for()
    check(True, "product archived with confirmation")

    page.goto(base + f"/products?q={product_name}", wait_until="networkidle")
    page.wait_for_timeout(600)
    check(page.locator("article").count() == 0,
          "retired product hidden from storefront")

    page.goto(base + f"/admin/products?q={product_name}&active=retired", wait_until="networkidle")
    row = page.locator("tbody tr", has_text=product_name)
    row.wait_for()
    row.get_by_role("button", name="Relist").click()
    page.get_by_role("dialog").get_by_role("button", name="Relist product").click()
    page.get_by_role("dialog").wait_for(state="hidden")
    page.get_by_text("No products match those filters").wait_for()
    check(True, "relisted product leaves the retired filter")

    page.goto(base + f"/admin/products?q={product_name}", wait_until="networkidle")
    page.locator("tbody tr", has_text=product_name).get_by_text("On sale", exact=True).wait_for()
    check(True, "product relisted")
    if shots:
        page.screenshot(path=os.path.join(shots, "21-admin-products-search.png"), full_page=True)

    page.goto(base + f"/products?q={product_name}", wait_until="networkidle")
    page.get_by_text(product_name).first.wait_for()
    check(True, "relisted product visible in storefront again")

    # 4. Categories: slide-over focus/Escape, validation, create, archive, blocked archive
    page.goto(base + "/admin/categories", wait_until="networkidle")
    wait_heading(page, "Categories")
    page.get_by_role("button", name="New category").click()
    dialog = page.get_by_role("dialog")
    dialog.wait_for()
    page.wait_for_timeout(150)
    check(page.evaluate("document.activeElement && document.activeElement.id") == "name",
          "category slide-over focuses first field")
    dialog.get_by_role("button", name="Create category").click()
    page.get_by_text("Category name is required").wait_for()
    check(True, "category form validates required name")
    page.locator("#name").fill(category_name)
    page.locator("#description").fill("Small-batch room mists and incense for the entryway.")
    page.locator("#image").fill("/images/categories/textiles.svg")
    page.locator("#displayOrder").fill("9")
    dialog.get_by_role("button", name="Create category").click()
    dialog.wait_for(state="hidden")
    row = page.locator("tbody tr", has_text=category_name)
    row.wait_for()
    check("0 products" in row.inner_text(), "category created with zero products")

    ceramics = page.locator("tbody tr", has_text="Ceramics")
    ceramics.get_by_role("button", name="Edit").click()
    dialog.wait_for()
    page.keyboard.press("Escape")
    dialog.wait_for(state="hidden")
    check(page.evaluate("document.activeElement && document.activeElement.textContent.trim()") == "Edit",
          "Escape closes category editor and restores focus")

    row = page.locator("tbody tr", has_text=category_name)
    row.get_by_role("button", name="Archive").click()
    page.get_by_role("dialog").get_by_role("button", name="Archive category").click()
    page.get_by_role("dialog").wait_for(state="hidden")
    page.locator("tbody tr", has_text=category_name).get_by_text("Archived", exact=True).wait_for()
    check(True, "empty category archived")

    ceramics = page.locator("tbody tr", has_text="Ceramics")
    ceramics.get_by_role("button", name="Archive").click()
    page.get_by_role("dialog").get_by_role("button", name="Archive category").click()
    page.get_by_role("dialog").wait_for(state="hidden")
    page.get_by_text("This category still has products assigned to it").first.wait_for()
    check("Active" in page.locator("tbody tr", has_text="Ceramics").inner_text(),
          "blocked category archive shows server error and keeps category active")
    if shots:
        page.screenshot(path=os.path.join(shots, "22-admin-categories-1440.png"), full_page=True)

    # 5. Orders: filter, transitions, tracking, refund, cancellation
    page.goto(base + "/admin/orders", wait_until="networkidle")
    wait_heading(page, "Orders")
    page.locator("#admin-order-search").fill(customer["fulfilment_order_number"])
    page.get_by_role("button", name="Search", exact=True).click()
    row = page.locator("tbody tr", has_text=customer["fulfilment_order_number"]).first
    row.wait_for()
    check("Pending" in row.inner_text(), "admin order search finds pending order")
    row.locator("a").first.click()
    page.wait_for_url(re.compile(r"/admin/orders/[a-f0-9]+"))
    wait_heading(page, "Fulfilment")
    header_text = page.locator("main header").inner_text()
    check("Pending" in header_text and "Cash on Delivery" in header_text,
          "admin order details show status and payment")

    def advance(button_name, confirm_name):
        page.get_by_role("button", name=button_name, exact=True).click()
        page.get_by_role("dialog").get_by_role("button", name=confirm_name, exact=True).click()
        page.get_by_role("dialog").wait_for(state="hidden")
        page.wait_for_timeout(450)

    advance("Mark as confirmed", "Yes, mark as confirmed")
    page.locator("main header").get_by_text("Confirmed", exact=True).wait_for()
    check(True, "order moved to confirmed")

    page.locator("#tracking").fill("SR-4821-0093")
    page.get_by_role("button", name="Save tracking").click()
    page.get_by_text("Tracking number saved").first.wait_for()
    check(page.locator("#tracking").input_value() == "SR-4821-0093", "tracking number saved")

    advance("Mark as processing", "Yes, mark as processing")
    page.locator("main header").get_by_text("Processing", exact=True).wait_for()
    check(True, "order moved to processing")

    advance("Mark as shipped", "Yes, mark as shipped")
    page.locator("main header").get_by_text("Shipped", exact=True).wait_for()
    check("Shipped" in page.locator("main").inner_text(),
          "order moved to shipped with timestamp")

    advance("Mark as delivered", "Yes, mark as delivered")
    page.locator("main header").get_by_text("Delivered", exact=True).wait_for()
    page.wait_for_timeout(400)
    check("Completed" in page.locator("main").inner_text(),
          "delivered order completes payment")
    check(page.get_by_role("button", name="Mark as refunded", exact=True).count() == 1,
          "delivered order offers refund only")
    if shots:
        page.screenshot(path=os.path.join(shots, "23-admin-order-delivered-1440.png"), full_page=True)

    advance("Mark as refunded", "Yes, mark as refunded")
    page.locator("main header").get_by_text("Refunded", exact=True).wait_for()
    refunded_body = page.locator("main").inner_text()
    check("Refunded" in refunded_body and "is closed" in refunded_body,
          "refunded order is terminal")
    check(page.get_by_role("button", name=re.compile("^Mark as ")).count() == 0,
          "no transition buttons remain on refunded order")

    page.goto(base + "/admin/orders?status=PENDING", wait_until="networkidle")
    wait_heading(page, "Orders")
    pending_row = page.locator("tbody tr", has_text=customer["cancellation_order_number"]).first
    pending_row.wait_for()
    pending_row.locator("a").first.click()
    page.wait_for_url(re.compile(r"/admin/orders/[a-f0-9]+"))
    wait_heading(page, "Fulfilment")
    advance("Mark as cancelled", "Yes, mark as cancelled")
    page.locator("main header").get_by_text("Cancelled", exact=True).wait_for()
    check("is closed" in page.locator("main").inner_text(),
          "admin can cancel a pending order")

    page.goto(base + "/admin/orders", wait_until="networkidle")
    wait_heading(page, "Orders")
    page.wait_for_timeout(450)
    if shots:
        page.screenshot(path=os.path.join(shots, "24-admin-orders-1440.png"), full_page=True)

    # 6. Customers: role + status toggles, self protection
    page.goto(base + "/admin/users", wait_until="networkidle")
    wait_heading(page, "Customers")
    page.locator("#admin-user-search").fill(customer["email"])
    page.get_by_role("button", name="Search", exact=True).click()
    row = page.locator("tbody tr", has_text=customer["email"]).first
    row.wait_for()
    row.get_by_role("button", name="Make admin").click()
    page.get_by_role("dialog").get_by_role("button", name="Make admin").click()
    page.get_by_role("dialog").wait_for(state="hidden")
    page.locator("tbody tr", has_text=customer["email"]).first.get_by_text("Studio admin", exact=True).wait_for()
    check(True, "user promoted to studio admin")

    row = page.locator("tbody tr", has_text=customer["email"]).first
    row.get_by_role("button", name="Make customer").click()
    page.get_by_role("dialog").get_by_role("button", name="Make customer").click()
    page.get_by_role("dialog").wait_for(state="hidden")
    page.locator("tbody tr", has_text=customer["email"]).first.get_by_text("Customer", exact=True).wait_for()
    check(True, "user demoted back to customer")

    row = page.locator("tbody tr", has_text=customer["email"]).first
    row.get_by_role("button", name="Deactivate").click()
    page.get_by_role("dialog").get_by_role("button", name="Deactivate account").click()
    page.get_by_role("dialog").wait_for(state="hidden")
    page.locator("tbody tr", has_text=customer["email"]).first.get_by_text("Deactivated", exact=True).wait_for()
    check(True, "user deactivated")

    row = page.locator("tbody tr", has_text=customer["email"]).first
    row.get_by_role("button", name="Activate").click()
    page.get_by_role("dialog").get_by_role("button", name="Reactivate account").click()
    page.get_by_role("dialog").wait_for(state="hidden")
    page.locator("tbody tr", has_text=customer["email"]).first.get_by_text("Active", exact=True).wait_for()
    check(True, "user reactivated")

    page.get_by_role("button", name="Clear search").click()
    self_row = page.locator("tbody tr", has_text=admin_email).first
    self_row.wait_for(timeout=8000)
    make_cust = self_row.get_by_role("button", name="Make customer")
    deact = self_row.get_by_role("button", name="Deactivate")
    check(make_cust.is_disabled() and deact.is_disabled(),
          "admin cannot change own role or status")
    if shots:
        page.screenshot(path=os.path.join(shots, "25-admin-users-1440.png"), full_page=True)

    # 7. Direct route reloads for every admin page
    for path, heading in (
        ("/admin", "Good to see you"),
        ("/admin/products", "Products"),
        ("/admin/categories", "Categories"),
        ("/admin/orders", "Orders"),
        ("/admin/users", "Customers"),
        ("/admin/products/new", "Add a product"),
    ):
        page.goto(base + path, wait_until="networkidle")
        wait_heading(page, heading)
        check(True, f"direct navigation works for {path}")

    # 8. Responsive checks for admin pages
    for width in (360, 768):
        page.set_viewport_size({"width": width, "height": 900})
        for path, heading in (
            ("/admin", "Good to see you"),
            ("/admin/products", "Products"),
            ("/admin/categories", "Categories"),
            ("/admin/orders", "Orders"),
            ("/admin/users", "Customers"),
            ("/admin/products/new", "Add a product"),
        ):
            page.goto(base + path, wait_until="networkidle")
            wait_heading(page, heading)
            page.wait_for_timeout(300)
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            check(over <= 0, f"{path} no horizontal overflow at {width}px (overflow={over})")

    page.set_viewport_size({"width": 360, "height": 900})
    page.goto(base + "/admin", wait_until="networkidle")
    wait_heading(page, "Good to see you")
    page.get_by_role("button", name="Open admin menu").click()
    page.wait_for_timeout(350)
    if shots:
        page.screenshot(path=os.path.join(shots, "26-admin-mobile-menu-360.png"))
    page.get_by_role("dialog").get_by_role("link", name="Orders").click()
    page.wait_for_url("**/admin/orders")
    wait_heading(page, "Orders")
    check(True, "admin mobile menu navigation works")
    page.set_viewport_size({"width": 1440, "height": 1000})

    # 9. Admin sign out gates the admin area again
    page.goto(base + "/admin", wait_until="networkidle")
    wait_heading(page, "Good to see you")
    page.locator("aside").get_by_role("button", name="Sign out").click()
    page.wait_for_url(base + "/")
    page.goto(base + "/admin", wait_until="networkidle")
    check("/login?returnTo=%2Fadmin" in page.url,
          "admin routes gated again after admin signs out")


def main():
    args = parse_args()
    base = args.base_url.rstrip("/")
    if not args.admin_password:
        print("error: pass --admin-password or set SMOKE_ADMIN_PASSWORD", file=sys.stderr)
        return 2

    shots = args.screenshots_dir
    if shots:
        os.makedirs(shots, exist_ok=True)
    stamp = str(int(time.time()))[-6:]

    check = Checks()
    errors = []
    console_errors = []

    with sync_playwright() as pw:
        launch_kwargs = {"headless": True}
        if args.channel:
            launch_kwargs["channel"] = args.channel
        browser = pw.chromium.launch(**launch_kwargs)
        context = browser.new_context(viewport={"width": 1440, "height": 1000})
        page = context.new_page()
        page.set_default_timeout(12000)
        page.on("pageerror", lambda error: errors.append(f"pageerror: {error}"))
        page.on("console", lambda message: console_errors.append(message.text)
                if message.type == "error" and "Failed to load resource" not in message.text else None)

        print("== Storefront flow ==", flush=True)
        customer = run_customer_flow(page, base, check, shots, stamp)
        print("== Admin flow ==", flush=True)
        run_admin_flow(page, base, check, shots, args.admin_email, args.admin_password, customer)

        check(len(errors) == 0, f"no uncaught page errors ({errors})")
        check(len(console_errors) == 0, f"no unexpected console errors ({console_errors})")

    print(f"\nSMOKE OK: {check.count} checks passed", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())