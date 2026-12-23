
import os
import sys
import time
import zlib
import struct
import tempfile
import traceback
import urllib.request
from datetime import datetime
from html import escape
from pathlib import Path

from selenium import webdriver
from selenium.common.exceptions import (
    NoAlertPresentException,
    StaleElementReferenceException,
    TimeoutException,
)
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.edge.service import Service as EdgeService
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait

# ---------------------------------------------------------------------------
# 1. SETTINGS  (change here, or override with environment variables)
# ---------------------------------------------------------------------------
BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:3000")  # pg.js uses port 3000
SLOW_MO = float(os.getenv("SLOW_MO", "0.8"))      # seconds to pause after each action (so you can watch)
HEADLESS = os.getenv("HEADLESS", "0") == "1"      # 1 = run without opening a visible browser
BROWSER = os.getenv("BROWSER", "edge").lower()  # "edge" (default) or "chrome"
WAIT = int(os.getenv("WAIT", "15"))               # default explicit-wait timeout (seconds)

HERE = Path(__file__).resolve().parent
REPORT_DIR = HERE / "selenium_reports"


def _default_frontend_url():
    for candidate in (
        HERE.parent / "frontend" / "pg.html",
        HERE / "frontend" / "pg.html",
        HERE / "pg.html",
    ):
        if candidate.exists():
            return candidate.as_uri()
    return "http://127.0.0.1:5500/frontend/pg.html"   


FRONTEND_URL = os.getenv("FRONTEND_URL") or _default_frontend_url()

# ---------------------------------------------------------------------------
# 2. TEST DATA  (unique on every run)
# ---------------------------------------------------------------------------
RUN_ID = datetime.now().strftime("%m%d%H%M%S")
PASSWORD = "Test@12345"

STUDENT = {
    "name": "Selenium Student",
    "email": f"selenium.student.{RUN_ID}@example.com",
    "password": PASSWORD,
}
OWNER = {
    "name": "Selenium Owner",
    "email": f"selenium.owner.{RUN_ID}@example.com",
    "password": PASSWORD,
}

# PG created in the background (before TC05) so that the student tests always have data.
SEED_PG = {
    "name": f"Selenium Seed PG {RUN_ID}",
    "type": "Girls",
    "phone": "9876543210",
    "description": "Seed PG created by the Selenium suite.",
    "state": "Karnataka",
    "city": "Hubballi",
    "area": "Vidyanagar",
    "address": "12 Test Street, Near KLE Tech University",
    "pin": "580031",
    "rent": "9500",
    "deposit": "15000",
    "sharing": "Double",
    "rooms": "4",
    "food": "Included (3 Meals)",
}

# PG created by TC11 (the real "Owner adds a PG" test).
NEW_PG = {
    "name": f"Selenium Test PG {RUN_ID}",
    "type": "Boys",
    "phone": "9123456780",
    "description": "PG added by TC11 of the Selenium suite.",
    "state": "Karnataka",
    "city": "Dharwad",
    "area": "Saptapur",
    "address": "45 Automation Road, Dharwad",
    "pin": "580001",
    "rent": "7500",
    "deposit": "10000",
    "sharing": "Double, Triple",
    "rooms": "6",
    "food": "Optional / Paid",
}

ENQUIRY_MESSAGE = f"Hi, is a room available next month? (Selenium run {RUN_ID})"

REPLY_MESSAGE = f"Yes, please visit this week. (Selenium run {RUN_ID})"

# ---------------------------------------------------------------------------
# 3. SMALL HELPERS
# ---------------------------------------------------------------------------
driver = None
wait = None


def log(msg):
    print(f"      {msg}", flush=True)


def pause(factor=1.0):
    time.sleep(SLOW_MO * factor)


def make_test_image():
    """Creates a small valid PNG on disk (no extra libraries) for the photo upload."""
    width, height = 120, 90
    raw = b"".join(b"\x00" + bytes([40, 120, 200]) * width for _ in range(height))

    def chunk(tag, data):
        body = tag + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)

    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw))
        + chunk(b"IEND", b"")
    )
    path = Path(tempfile.gettempdir()) / "selenium_pg_photo.png"
    path.write_bytes(png)
    return str(path)


def make_driver():
    is_edge = BROWSER == "edge"
    opts = webdriver.EdgeOptions() if is_edge else webdriver.ChromeOptions()   # Edge is Chromium-based
    if HEADLESS:
        opts.add_argument("--headless=new")
        opts.add_argument("--window-size=1440,1000")
    else:
        opts.add_argument("--start-maximized")
    if os.getenv("NO_SANDBOX") == "1":
        opts.add_argument("--no-sandbox")
        opts.add_argument("--disable-dev-shm-usage")
    if os.getenv("BROWSER_BINARY") or os.getenv("CHROME_BINARY"):
        opts.binary_location = os.getenv("BROWSER_BINARY") or os.environ["CHROME_BINARY"]
    opts.add_experimental_option("excludeSwitches", ["enable-logging", "enable-automation"])
    opts.add_experimental_option(
        "prefs",
        {
            "credentials_enable_service": False,
            "profile.password_manager_enabled": False,
            "profile.password_manager_leak_detection": False,
        },
    )
    driver_path = os.getenv("DRIVER_PATH") or os.getenv("CHROMEDRIVER_PATH")
    if is_edge:
        service = EdgeService(driver_path) if driver_path else None
        return webdriver.Edge(service=service, options=opts) if service else webdriver.Edge(options=opts)
    if driver_path:
        return webdriver.Chrome(service=Service(driver_path), options=opts)
    return webdriver.Chrome(options=opts)          # Selenium Manager finds/downloads the driver


def by_id(element_id):
    return driver.find_element(By.ID, element_id)


def is_shown(element_id):
    try:
        return by_id(element_id).is_displayed()
    except Exception:
        return False


def wait_shown(element_id, timeout=WAIT):
    return WebDriverWait(driver, timeout).until(EC.visibility_of_element_located((By.ID, element_id)))


def wait_hidden(element_id, timeout=WAIT):
    return WebDriverWait(driver, timeout).until(EC.invisibility_of_element_located((By.ID, element_id)))


def scroll_to(element):
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", element)


def click(element):
    scroll_to(element)
    try:
        element.click()
    except Exception:
        driver.execute_script("arguments[0].click();", element)   # fallback when something overlaps
    pause(0.5)


def click_id(element_id):
    click(wait_shown(element_id))


def type_into(element_id, text):
    el = wait_shown(element_id)
    scroll_to(el)
    if el.get_attribute("readonly"):
        click(el)                      # login/register fields unlock only when clicked
    el.clear()
    el.send_keys(text)


def choose_option(element_id, visible_text):
    """Select a dropdown option and fire the 'input' event the page listens for."""
    el = wait_shown(element_id)
    scroll_to(el)
    Select(el).select_by_visible_text(visible_text)
    driver.execute_script(
        "arguments[0].dispatchEvent(new Event('input', {bubbles: true}));", el
    )
    pause(0.5)


def pick_role(role):
    radio = driver.find_element(By.CSS_SELECTOR, f'input[name="role"][value="{role}"]')
    driver.execute_script("arguments[0].click();", radio)


def wait_alert(timeout=WAIT):
    return WebDriverWait(driver, timeout).until(EC.alert_is_present())


def accept_alert(timeout=WAIT):
    alert = wait_alert(timeout)
    text = alert.text
    pause(0.8)
    alert.accept()
    return text


def card_with_title(grid_id, title):
    """Return the .pg-card inside #grid_id whose <h3> equals `title` (or None)."""
    for card in driver.find_elements(By.CSS_SELECTOR, f"#{grid_id} .pg-card"):
        try:
            if card.find_element(By.TAG_NAME, "h3").text.strip() == title:
                return card
        except Exception:
            continue
    return None


def wait_for_card(grid_id, title, timeout=WAIT):
    end = time.time() + timeout
    while time.time() < end:
        card = card_with_title(grid_id, title)
        if card is not None and card.is_displayed():
            return card
        time.sleep(0.3)
    raise AssertionError(f'PG card "{title}" did not appear in #{grid_id}.')


def check(condition, message):
    if not condition:
        raise AssertionError(message)


# ---------------------------------------------------------------------------
# 4. REUSABLE UI ACTIONS (the same clicks a human would do)
# ---------------------------------------------------------------------------
def open_site():
    driver.get(FRONTEND_URL)
    wait_shown("loginScreen")
    pause()


def logged_in_label():
    return by_id("loggedUserLabel").text if is_shown("mainApp") else ""


def ui_logout():
    if is_shown("mainApp"):
        click_id("logoutBtn")
        wait_shown("loginScreen")
        pause()


def ui_register(user, role):
    """Fills the Register tab and submits. Returns (alert_text_or_None, message_under_form)."""
    check(is_shown("loginScreen"), "Login screen is not visible (are you still logged in?).")
    click_id("registerTab")
    wait_shown("nameGroup")
    type_into("userName", user["name"])
    type_into("userEmail", user["email"])
    type_into("userPassword", user["password"])
    pick_role(role)
    pause()
    click_id("authSubmitBtn")

    end = time.time() + WAIT
    while time.time() < end:
        try:
            alert = driver.switch_to.alert
            text = alert.text
            pause(0.8)
            alert.accept()
            time.sleep(0.4)
            return text, by_id("authError").text.strip()
        except NoAlertPresentException:
            pass
        msg = by_id("authError").text.strip()
        if msg and by_id("authSubmitBtn").is_enabled():
            return None, msg
        time.sleep(0.2)
    raise AssertionError("Registration did not finish (no alert and no message). Is the backend running?")


def ui_login(user, role):
    """Fills the Login tab and submits. Returns the error message ('' when login worked)."""
    check(is_shown("loginScreen"), "Login screen is not visible (are you still logged in?).")
    click_id("loginTab")
    type_into("userEmail", user["email"])
    type_into("userPassword", user["password"])
    pick_role(role)
    pause()
    click_id("authSubmitBtn")

    end = time.time() + WAIT
    while time.time() < end:
        if is_shown("mainApp"):
            pause()
            return ""
        msg = by_id("authError").text.strip()
        if msg and by_id("authSubmitBtn").is_enabled():
            return msg
        time.sleep(0.2)
    raise AssertionError("Login did not finish. Is the backend running on port 3000?")


def ensure_student():
    """Creates the test student if this run has not done so yet."""
    if CONTEXT.get("student_ready"):
        return
    ui_logout()
    alert_text, message = ui_register(STUDENT, "student")
    check(alert_text and "created" in alert_text.lower(), f"Set-up: student registration failed -> {message}")
    CONTEXT["student_ready"] = True


def ensure_owner():
    """Creates the test owner if this run has not done so yet."""
    if CONTEXT.get("owner_ready"):
        return
    ui_logout()
    alert_text, message = ui_register(OWNER, "owner")
    check(alert_text and "created" in alert_text.lower(), f"Set-up: owner registration failed -> {message}")
    CONTEXT["owner_ready"] = True


def open_details(title):
    reset_filters()
    card = wait_for_card("studentGrid", title)
    click(card.find_element(By.XPATH, ".//button[contains(., 'View Details')]"))
    wait_shown("detailPage")


def send_enquiry():
    login_as("student")
    wait_student_listings()
    open_details(SEED_PG["name"])
    type_into("enquiryMessage", ENQUIRY_MESSAGE)
    click(driver.find_element(By.CSS_SELECTOR, "#studentEnquiryForm button[type='submit']"))
    WebDriverWait(driver, WAIT).until(
        lambda d: by_id("enquirySuccess").text.strip() or by_id("enquiryError").text.strip()
    )


def ensure_enquiry():
    ensure_seed_pg()
    if not CONTEXT.get("enquiry_sent"):
        send_enquiry()
        check(not by_id("enquiryError").text.strip(), "Set-up: enquiry could not be sent.")
        CONTEXT["enquiry_sent"] = True


def my_enquiry_card():
    """Owner inbox card holding this run's enquiry."""
    def find(_):
        for card in visible_cards("ownerEnquiriesGrid"):
            if ENQUIRY_MESSAGE in card.text:
                return card
        return False
    return WebDriverWait(driver, WAIT, ignored_exceptions=[StaleElementReferenceException]).until(find)


def send_reply():
    login_as("owner")
    click_id("refreshEnquiriesBtn")
    box = my_enquiry_card().find_element(By.TAG_NAME, "textarea")
    scroll_to(box)
    box.send_keys(REPLY_MESSAGE)
    click(my_enquiry_card().find_element(By.CSS_SELECTOR, ".owner-reply-form button"))
    text = accept_alert()
    check("reply sent" in text.lower(), f"Unexpected alert: {text!r}")
    CONTEXT["reply_sent"] = True


def ensure_reply():
    ensure_enquiry()
    if not CONTEXT.get("reply_sent"):
        send_reply()


def ensure_new_pg():
    ensure_seed_pg()
    login_as("owner")
    if not CONTEXT.get("new_pg"):
        add_pg(NEW_PG)
        CONTEXT["new_pg"] = True
    wait_for_card("ownerGrid", NEW_PG["name"])


def login_as(role):
    """Make sure the browser is logged in as the test student / owner on their dashboard."""
    ensure_student() if role == "student" else ensure_owner()
    user = STUDENT if role == "student" else OWNER
    tag = "(Student)" if role == "student" else "(Owner)"
    if is_shown("mainApp") and tag in by_id("loggedUserLabel").text:
        if is_shown("detailPage"):
            click_id("backToListingsBtn")
        return
    if not is_shown("loginScreen") and not is_shown("mainApp"):
        open_site()
    ui_logout()
    error = ui_login(user, role)
    check(error == "", f"Could not log in as {role}: {error}")
    wait_shown("studentSection" if role == "student" else "ownerSection")


def wait_student_listings():
    """Waits until the student dashboard finished loading (cards or an empty-state message)."""
    def loaded(_):
        if is_shown("studentGrid"):
            return True
        return "Loading PG" not in by_id("studentEmptyState").text and is_shown("studentEmptyState")

    WebDriverWait(driver, WAIT).until(loaded)
    pause()


def visible_cards(grid_id):
    return [c for c in driver.find_elements(By.CSS_SELECTOR, f"#{grid_id} .pg-card") if c.is_displayed()]


def reset_filters():
    click_id("clearFiltersBtn")
    pause(0.5)


def add_pg(pg):
    """Owner dashboard -> 'Add Your PG' -> fill the whole form -> publish."""
    click_id("toggleFormBtn")
    wait_shown("pgFormCard")
    type_into("pgName", pg["name"])
    choose_option("pgType", pg["type"])
    type_into("contactNumber", pg["phone"])
    type_into("pgDescription", pg["description"])
    type_into("pgState", pg["state"])
    type_into("pgCity", pg["city"])
    type_into("pgArea", pg["area"])
    type_into("pgAddress", pg["address"])
    type_into("pgPin", pg["pin"])
    type_into("monthlyRent", pg["rent"])
    type_into("securityDeposit", pg["deposit"])
    type_into("sharingType", pg["sharing"])
    type_into("availableRooms", pg["rooms"])
    choose_option("foodAvailability", pg["food"])

    for box in driver.find_elements(By.CSS_SELECTOR, '#pgForm input[name="amenity"]')[:3]:
        driver.execute_script("arguments[0].click();", box)     # Wi-Fi, Washing machine, Parking
    type_into("otherFacilities", "Geyser, Study Table")

    photo_input = by_id("pgPhotos")
    scroll_to(photo_input)
    photo_input.send_keys(make_test_image())
    WebDriverWait(driver, WAIT).until(
        lambda d: len(d.find_elements(By.CSS_SELECTOR, "#photoPreviewRow .preview-item")) == 1
    )
    pause()

    click(driver.find_element(By.CSS_SELECTOR, '#pgForm button[type="submit"]'))

    end = time.time() + 25
    while time.time() < end:
        try:
            alert = driver.switch_to.alert
            text = alert.text
            pause(0.8)
            alert.accept()
            time.sleep(0.4)
            return text
        except NoAlertPresentException:
            pass
        error = by_id("pgFormError").text.strip()
        if error:
            raise AssertionError(f"Backend/form rejected the PG: {error}")
        time.sleep(0.2)
    raise AssertionError("Publishing the PG did not finish (no success alert).")


def ensure_seed_pg():
    """Background set-up (not a test case): owner account + one PG so student tests have data."""
    if CONTEXT.get("seed_ready"):
        return
    log("[set-up] creating a seed PG ...")
    login_as("owner")
    add_pg(SEED_PG)
    wait_for_card("ownerGrid", SEED_PG["name"])
    ui_logout()
    CONTEXT["seed_ready"] = True


CONTEXT = {}

# ---------------------------------------------------------------------------
# 5. THE 12 TEST CASES
# ---------------------------------------------------------------------------
TESTS = []


def testcase(tc_id, title):
    def register(fn):
        TESTS.append((tc_id, title, fn))
        return fn
    return register


@testcase("TC01", "Website opens successfully")
def tc01():
    open_site()
    check("StayMate" in driver.title, f"Unexpected page title: {driver.title!r}")
    check(is_shown("authForm"), "Login/Register form is not visible.")
    check(is_shown("userEmail") and is_shown("userPassword"), "E-mail / password fields missing.")
    check(not is_shown("mainApp"), "Main app should be hidden before login.")
    check("Login" in by_id("authSubmitBtn").text, "Submit button should say 'Login'.")
    log(f"Opened {FRONTEND_URL}  |  title = {driver.title!r}")


@testcase("TC02", "Student registration")
def tc02():
    if not is_shown("loginScreen"):
        open_site()
    alert_text, message = ui_register(STUDENT, "student")
    log(f"Alert: {alert_text!r} | Message: {message!r}")
    check(alert_text is not None, f"No success alert after registering. Message: {message!r}")
    check("created successfully" in alert_text.lower(), f"Unexpected alert text: {alert_text!r}")
    check("Registration successful" in message, f"Expected the success message, got {message!r}")
    check("Login" in by_id("authSubmitBtn").text, "Page should switch back to the Login tab.")
    CONTEXT["student_ready"] = True


@testcase("TC03", "Student login")
def tc03():
    if not is_shown("loginScreen"):
        open_site()
    ensure_student()
    error = ui_login(STUDENT, "student")
    check(error == "", f"Valid student login failed: {error}")
    wait_shown("studentSection")
    label = by_id("loggedUserLabel").text
    log(f"Logged in as: {label}")
    check(STUDENT["name"] in label and "Student" in label, f"Wrong user label: {label!r}")
    check(not is_shown("ownerSection"), "Owner dashboard must not be visible to a student.")
    check("Find Your Ideal PG" in by_id("studentSection").text, "Student dashboard heading missing.")
    # bonus: logout works
    ui_logout()
    check(is_shown("loginScreen") and not is_shown("mainApp"), "Logout did not return to the login screen.")


@testcase("TC04", "Invalid login validation")
def tc04():
    if not is_shown("loginScreen"):
        open_site()
    ensure_student()
    ui_logout()

    # a) wrong password
    msg = ui_login({"email": STUDENT["email"], "password": "WrongPass@999"}, "student")
    log(f"Wrong password   -> {msg!r}")
    check("Incorrect email or password" in msg, f"Wrong-password message was {msg!r}")

    # b) unregistered e-mail
    msg = ui_login({"email": f"nobody.{RUN_ID}@example.com", "password": PASSWORD}, "student")
    log(f"Unknown account  -> {msg!r}")
    check("Account not found" in msg, f"Unknown-account message was {msg!r}")

    # c) badly formatted e-mail
    msg = ui_login({"email": "not-an-email", "password": PASSWORD}, "student")
    log(f"Invalid e-mail   -> {msg!r}")
    check("valid email" in msg.lower(), f"Invalid-email message was {msg!r}")

    # d) empty password
    click_id("loginTab")
    type_into("userEmail", STUDENT["email"])
    type_into("userPassword", "temp")
    by_id("userPassword").clear()          # leave the password empty
    click_id("authSubmitBtn")
    pause()
    msg = by_id("authError").text.strip()
    log(f"Empty password   -> {msg!r}")
    check("enter your password" in msg.lower(), f"Empty-password message was {msg!r}")

    check(not is_shown("mainApp"), "User got into the app with invalid credentials!")


@testcase("TC05", "PG listings display")
def tc05():
    ensure_seed_pg()
    login_as("student")
    wait_student_listings()
    cards = visible_cards("studentGrid")
    log(f"{len(cards)} PG card(s) shown to the student")
    check(
        len(cards) > 0,
        "Student sees NO PG cards. The backend only lists PGs whose status = 'approved'. "
        "Run in MySQL:  UPDATE pgs SET status='approved';   (or set the column default to 'approved')",
    )
    wait_for_card("studentGrid", SEED_PG["name"], timeout=5)
    first = cards[0]
    check(first.find_element(By.TAG_NAME, "h3").text.strip() != "", "A PG card has no name.")
    check("₹" in first.text, "A PG card has no rent.")
    check("View Details" in first.text, "A PG card has no 'View Details' button.")


@testcase("TC06", "Search PG by city")
def tc06():
    ensure_seed_pg()
    login_as("student")
    wait_student_listings()
    reset_filters()

    city = SEED_PG["city"]
    box = wait_shown("searchLocation")
    box.clear()
    box.send_keys(city)
    pause()
    cards = visible_cards("studentGrid")
    log(f"Search '{city}' -> {len(cards)} card(s)")
    check(len(cards) > 0, f"Searching '{city}' returned nothing.")
    for card in cards:
        check(city.lower() in card.text.lower(), f"Card does not match '{city}': {card.text[:60]!r}")
    wait_for_card("studentGrid", SEED_PG["name"], timeout=5)

    box.clear()
    box.send_keys("zzz-no-such-city")
    pause()
    check(len(visible_cards("studentGrid")) == 0, "Nonsense search still shows PG cards.")
    check("No PG accommodations found" in by_id("studentEmptyState").text, "Empty-result message missing.")
    log("Search for a non-existing city correctly shows 'No PG accommodations found'")
    reset_filters()
    check(len(visible_cards("studentGrid")) > 0, "Reset button did not restore the listings.")


@testcase("TC07", "Filter PG by type")
def tc07():
    ensure_seed_pg()
    login_as("student")
    wait_student_listings()
    reset_filters()

    wanted = SEED_PG["type"]                    # Girls
    choose_option("filterType", wanted)
    cards = visible_cards("studentGrid")
    log(f"Filter '{wanted}' -> {len(cards)} card(s)")
    check(len(cards) > 0, f"Filter '{wanted}' returned nothing.")
    for card in cards:
        badge = card.find_element(By.CSS_SELECTOR, ".badge-floating").text
        check(badge.startswith(wanted), f"Card of another type shown under '{wanted}' filter: {badge!r}")
    wait_for_card("studentGrid", SEED_PG["name"], timeout=5)

    other = "Boys"
    choose_option("filterType", other)
    names = [c.find_element(By.TAG_NAME, "h3").text.strip() for c in visible_cards("studentGrid")]
    check(SEED_PG["name"] not in names, f"A '{wanted}' PG is still listed under the '{other}' filter.")
    log(f"Filter '{other}' correctly hides the '{wanted}' PG")
    reset_filters()


@testcase("TC08", "PG details page")
def tc08():
    ensure_seed_pg()
    login_as("student")
    wait_student_listings()
    reset_filters()
    card = wait_for_card("studentGrid", SEED_PG["name"])
    click(card.find_element(By.XPATH, ".//button[contains(., 'View Details')]"))
    wait_shown("detailPage")
    pause()

    page = by_id("detailPageContent").text
    title = driver.find_element(By.CSS_SELECTOR, "#detailPageContent .detail-title").text.strip()
    log(f"Details page opened for: {title}")
    check(title == SEED_PG["name"], f"Wrong PG on details page: {title!r}")
    check("9,500" in page, "Monthly rent (9,500) not shown.")
    check("15,000" in page, "Security deposit (15,000) not shown.")
    check(SEED_PG["phone"] in page, "Owner contact number not shown.")
    check(SEED_PG["address"] in page, "Full address not shown.")
    check(SEED_PG["city"] in page, "City not shown.")
    check("Wi-Fi" in page, "Selected amenity (Wi-Fi) not shown.")
    check(is_shown("studentEnquiryForm"), "Enquiry form not shown to the student.")

    click_id("backToListingsBtn")
    wait_hidden("detailPage")
    check(is_shown("studentSection"), "'Back to Listings' did not return to the listings.")


@testcase("TC09", "Send enquiry")
def tc09():
    ensure_seed_pg()
    login_as("student")
    wait_student_listings()
    reset_filters()
    card = wait_for_card("studentGrid", SEED_PG["name"])
    click(card.find_element(By.XPATH, ".//button[contains(., 'View Details')]"))
    wait_shown("detailPage")
    wait_shown("enquiryMessage")

    type_into("enquiryMessage", ENQUIRY_MESSAGE)
    pause()
    click(driver.find_element(By.CSS_SELECTOR, "#studentEnquiryForm button[type='submit']"))

    WebDriverWait(driver, WAIT).until(
        lambda d: by_id("enquirySuccess").text.strip() != "" or by_id("enquiryError").text.strip() != ""
    )
    error = by_id("enquiryError").text.strip()
    success = by_id("enquirySuccess").text.strip()
    log(f"Result: {success or error!r}")
    check(not error, f"Enquiry was rejected: {error}")
    check("sent successfully" in success.lower(), f"Unexpected success text: {success!r}")
    check(by_id("enquiryMessage").get_attribute("value") == "", "Message box should be cleared after sending.")
    CONTEXT["enquiry_sent"] = True
    click_id("backToListingsBtn")


@testcase("TC10", "Owner login")
def tc10():
    if not is_shown("loginScreen") and not is_shown("mainApp"):
        open_site()
    ensure_owner()
    if is_shown("mainApp"):
        ui_logout()
    elif not is_shown("loginScreen"):
        open_site()
    error = ui_login(OWNER, "owner")
    check(error == "", f"Valid owner login failed: {error}")
    wait_shown("ownerSection")
    label = by_id("loggedUserLabel").text
    log(f"Logged in as: {label}")
    check(OWNER["name"] in label and "Owner" in label, f"Wrong user label: {label!r}")
    check("Owner Dashboard" in by_id("ownerSection").text, "Owner dashboard heading missing.")
    check(is_shown("toggleFormBtn"), "'Add Your PG' button missing.")
    check(not is_shown("studentSection"), "Student dashboard must not be visible to an owner.")


@testcase("TC11", "Owner adds a PG")
def tc11():
    ensure_seed_pg()
    login_as("owner")
    alert_text = add_pg(NEW_PG)
    CONTEXT["new_pg"] = True
    log(f"Alert: {alert_text!r}")
    check("uploaded successfully" in alert_text.lower(), f"Unexpected alert text: {alert_text!r}")
    check(not is_shown("pgFormCard"), "The form should close after publishing.")
    card = wait_for_card("ownerGrid", NEW_PG["name"])
    check(NEW_PG["city"] in card.text, "New PG card does not show the city.")
    check("7,500" in card.text, "New PG card does not show the rent.")
    count = int(by_id("statTotalPgs").text)
    log(f"'Active Properties' counter = {count}")
    check(count >= 2, "Owner stats did not count the new PG (expected at least 2 PGs).")


@testcase("TC12", "Owner views enquiries")
def tc12():
    ensure_enquiry()
    login_as("owner")
    click_id("refreshEnquiriesBtn")
    try:
        WebDriverWait(driver, WAIT).until(lambda d: is_shown("ownerEnquiriesGrid"))
    except TimeoutException:
        raise AssertionError("Owner inbox shows no enquiries - the enquiry sent in TC09 never arrived "
                             "(TC09 must pass first, and the PG must belong to this owner).")
    pause()
    cards = visible_cards("ownerEnquiriesGrid")
    log(f"{len(cards)} enquiry card(s) in the owner's inbox")
    check(len(cards) > 0, "Owner inbox is empty - the enquiry sent in TC09 was not received.")
    mine = [c for c in cards if ENQUIRY_MESSAGE in c.text]
    check(mine, "The enquiry sent by the student in TC09 is not in the owner's inbox.")
    text = mine[0].text
    check(SEED_PG["name"] in text, "Enquiry does not show which PG it is for.")
    check(STUDENT["name"] in text, "Enquiry does not show the student's name.")
    check(STUDENT["email"] in text, "Enquiry does not show the student's e-mail.")
    check(int(by_id("statTotalEnquiries").text) >= 1, "'Student Enquiries' counter is still 0.")


@testcase("TC13", "Owner replies to enquiry")
def tc13():
    ensure_enquiry()
    send_reply()
    WebDriverWait(driver, WAIT, ignored_exceptions=[StaleElementReferenceException]).until(
        lambda d: REPLY_MESSAGE in my_enquiry_card().text
    )


@testcase("TC14", "Student reads the reply")
def tc14():
    ensure_reply()
    login_as("student")
    wait_student_listings()
    WebDriverWait(driver, WAIT).until(lambda d: is_shown("notificationCount"))
    click_id("notificationBell")
    waiter = WebDriverWait(driver, WAIT, ignored_exceptions=[StaleElementReferenceException])
    waiter.until(lambda d: REPLY_MESSAGE in by_id("notificationList").text)
    check("UNREAD" in by_id("notificationList").text, "New reply is not marked UNREAD.")
    click(waiter.until(EC.element_to_be_clickable(
        (By.XPATH, "//div[@id='notificationList']//button[contains(., 'Mark as Read')]"))))
    waiter.until(lambda d: not is_shown("notificationCount"))
    click_id("closeNotificationPanel")


@testcase("TC15", "Sharing and max-rent filters")
def tc15():
    ensure_seed_pg()                      # Girls, Double, rent 9500
    login_as("student")
    wait_student_listings()
    reset_filters()
    choose_option("filterSharing", "Double")
    wait_for_card("studentGrid", SEED_PG["name"], timeout=5)
    choose_option("filterSharing", "Single")
    check(card_with_title("studentGrid", SEED_PG["name"]) is None, "Double PG shown under 'Single'.")
    reset_filters()
    type_into("filterRent", "9000")
    pause()
    check(card_with_title("studentGrid", SEED_PG["name"]) is None, "PG above the max rent is shown.")
    type_into("filterRent", "10000")
    wait_for_card("studentGrid", SEED_PG["name"], timeout=5)
    reset_filters()


@testcase("TC16", "Owner edits a PG")
def tc16():
    ensure_new_pg()
    card = wait_for_card("ownerGrid", NEW_PG["name"])
    click(card.find_element(By.XPATH, ".//button[normalize-space()='Edit']"))
    wait_shown("pgFormCard")
    check(by_id("pgName").get_attribute("value") == NEW_PG["name"], "Edit form is not pre-filled.")
    check("Save Changes" in by_id("pgSubmitBtn").text, "Form is not in edit mode.")
    type_into("monthlyRent", "8200")
    type_into("availableRooms", "3")
    click(by_id("pgSubmitBtn"))
    text = accept_alert(25)
    check("updated successfully" in text.lower(), f"Unexpected alert: {text!r}")
    WebDriverWait(driver, WAIT, ignored_exceptions=[StaleElementReferenceException, AttributeError]).until(
        lambda d: "8,200" in card_with_title("ownerGrid", NEW_PG["name"]).text
    )
    updated = wait_for_card("ownerGrid", NEW_PG["name"])
    check("8,200" in updated.text, "New rent is not shown.")
    check("3 rooms left" in updated.text.lower(), "New room count is not shown.")


@testcase("TC17", "Owner removes a PG")
def tc17():
    ensure_new_pg()
    card = wait_for_card("ownerGrid", NEW_PG["name"])
    click(card.find_element(By.XPATH, ".//button[normalize-space()='Remove']"))
    question = accept_alert()             # confirm box
    check(NEW_PG["name"] in question, f"Unexpected confirmation: {question!r}")
    text = accept_alert()                 # success box
    check("deleted successfully" in text.lower(), f"Unexpected alert: {text!r}")
    check(card_with_title("ownerGrid", NEW_PG["name"]) is None, "Removed PG is still listed.")
    CONTEXT["new_pg"] = False


@testcase("TC18", "Dark mode and session after reload")
def tc18():
    login_as("student")
    theme = lambda: driver.find_element(By.TAG_NAME, "html").get_attribute("data-theme")
    before = theme()
    click_id("themeToggleBtn")
    changed = theme()
    check(changed != before, "Theme did not change.")
    driver.refresh()
    wait_shown("studentSection")
    check(theme() == changed, "Theme was not remembered after reload.")
    check(STUDENT["name"] in logged_in_label(), "Login session was lost after reload.")
    click_id("themeToggleBtn")            # restore


# ---------------------------------------------------------------------------
# 6. RUNNER + REPORT
# ---------------------------------------------------------------------------
def backend_is_up():
    try:
        with urllib.request.urlopen(BACKEND_URL + "/", timeout=5) as resp:
            return resp.status == 200
    except Exception:
        return False


def write_html_report(results, started, finished):
    passed = sum(1 for r in results if r["status"] == "PASS")
    rows = "".join(
        f"<tr class='{r['status'].lower()}'><td>{r['id']}</td><td>{escape(r['title'])}</td>"
        f"<td>{r['status']}</td><td>{r['seconds']:.1f}s</td><td>{escape(r['detail'])}</td></tr>"
        for r in results
    )
    html = f"""<!doctype html><html><head><meta charset="utf-8"><title>PG Selenium report</title>
<style>body{{font-family:Segoe UI,Arial,sans-serif;margin:32px;color:#1f2937}}
table{{border-collapse:collapse;width:100%}}th,td{{border:1px solid #d1d5db;padding:8px 10px;text-align:left}}
th{{background:#f3f4f6}}tr.pass td:nth-child(3){{color:#047857;font-weight:700}}
tr.fail td:nth-child(3){{color:#b91c1c;font-weight:700}}</style></head><body>
<h1>StayMate / PGConnect - Selenium report</h1>
<p>Started {started:%Y-%m-%d %H:%M:%S} &middot; finished {finished:%H:%M:%S} &middot;
<b>{passed}/{len(results)} passed</b><br>Site: {escape(FRONTEND_URL)}</p>
<table><tr><th>ID</th><th>Test case</th><th>Result</th><th>Time</th><th>Details</th></tr>{rows}</table>
</body></html>"""
    path = REPORT_DIR / "selenium_report.html"
    path.write_text(html, encoding="utf-8")
    return path


def main():
    global driver, wait
    REPORT_DIR.mkdir(exist_ok=True)

    print("=" * 72)
    print(" StayMate / PGConnect - Selenium test run", RUN_ID)
    print("=" * 72)
    print(f" Frontend : {FRONTEND_URL}")
    print(f" Backend  : {BACKEND_URL}")
    print(f" Browser  : {BROWSER}")
    if not backend_is_up():
        print("\n ERROR: the backend is not reachable. Start MySQL, then in the backend folder run:")
        print("        npm start        (it must print 'Server running on http://localhost:3000')")
        sys.exit(1)

    wanted = [a.upper() for a in sys.argv[1:]]
    selected = [t for t in TESTS if not wanted or t[0] in wanted]
    if not selected:
        print(f" No test matches {wanted}. Use TC01 ... TC18.")
        sys.exit(1)

    started = datetime.now()
    results = []
    driver = make_driver()
    wait = WebDriverWait(driver, WAIT)
    driver.implicitly_wait(0)

    try:
        open_site()
        for tc_id, title, fn in selected:
            print(f"\n[{tc_id}] {title}", flush=True)
            t0 = time.time()
            try:
                fn()
                status, detail = "PASS", ""
                print(f"  -> PASS", flush=True)
            except Exception as exc:                      # AssertionError, TimeoutException, ...
                status = "FAIL"
                detail = (
                    "Timed out waiting for an element on the page "
                    f"({(getattr(exc, 'msg', '') or '').strip() or 'no details'})"
                    if isinstance(exc, TimeoutException)
                    else str(exc)
                )
                shot = REPORT_DIR / f"{tc_id}_FAIL.png"
                try:
                    if not isinstance(exc, AssertionError):
                        traceback.print_exc()
                    try:
                        driver.switch_to.alert.dismiss()
                    except Exception:
                        pass
                    driver.save_screenshot(str(shot))
                except Exception:
                    pass
                print(f"  -> FAIL: {detail}\n     screenshot: {shot}", flush=True)
            results.append(
                {"id": tc_id, "title": title, "status": status, "detail": detail, "seconds": time.time() - t0}
            )
        if not HEADLESS:
            time.sleep(3)
    finally:
        driver.quit()

    finished = datetime.now()
    print("\n" + "=" * 72)
    print(f" {'ID':<6}{'TEST CASE':<34}{'RESULT':<8}")
    print("-" * 72)
    for r in results:
        print(f" {r['id']:<6}{r['title']:<34}{r['status']:<8}")
    passed = sum(1 for r in results if r["status"] == "PASS")
    print("-" * 72)
    print(f" {passed}/{len(results)} test cases passed")
    print(f" HTML report: {write_html_report(results, started, finished)}")
    print("=" * 72)
    sys.exit(0 if passed == len(results) else 1)


if __name__ == "__main__":
    main()