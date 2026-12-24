// Live Server or a double-clicked file talks to localhost; otherwise use the same site
const isSeparateFrontend = location.protocol === 'file:' || location.port === '5500';
const BACKEND_URL = isSeparateFrontend ? 'http://localhost:3000' : '';
const API_BASE_URL = `${BACKEND_URL}/api`;
const IMAGE_BASE_URL = BACKEND_URL;

const state = {
  user: null,
  token: null,
  isRegister: false,
  listings: [],
  stagedPhotos: [],
  stagedPhotoFiles: [],
  enquiries: [],
  notifications: [],
  editingId: null // pg_id being edited; null means "add new PG"
};


// Auth Elements
const loginScreen = document.getElementById('loginScreen');
const mainApp = document.getElementById('mainApp');
const loginTab = document.getElementById('loginTab');
const registerTab = document.getElementById('registerTab');
const nameGroup = document.getElementById('nameGroup');
const authForm = document.getElementById('authForm');
const authError = document.getElementById('authError');
const authSubmitBtn = document.getElementById('authSubmitBtn');
const authHeadingTitle = document.getElementById('authHeadingTitle');
const authHeadingSub = document.getElementById('authHeadingSub');

// Topbar & Role Sections
const loggedUserLabel = document.getElementById('loggedUserLabel');
const logoutBtn = document.getElementById('logoutBtn');
const themeToggleBtn = document.getElementById('themeToggleBtn');
const studentSection = document.getElementById('studentSection');
const ownerSection = document.getElementById('ownerSection');

// Student Filters
const searchLocation = document.getElementById('searchLocation');
const filterType = document.getElementById('filterType');
const filterSharing = document.getElementById('filterSharing');
const filterRent = document.getElementById('filterRent');
const clearFiltersBtn = document.getElementById('clearFiltersBtn');
const studentEmptyState = document.getElementById('studentEmptyState');
const studentGrid = document.getElementById('studentGrid');

// Owner Form & Stats
const toggleFormBtn = document.getElementById('toggleFormBtn');
const cancelFormBtn = document.getElementById('cancelFormBtn');
const pgFormCard = document.getElementById('pgFormCard');
const pgForm = document.getElementById('pgForm');
const pgPhotos = document.getElementById('pgPhotos');
const photoPreviewRow = document.getElementById('photoPreviewRow');
const pgFormError = document.getElementById('pgFormError');
const pgFormEyebrow = document.getElementById('pgFormEyebrow');
const pgFormTitle = document.getElementById('pgFormTitle');
const pgSubmitBtn = document.getElementById('pgSubmitBtn');
const photoSectionTitle = document.getElementById('photoSectionTitle');
const currentPhotosBox = document.getElementById('currentPhotosBox');
const currentPhotosRow = document.getElementById('currentPhotosRow');
const ownerEmptyState = document.getElementById('ownerEmptyState');
const ownerGrid = document.getElementById('ownerGrid');
const statTotalPgs = document.getElementById('statTotalPgs');
const statTotalRooms = document.getElementById('statTotalRooms');
const statTotalEnquiries = document.getElementById('statTotalEnquiries');

// Owner Enquiries
const refreshEnquiriesBtn = document.getElementById('refreshEnquiriesBtn');
const enquiryEmptyState = document.getElementById('enquiryEmptyState');
const ownerEnquiriesGrid = document.getElementById('ownerEnquiriesGrid');

// Full Page PG Details
const detailPage = document.getElementById('detailPage');
const detailPageContent = document.getElementById('detailPageContent');
const backToListingsBtn = document.getElementById('backToListingsBtn');


/* =========================================================
   THEME TOGGLE
========================================================= */

function applyTheme(theme) {
  const selectedTheme = theme === 'dark' ? 'dark' : 'light';

  document.documentElement.setAttribute('data-theme', selectedTheme);

  localStorage.setItem('staymate_theme', selectedTheme);

  if (themeToggleBtn) {
    themeToggleBtn.textContent =
      selectedTheme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
  }
}

const savedTheme = localStorage.getItem('staymate_theme') || 'light';
applyTheme(savedTheme);

if (themeToggleBtn) {
  themeToggleBtn.addEventListener('click', () => {
    const currentTheme =
      document.documentElement.getAttribute('data-theme');

    applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
  });
}


/* =========================================================
   HELPER: ESCAPE HTML
========================================================= */

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[char]);
}


/* =========================================================
   HELPER: UPDATE OWNER STATS
========================================================= */

function updateOwnerStats() {
  if (statTotalPgs) {
    statTotalPgs.textContent = state.listings.length;
  }
  if (statTotalRooms) {
    const totalRooms = state.listings.reduce(
      (sum, pg) => sum + (Number(pg.availableRooms) || 0),
      0
    );
    statTotalRooms.textContent = totalRooms;
  }
  if (statTotalEnquiries) {
    statTotalEnquiries.textContent = state.enquiries.length;
  }
}


/* =========================================================
1. LOGIN / REGISTER FLOW
========================================================= */

loginTab.addEventListener('click', () => {
  state.isRegister = false;

  loginTab.classList.add('active');
  registerTab.classList.remove('active');
  nameGroup.classList.add('hidden');

  if (authHeadingTitle) authHeadingTitle.textContent = 'Welcome back';
  if (authHeadingSub) authHeadingSub.textContent = 'Sign in to access your accommodation dashboard.';

  authSubmitBtn.textContent = 'Login to StayMate';
  authError.textContent = '';
});


registerTab.addEventListener('click', () => {
  state.isRegister = true;

  registerTab.classList.add('active');
  loginTab.classList.remove('active');
  nameGroup.classList.remove('hidden');

  if (authHeadingTitle) authHeadingTitle.textContent = 'Create an account';
  if (authHeadingSub) authHeadingSub.textContent = 'Join StayMate as a student or PG owner.';

  authSubmitBtn.textContent = 'Register & Continue';
  authError.textContent = '';
});


authForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  authError.textContent = '';

  const name = document.getElementById('userName').value.trim();
  const email = document.getElementById('userEmail').value.trim();
  const password = document.getElementById('userPassword').value;

  const selectedRole = authForm.querySelector(
    'input[name="role"]:checked'
  );

  if (!selectedRole) {
    authError.textContent = 'Please select Student or Owner.';
    return;
  }

  const role = selectedRole.value;

  if (state.isRegister && name.length < 2) {
    authError.textContent = 'Please enter your full name.';
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    authError.textContent = 'Please enter a valid email address.';
    return;
  }

  if (state.isRegister && password.length < 8) {
    authError.textContent = 'Password must contain at least 8 characters.';
    return;
  }

  if (!password) {
    authError.textContent = 'Please enter your password.';
    return;
  }

  authSubmitBtn.disabled = true;
  authSubmitBtn.textContent = 'Please wait...';

  try {
    if (state.isRegister) {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ name, email, password, role })
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Registration failed.');
      }

      alert('Account created successfully! Please login.');

      state.isRegister = false;

      loginTab.classList.add('active');
      registerTab.classList.remove('active');
      nameGroup.classList.add('hidden');

      if (authHeadingTitle) authHeadingTitle.textContent = 'Welcome back';
      if (authHeadingSub) authHeadingSub.textContent = 'Sign in to access your accommodation dashboard.';

      authSubmitBtn.textContent = 'Login to StayMate';
      document.getElementById('userPassword').value = '';

      authError.textContent = 'Registration successful! Please login.';
      return;
    }

    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Login failed.');
    }

    state.token = result.token;
    state.user = result.user;

    sessionStorage.setItem('pgconnect_token', result.token);
    sessionStorage.setItem('pgconnect_user', JSON.stringify(result.user));

    authError.textContent = '';

    loginScreen.classList.add('hidden');
    mainApp.classList.remove('hidden');

    loggedUserLabel.textContent =
      `${state.user.name} (${state.user.role === 'owner' ? 'Owner' : 'Student'})`;

    await loadRoleInterface(state.user.role);

  } catch (error) {
    console.error('Authentication Error:', error);
    authError.textContent = error.message;

  } finally {
    authSubmitBtn.disabled = false;

    authSubmitBtn.textContent = state.isRegister
      ? 'Register & Continue'
      : 'Login to StayMate';
  }
});


/* =========================================================
2. PHOTO CLEANUP
========================================================= */

function clearStagedPhotos() {
  state.stagedPhotos.forEach((src) => URL.revokeObjectURL(src));

  state.stagedPhotos = [];
  state.stagedPhotoFiles = [];

  if (pgPhotos) {
    pgPhotos.value = '';
  }

  renderPhotoPreviews();
}


/* =========================================================
3. LOGOUT
========================================================= */

logoutBtn.addEventListener('click', () => {
  state.user = null;
  state.token = null;
  state.listings = [];
  state.enquiries = [];
  state.notifications = [];

  resetPgForm();

  sessionStorage.removeItem('pgconnect_token');
  sessionStorage.removeItem('pgconnect_user');

  authForm.reset();

  pgFormCard.classList.add('hidden');

  studentSection.classList.add('hidden');
  ownerSection.classList.add('hidden');
  detailPage.classList.add('hidden');

  mainApp.classList.add('hidden');
  loginScreen.classList.remove('hidden');

  const notificationPanel = document.getElementById('notificationPanel');

  if (notificationPanel) {
    notificationPanel.classList.add('hidden');
  }

  state.isRegister = false;

  loginTab.classList.add('active');
  registerTab.classList.remove('active');
  nameGroup.classList.add('hidden');

  if (authHeadingTitle) authHeadingTitle.textContent = 'Welcome back';
  if (authHeadingSub) authHeadingSub.textContent = 'Sign in to access your accommodation dashboard.';

  authSubmitBtn.textContent = 'Login to StayMate';
  authError.textContent = '';
});


/* =========================================================
4. ROLE-LOCKED INTERFACE LOADER
========================================================= */

async function loadRoleInterface(role) {
  if (role === 'student') {
    studentSection.classList.remove('hidden');
    ownerSection.classList.add('hidden');

    createNotificationInterface();

    await loadStudentListings();
    await loadStudentNotifications();

  } else if (role === 'owner') {
    ownerSection.classList.remove('hidden');
    studentSection.classList.add('hidden');

    await loadOwnerListings();
    await loadOwnerEnquiries();
  }
}


/* =========================================================
5. CONVERT DATABASE PG DATA INTO FRONTEND FORMAT
========================================================= */

function mapBackendPg(pg) {
  let amenities = [];

  if (Array.isArray(pg.amenities)) {
    amenities = pg.amenities;

  } else if (typeof pg.amenities === 'string' && pg.amenities.trim()) {
    try {
      const parsed = JSON.parse(pg.amenities);

      if (Array.isArray(parsed)) {
        amenities = parsed;
      }
    } catch (error) {
      console.error('Invalid amenities data:', error);
    }
  }

  return {
    id: pg.pg_id,
    pgName: pg.pg_name || '',

    pgType: {
      boys: 'Boys',
      girls: 'Girls'
    }[pg.pg_type] || 'Not set',

    contactNumber: pg.contact_phone || '',
    pgDescription: pg.description || '',

    state: pg.state || '',
    city: pg.city || '',
    area: pg.locality || '',
    address: pg.address || '',
    pinCode: pg.pincode || '',

    monthlyRent: Number(pg.monthly_rent),
    securityDeposit: Number(pg.security_deposit),

    sharingType: {
      single: 'Single',
      double: 'Double',
      triple: 'Triple',
      four_plus: 'Four or more'
    }[pg.sharing_type] || pg.sharing_type,

    availableRooms: pg.available_rooms,

    foodAvailability: pg.food_available
      ? 'Available'
      : 'Not available',

    amenities,

    photos: (pg.photos || []).map((photo) => {
      if (photo.startsWith('http')) {
        return photo;
      }

      return `${IMAGE_BASE_URL}${photo}`;
    }),

    status: pg.status || ''
  };
}


/* =========================================================
6. LOAD APPROVED PG LISTINGS (STUDENTS)
========================================================= */

async function loadStudentListings() {
  studentEmptyState.classList.remove('hidden');
  studentGrid.classList.add('hidden');
  studentEmptyState.innerHTML = `
    <div class="empty-icon">⏳</div>
    <h3>Loading PG accommodations...</h3>
    <p>Fetching verified properties near you.</p>
  `;

  try {
    const response = await fetch(`${API_BASE_URL}/pgs`);

    if (!response.ok) {
      throw new Error('Unable to fetch PG listings.');
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error(result.message || 'Failed to load PG listings.');
    }

    state.listings = result.data.map(mapBackendPg);

    renderStudentListings();

  } catch (error) {
    console.error('Load PG Error:', error);

    studentEmptyState.classList.remove('hidden');
    studentGrid.classList.add('hidden');

    studentEmptyState.innerHTML = `
      <div class="empty-icon">⚠️</div>
      <h3>Unable to load PG listings</h3>
      <p>Please check whether the backend server is running.</p>
    `;
  }
}


/* =========================================================
7. LOAD OWNER'S OWN PG LISTINGS
========================================================= */

async function loadOwnerListings() {
  ownerEmptyState.classList.remove('hidden');
  ownerGrid.classList.add('hidden');
  ownerEmptyState.innerHTML = `
    <div class="empty-icon">⏳</div>
    <h3>Loading your PG listings...</h3>
    <p>Retrieving your published properties.</p>
  `;

  try {
    const response = await fetch(`${API_BASE_URL}/pgs/my`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${state.token}`
      }
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Unable to load your PG listings.');
    }

    state.listings = result.data.map(mapBackendPg);

    updateOwnerStats();
    renderOwnerListings();

  } catch (error) {
    console.error('Load Owner PG Error:', error);

    ownerEmptyState.classList.remove('hidden');
    ownerGrid.classList.add('hidden');

    ownerEmptyState.innerHTML = `
      <div class="empty-icon">⚠️</div>
      <h3>Unable to load your PG listings</h3>
      <p>${escapeHTML(error.message || 'Please try refreshing the page.')}</p>
    `;
  }
}


/* =========================================================
8. OWNER ENQUIRIES AND REPLIES
========================================================= */

async function loadOwnerEnquiries() {
  enquiryEmptyState.classList.remove('hidden');
  ownerEnquiriesGrid.classList.add('hidden');
  enquiryEmptyState.innerHTML = `
    <div class="empty-icon">⏳</div>
    <h3>Loading student enquiries...</h3>
    <p>Checking for new messages from students.</p>
  `;

  try {
    const response = await fetch(`${API_BASE_URL}/enquiries/my`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${state.token}`
      }
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Unable to load enquiries.');
    }

    state.enquiries = result.enquiries || [];

    updateOwnerStats();
    renderOwnerEnquiries();

  } catch (error) {
    console.error('Load Enquiries Error:', error);

    enquiryEmptyState.classList.remove('hidden');
    ownerEnquiriesGrid.classList.add('hidden');

    enquiryEmptyState.innerHTML = `
      <div class="empty-icon">⚠️</div>
      <h3>Unable to load student enquiries</h3>
      <p>${escapeHTML(error.message || 'Please try again shortly.')}</p>
    `;
  }
}


function renderOwnerEnquiries() {
  if (state.enquiries.length === 0) {
    enquiryEmptyState.classList.remove('hidden');
    ownerEnquiriesGrid.classList.add('hidden');

    enquiryEmptyState.innerHTML = `
      <div class="empty-icon">✉</div>
      <h3>No enquiries received yet</h3>
      <p>Student enquiries will appear here.</p>
    `;

    return;
  }

  enquiryEmptyState.classList.add('hidden');
  ownerEnquiriesGrid.classList.remove('hidden');

  ownerEnquiriesGrid.innerHTML = state.enquiries.map((enquiry) => {
    const date = enquiry.created_at
      ? new Date(enquiry.created_at).toLocaleString()
      : 'Date unavailable';

    const replyDate = enquiry.replied_at
      ? new Date(enquiry.replied_at).toLocaleString()
      : '';

    const existingReply = enquiry.owner_reply
      ? `
        <div class="owner-reply-display">
          <h4>Your previous reply</h4>
          <p>${escapeHTML(enquiry.owner_reply)}</p>
          <small>${escapeHTML(replyDate)}</small>
        </div>
      `
      : '';

    return `
      <div class="pg-card enquiry-card">
        <div class="pg-card-body">

          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <span class="badge">
              ${escapeHTML(enquiry.status || 'new')}
            </span>
            <span class="enquiry-date" style="margin:0;">${escapeHTML(date)}</span>
          </div>

          <h3>${escapeHTML(enquiry.pg_name)}</h3>

          <div class="detail-section" style="padding:14px 0; margin-top:4px;">
            <h4 style="font-size:13.5px; margin-bottom:8px;">Student Information</h4>
            <p style="font-size:13.5px; margin-bottom:4px;"><strong>Name:</strong> ${escapeHTML(enquiry.student_name)}</p>
            <p style="font-size:13.5px; margin-bottom:4px;"><strong>Email:</strong> ${escapeHTML(enquiry.student_email)}</p>
            <p style="font-size:13.5px; margin-bottom:0;"><strong>Phone:</strong> ${escapeHTML(enquiry.student_phone || 'Not provided')}</p>
          </div>

          <div class="detail-section" style="padding:14px 0;">
            <h4 style="font-size:13.5px; margin-bottom:6px;">Student's Enquiry</h4>
            <p style="font-size:14px;">${escapeHTML(enquiry.message)}</p>
          </div>

          ${existingReply}

          <div class="detail-section owner-reply-form">
            <h4 style="font-size:13.5px; margin-bottom:8px;">Reply to Student</h4>

            <textarea
              id="ownerReply-${Number(enquiry.enquiry_id)}"
              rows="3"
              maxlength="1000"
              placeholder="Write your reply here..."
            ></textarea>

            <p
              id="ownerReplyError-${Number(enquiry.enquiry_id)}"
              class="error-msg"
            ></p>

            <button
              type="button"
              class="btn btn-primary btn-sm"
              onclick="sendOwnerReply(${Number(enquiry.enquiry_id)})"
            >
              ${enquiry.owner_reply ? 'Update Reply' : 'Send Reply'}
            </button>
          </div>

        </div>
      </div>
    `;
  }).join('');
}


// Owner sends a reply to a particular enquiry
window.sendOwnerReply = async function (enquiryId) {
  const textarea = document.getElementById(`ownerReply-${enquiryId}`);
  const errorElement = document.getElementById(`ownerReplyError-${enquiryId}`);

  const message = textarea.value.trim();

  errorElement.textContent = '';

  if (!message) {
    errorElement.textContent = 'Please enter a reply.';
    return;
  }

  if (!state.token) {
    errorElement.textContent = 'Please login again.';
    return;
  }

  const button = textarea.parentElement.querySelector('button');
  button.disabled = true;
  button.textContent = 'Sending...';

  try {
    const response = await fetch(
      `${API_BASE_URL}/enquiries/${enquiryId}/reply`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${state.token}`
        },
        body: JSON.stringify({ reply: message })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Unable to send reply.');
    }

    alert('Reply sent successfully!');

    await loadOwnerEnquiries();

  } catch (error) {
    console.error('Owner Reply Error:', error);
    errorElement.textContent = error.message || 'Unable to send reply.';

    button.disabled = false;
    button.textContent = 'Send Reply';
  }
};


if (refreshEnquiriesBtn) {
  refreshEnquiriesBtn.addEventListener('click', async () => {
    refreshEnquiriesBtn.disabled = true;
    refreshEnquiriesBtn.textContent = 'Refreshing...';

    await loadOwnerEnquiries();

    refreshEnquiriesBtn.disabled = false;
    refreshEnquiriesBtn.textContent = '↻ Refresh';
  });
}


/* =========================================================
9. STUDENT NOTIFICATION INTERFACE
========================================================= */

function createNotificationInterface() {
  if (document.getElementById('notificationBell')) {
    return;
  }

  const notificationContainer = document.createElement('div');

  notificationContainer.id = 'notificationContainer';

  notificationContainer.style.cssText = `
    position:relative;
    display:flex;
    justify-content:flex-end;
    align-items:center;
    z-index:30;
  `;

  notificationContainer.innerHTML = `
    <button
      type="button"
      id="notificationBell"
      class="btn btn-outline"
      style="position:relative;"
    >
      🔔 Owner Replies
      <span
        id="notificationCount"
        style="
          display:none;
          background:var(--primary);
          color:white;
          border-radius:999px;
          padding:2px 8px;
          font-size:11.5px;
          font-weight:700;
          margin-left:4px;
        "
      >0</span>
    </button>

    <div
      id="notificationPanel"
      class="hidden"
      style="
        position:absolute;
        top:48px;
        right:0;
        width:min(380px, 92vw);
        max-height:440px;
        overflow-y:auto;
        background:var(--surface);
        color:var(--text);
        border:1px solid var(--border);
        border-radius:14px;
        box-shadow:var(--shadow-hover);
        padding:18px;
      "
    >
      <div style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        gap:10px;
        padding-bottom:12px;
        border-bottom:1px solid var(--border);
      ">
        <h3 style="margin:0; font-size:16px;">Notifications</h3>

        <button
          type="button"
          id="closeNotificationPanel"
          aria-label="Close notifications"
          style="
            border:0;
            background:transparent;
            color:var(--muted);
            cursor:pointer;
            font-size:18px;
            line-height:1;
          "
        >✕</button>
      </div>

      <div id="notificationList" style="margin-top:12px;">
        <p>Loading notifications...</p>
      </div>
    </div>
  `;

  const studentHeroHeader = studentSection.querySelector('.student-hero-header');
  if (studentHeroHeader) {
    studentHeroHeader.appendChild(notificationContainer);
  } else {
    studentSection.prepend(notificationContainer);
  }

  document.getElementById('notificationBell')
    .addEventListener('click', async () => {
      const panel = document.getElementById('notificationPanel');

      panel.classList.toggle('hidden');

      if (!panel.classList.contains('hidden')) {
        await loadStudentNotifications();
      }
    });

  document.getElementById('closeNotificationPanel')
    .addEventListener('click', () => {
      document.getElementById('notificationPanel')
        .classList.add('hidden');
    });
}


async function loadStudentNotifications() {
  const notificationList = document.getElementById('notificationList');

  if (!notificationList || !state.token) {
    return;
  }

  notificationList.innerHTML = '<p style="font-size:13.5px; color:var(--muted);">Loading notifications...</p>';

  try {
    const response = await fetch(
      `${API_BASE_URL}/enquiries/notifications`,
      {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${state.token}`
        }
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Unable to load notifications.');
    }

    state.notifications = result.notifications || [];

    renderStudentNotifications(result.unread_count || 0);

  } catch (error) {
    console.error('Load Notifications Error:', error);

    notificationList.innerHTML = `
      <p class="error-msg">
        ${escapeHTML(error.message || 'Unable to load notifications.')}
      </p>
    `;
  }
}


function renderStudentNotifications(unreadCount) {
  const notificationList = document.getElementById('notificationList');
  const notificationCount = document.getElementById('notificationCount');

  if (!notificationList || !notificationCount) {
    return;
  }

  notificationCount.textContent = unreadCount;

  notificationCount.style.display =
    unreadCount > 0 ? 'inline-block' : 'none';

  if (state.notifications.length === 0) {
    notificationList.innerHTML = `
      <div style="text-align:center; padding:24px 8px;">
        <p style="font-size:24px; margin-bottom:6px;">🔕</p>
        <p style="font-weight:600; font-size:14px;">No replies yet</p>
        <small style="color:var(--muted);">Owner replies to your enquiries will appear here.</small>
      </div>
    `;

    return;
  }

  notificationList.innerHTML = state.notifications.map((notification) => {
    const isUnread = !notification.student_read_at;

    const date = notification.replied_at
      ? new Date(notification.replied_at).toLocaleString()
      : 'Date unavailable';

    return `
      <div
        style="
          padding:13px;
          margin-bottom:10px;
          border-radius:10px;
          border:1px solid var(--border);
          background:${isUnread ? 'var(--primary-soft)' : 'var(--surface-2)'};
        "
      >
        <div style="
          display:flex;
          justify-content:space-between;
          gap:8px;
          align-items:center;
        ">
          <strong style="font-size:14px;">${escapeHTML(notification.pg_name)}</strong>

          <span style="
            font-size:10.5px;
            font-weight:700;
            letter-spacing:0.05em;
            color:var(--primary);
          ">
            ${isUnread ? 'UNREAD' : 'READ'}
          </span>
        </div>

        <p style="margin:8px 0 4px; font-size:13px;">
          <strong>Your enquiry:</strong>
          ${escapeHTML(notification.student_message)}
        </p>

        <p style="margin:4px 0 8px; font-size:13px;">
          <strong>Owner's reply:</strong>
          ${escapeHTML(notification.owner_reply)}
        </p>

        <small style="color:var(--muted); font-size:11.5px;">
          ${escapeHTML(date)}
        </small>

        ${
          isUnread
            ? `
              <div style="margin-top:10px;">
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  onclick="markNotificationRead(${Number(notification.enquiry_id)})"
                >
                  Mark as Read
                </button>
              </div>
            `
            : ''
        }
      </div>
    `;
  }).join('');
}


window.markNotificationRead = async function (enquiryId) {
  try {
    const response = await fetch(
      `${API_BASE_URL}/enquiries/${enquiryId}/read`,
      {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${state.token}`
        }
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Unable to mark notification as read.');
    }

    await loadStudentNotifications();

  } catch (error) {
    console.error('Mark Notification Read Error:', error);
    alert(error.message || 'Unable to update notification.');
  }
};


/* =========================================================
10. OWNER FORM & PHOTO PREVIEWS
========================================================= */

// Switch the shared form between "Add" and "Edit" appearance
function setFormMode(pg) {
  const isEdit = Boolean(pg);

  state.editingId = isEdit ? pg.id : null;

  pgFormEyebrow.textContent = isEdit ? 'UPDATE PROPERTY LISTING' : 'NEW PROPERTY LISTING';
  pgFormTitle.textContent = isEdit ? `Edit: ${pg.pgName}` : 'Add New PG Listing';
  pgSubmitBtn.textContent = isEdit ? 'Save Changes' : 'Publish PG Listing';
  photoSectionTitle.textContent = isEdit
    ? '5. Property Photographs (optional)'
    : '5. Property Photographs *';

  // A full PG can have 0 rooms when editing; a new listing needs at least 1
  document.getElementById('availableRooms').min = isEdit ? '0' : '1';

  currentPhotosBox.classList.toggle('hidden', !isEdit || pg.photos.length === 0);
  currentPhotosRow.innerHTML = isEdit
    ? pg.photos.map((src, index) => `
        <div class="preview-item">
          <img src="${src}" alt="Current photo ${index + 1}" />
        </div>
      `).join('')
    : '';
}


// Empty the form and return it to "Add" mode
function resetPgForm() {
  pgForm.reset();
  clearStagedPhotos();
  pgFormError.textContent = '';
  setFormMode(null);
}


function showPgForm() {
  pgFormCard.classList.remove('hidden');
  pgFormCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
}


// Owner clicks "Edit" on one of their PG cards
window.editPg = function (id) {
  const pg = state.listings.find((item) => item.id === id);

  if (!pg) {
    alert('PG listing not found.');
    return;
  }

  resetPgForm();
  setFormMode(pg);

  const values = {
    pgName: pg.pgName,
    pgType: pg.pgType,
    contactNumber: pg.contactNumber,
    pgDescription: pg.pgDescription,
    pgState: pg.state,
    pgCity: pg.city,
    pgArea: pg.area,
    pgAddress: pg.address,
    pgPin: pg.pinCode,
    monthlyRent: pg.monthlyRent,
    securityDeposit: pg.securityDeposit,
    sharingType: pg.sharingType,
    availableRooms: pg.availableRooms,
    // The database stores food only as yes / no
    foodAvailability: pg.foodAvailability === 'Available' ? 'Available' : 'Not Available'
  };

  Object.entries(values).forEach(([fieldId, value]) => {
    document.getElementById(fieldId).value = value;
  });

  // Tick the standard amenities; put the rest in "Other Facilities"
  const checkboxes = Array.from(pgForm.querySelectorAll('input[name="amenity"]'));
  const standard = checkboxes.map((cb) => cb.value);

  checkboxes.forEach((cb) => {
    cb.checked = pg.amenities.includes(cb.value);
  });

  document.getElementById('otherFacilities').value = pg.amenities
    .filter((item) => !standard.includes(item))
    .join(', ');

  showPgForm();
};


toggleFormBtn.addEventListener('click', () => {
  // Coming from edit mode: start with a blank form
  if (state.editingId !== null) {
    resetPgForm();
  }

  showPgForm();
});

cancelFormBtn.addEventListener('click', () => {
  if (state.editingId !== null) {
    resetPgForm();
  }

  pgFormCard.classList.add('hidden');
  pgFormError.textContent = '';
});


pgPhotos.addEventListener('change', (e) => {
  const files = Array.from(e.target.files);

  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp'
  ];

  files.forEach((file) => {
    if (state.stagedPhotoFiles.length >= 5) {
      pgFormError.textContent =
        'You can upload a maximum of 5 photographs.';
      return;
    }

    if (!allowedTypes.includes(file.type)) {
      pgFormError.textContent =
        'Only JPG, PNG and WEBP images are allowed.';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      pgFormError.textContent =
        'Each photograph must be smaller than 5 MB.';
      return;
    }

    state.stagedPhotoFiles.push(file);

    const previewURL = URL.createObjectURL(file);
    state.stagedPhotos.push(previewURL);
  });

  pgPhotos.value = '';

  renderPhotoPreviews();
});


function renderPhotoPreviews() {
  photoPreviewRow.innerHTML = state.stagedPhotos
    .map((src, index) => `
      <div class="preview-item">
        <img src="${src}" alt="Preview ${index + 1}" />

        <button
          type="button"
          onclick="removePhoto(${index})"
          aria-label="Remove photo"
        >✕</button>
      </div>
    `)
    .join('');
}


window.removePhoto = function (index) {
  const previewURL = state.stagedPhotos[index];

  if (previewURL) {
    URL.revokeObjectURL(previewURL);
  }

  state.stagedPhotos.splice(index, 1);
  state.stagedPhotoFiles.splice(index, 1);

  renderPhotoPreviews();
};


/* =========================================================
   11. HELPER CONVERTERS
========================================================= */

function convertPgType(value) {
  const types = {
    'Boys': 'boys',
    'Girls': 'girls'
  };

  return types[value] || value;
}


function convertSharingType(value) {
  const sharingTypes = {
    'Single': 'single',
    'Double': 'double',
    'Triple': 'triple',
    'Four or more': 'four_plus'
  };

  return sharingTypes[value] || value;
}


function convertFoodAvailability(value) {
  const normalized = String(value).trim().toLowerCase();

  return ![
    'not available',
    'no',
    'false',
    '0'
  ].includes(normalized);
}


/* =========================================================
   12. SUBMIT OWNER PG FORM (ADD OR UPDATE)
========================================================= */

pgForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  pgFormError.textContent = '';

  // Remember the mode now, so it cannot change while the request is running
  const editingId = state.editingId;
  const isEdit = editingId !== null;

  const pgName = document.getElementById('pgName').value.trim();
  const pgType = document.getElementById('pgType').value;
  const contactNumber = document.getElementById('contactNumber').value.trim();
  const pgDescription = document.getElementById('pgDescription').value.trim();
  const pgState = document.getElementById('pgState').value.trim();
  const pgCity = document.getElementById('pgCity').value.trim();
  const pgArea = document.getElementById('pgArea').value.trim();
  const pgAddress = document.getElementById('pgAddress').value.trim();
  const pgPin = document.getElementById('pgPin').value.trim();

  const monthlyRent = Number(
    document.getElementById('monthlyRent').value
  );

  const securityDeposit = Number(
    document.getElementById('securityDeposit').value
  );

  const sharingType = document.getElementById('sharingType').value.trim();

  const availableRooms = Number(
    document.getElementById('availableRooms').value
  );

  const foodAvailability =
    document.getElementById('foodAvailability').value;

  if (
    !pgName ||
    !pgType ||
    !contactNumber ||
    !pgDescription ||
    !pgState ||
    !pgCity ||
    !pgArea ||
    !pgAddress ||
    !/^\d{6}$/.test(pgPin) ||
    !Number.isFinite(monthlyRent) ||
    monthlyRent <= 0 ||
    !Number.isFinite(securityDeposit) ||
    securityDeposit < 0 ||
    !sharingType ||
    !Number.isInteger(availableRooms) ||
    availableRooms < (isEdit ? 0 : 1) ||
    !foodAvailability
  ) {
    pgFormError.textContent =
      'Please fill all required fields with valid values (6-digit PIN).';
    return;
  }

  // New photos are required only for a new listing
  if (!isEdit && state.stagedPhotoFiles.length === 0) {
    pgFormError.textContent =
      'Please upload at least one PG photograph.';
    return;
  }

  if (!state.token) {
    pgFormError.textContent =
      'Your login session has expired. Please login again.';
    return;
  }

  const amenities = Array.from(
    pgForm.querySelectorAll('input[name="amenity"]:checked')
  ).map((cb) => cb.value);

  const other = document.getElementById('otherFacilities').value.trim();

  // Each comma-separated facility is saved as its own amenity
  other.split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .forEach((item) => {
      if (!amenities.includes(item)) {
        amenities.push(item);
      }
    });

  const pgData = {
    pg_name: pgName,
    pg_type: convertPgType(pgType),
    contact_phone: contactNumber,
    description: pgDescription,

    state: pgState,
    city: pgCity,
    locality: pgArea,
    address: pgAddress,
    pincode: pgPin,

    monthly_rent: monthlyRent,
    security_deposit: securityDeposit,

    sharing_type: convertSharingType(sharingType),
    available_rooms: availableRooms,

    food_available: convertFoodAvailability(foodAvailability)
  };

  const formData = new FormData();

  Object.entries(pgData).forEach(([key, value]) => {
    if (key === 'food_available') {
      formData.append(key, value ? '1' : '0');
    } else {
      formData.append(key, String(value));
    }
  });

  formData.append('amenities', JSON.stringify(amenities));

  state.stagedPhotoFiles.forEach((file) => {
    formData.append('photos', file);
  });

  pgSubmitBtn.disabled = true;
  pgSubmitBtn.textContent = isEdit ? 'Saving...' : 'Uploading...';

  try {
    const response = await fetch(
      isEdit ? `${API_BASE_URL}/pgs/${editingId}` : `${API_BASE_URL}/pgs`,
      {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Authorization': `Bearer ${state.token}`
        },
        body: formData
      }
    );

    // Upload errors (file too large / wrong type) may not come back as JSON
    const result = await response.json().catch(() => ({}));

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
        (isEdit ? 'Unable to update PG listing.' : 'Unable to submit PG listing.')
      );
    }

    alert(
      isEdit
        ? 'Your PG listing has been updated successfully!'
        : 'Your PG listing, amenities and photographs have been uploaded successfully!'
    );

    resetPgForm();
    pgFormCard.classList.add('hidden');

    await loadOwnerListings();

  } catch (error) {
    console.error('PG Submission Error:', error);

    pgFormError.textContent =
      error.message || 'Something went wrong while submitting your PG.';

  } finally {
    pgSubmitBtn.disabled = false;
    pgSubmitBtn.textContent =
      state.editingId !== null ? 'Save Changes' : 'Publish PG Listing';
  }
});


/* =========================================================
   13. OWNER LISTINGS RENDER
========================================================= */

function renderOwnerListings() {
  if (state.listings.length === 0) {
    ownerEmptyState.classList.remove('hidden');
    ownerGrid.classList.add('hidden');

    ownerEmptyState.innerHTML = `
      <div class="empty-icon">⌂</div>
      <h3>You have not submitted any PG listings yet</h3>
      <p>Use the Add Your PG button to publish your first accommodation.</p>
    `;

    return;
  }

  ownerEmptyState.classList.add('hidden');
  ownerGrid.classList.remove('hidden');

  ownerGrid.innerHTML = state.listings.map((pg) => `
    <div class="pg-card">

      <div class="pg-card-media">
        ${
          pg.photos && pg.photos.length
            ? `<img src="${pg.photos[0]}" alt="${escapeHTML(pg.pgName)}" />`
            : `<div class="pg-image-placeholder">No photo available</div>`
        }
        <span class="badge-floating">${escapeHTML(pg.pgType)} · ${escapeHTML(pg.sharingType)}</span>
        <span class="rooms-pill">${escapeHTML(pg.availableRooms)} rooms left</span>
      </div>

      <div class="pg-card-body">

        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span class="badge">
            ${escapeHTML(pg.status || 'Active')}
          </span>
        </div>

        <h3>${escapeHTML(pg.pgName)}</h3>

        <p class="pg-card-location">📍 ${escapeHTML(pg.area)}, ${escapeHTML(pg.city)}</p>

        <div class="pg-card-meta-row">
          <span class="meta-chip accent">Food: ${escapeHTML(pg.foodAvailability)}</span>
          <span class="meta-chip">Deposit: ₹${pg.securityDeposit.toLocaleString('en-IN')}</span>
        </div>

        <div class="pg-card-footer">
          <div class="price-stack">
            <strong>₹${pg.monthlyRent.toLocaleString('en-IN')}</strong>
            <small>per month</small>
          </div>

          <div style="display:flex; gap:8px;">
            <button
              type="button"
              class="btn btn-outline btn-sm"
              onclick="openDetails(${pg.id})"
            >Details</button>

            <button
              type="button"
              class="btn btn-primary btn-sm"
              onclick="editPg(${pg.id})"
            >Edit</button>

            <button
              type="button"
              class="btn btn-danger btn-sm"
              onclick="deletePg(${pg.id})"
            >Remove</button>
          </div>
        </div>
      </div>
    </div>
  `).join('');
}


window.deletePg = async function (id) {
  const pg = state.listings.find((item) => item.id === id);

  if (!pg) {
    alert('PG listing not found.');
    return;
  }

  if (!state.token) {
    alert('Your login session has expired. Please login again.');
    return;
  }

  const confirmed = confirm(
    `Are you sure you want to permanently delete "${pg.pgName}"?`
  );

  if (!confirmed) {
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/pgs/${id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${state.token}`
      }
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Unable to delete PG listing.');
    }

    state.listings = state.listings.filter(
      (item) => item.id !== id
    );

    if (state.editingId === id) {
      resetPgForm();
      pgFormCard.classList.add('hidden');
    }

    updateOwnerStats();
    renderOwnerListings();

    alert('PG deleted successfully!');

  } catch (error) {
    console.error('Delete PG Error:', error);

    alert(error.message || 'Something went wrong while deleting the PG.');
  }
};


/* =========================================================
   14. STUDENT SEARCH & RENDER
========================================================= */

// Does the owner's typed text include the sharing type the student picked?
function offersSharing(text, choice) {
  const patterns = {
    'Single': /single|\b1\b/i,
    'Double': /double|\b2\b/i,
    'Triple': /triple|\b3\b/i,
    'Four or more': /four|\b[4-9]\b/i
  };

  return patterns[choice].test(text);
}


function renderStudentListings() {
  const loc = searchLocation.value.trim().toLowerCase();

  const type = filterType.value;
  const sharing = filterSharing.value;

const parts = filterRent.value.replace(/[₹,\s]/g, '').split('-');
let minRent = 0;
let maxRent = Infinity;

if (parts.length === 1) {
  // only one number typed: treat it as the maximum
  maxRent = Number(parts[0]) || Infinity;
} else {
  minRent = Number(parts[0]) || 0;
  maxRent = Number(parts[1]) || Infinity;
  // ignore the max while it is still being typed
  if (maxRent < minRent) maxRent = Infinity;
}

  const filtered = state.listings.filter((pg) => {
    const matchLoc =
      !loc ||
      pg.city.toLowerCase().includes(loc) ||
      pg.area.toLowerCase().includes(loc) ||
      pg.pgName.toLowerCase().includes(loc);

    const matchType = !type || pg.pgType === type;
    const matchSharing = !sharing || offersSharing(pg.sharingType, sharing);
    const matchRent = pg.monthlyRent >= minRent && pg.monthlyRent <= maxRent;

    return matchLoc && matchType && matchSharing && matchRent;
  });

  if (filtered.length === 0) {
    studentEmptyState.classList.remove('hidden');
    studentGrid.classList.add('hidden');

    studentEmptyState.innerHTML = `
      <div class="empty-icon">⌕</div>
      <h3>No PG accommodations found</h3>
      <p>Try changing your filters or search location.</p>
    `;

    return;
  }

  studentEmptyState.classList.add('hidden');
  studentGrid.classList.remove('hidden');

  studentGrid.innerHTML = filtered.map((pg) => `
    <div class="pg-card">

      <div class="pg-card-media">
        ${
          pg.photos && pg.photos.length
            ? `<img src="${pg.photos[0]}" alt="${escapeHTML(pg.pgName)}" />`
            : `<div class="pg-image-placeholder">No photo available</div>`
        }
        <span class="badge-floating">${escapeHTML(pg.pgType)} · ${escapeHTML(pg.sharingType)}</span>
        ${pg.availableRooms ? `<span class="rooms-pill">${escapeHTML(pg.availableRooms)} rooms</span>` : ''}
      </div>

      <div class="pg-card-body">

        <h3>${escapeHTML(pg.pgName)}</h3>

        <p class="pg-card-location">
          📍 ${escapeHTML(pg.area)}, ${escapeHTML(pg.city)} - ${escapeHTML(pg.pinCode)}
        </p>

        <div class="pg-card-meta-row">
          <span class="meta-chip accent">Food: ${escapeHTML(pg.foodAvailability)}</span>
          ${pg.amenities && pg.amenities.length ? `<span class="meta-chip">+${pg.amenities.length} amenities</span>` : ''}
        </div>

        <div class="pg-card-footer">
          <div class="price-stack">
            <strong>₹${pg.monthlyRent.toLocaleString('en-IN')}</strong>
            <small>per month</small>
          </div>

          <button
            type="button"
            class="btn btn-primary btn-sm"
            onclick="openDetails(${pg.id})"
          >View Details</button>
        </div>
      </div>
    </div>
  `).join('');
}


[searchLocation, filterType, filterSharing, filterRent].forEach((el) => {
  el.addEventListener('input', renderStudentListings);
});


clearFiltersBtn.addEventListener('click', () => {
  searchLocation.value = '';
  filterType.value = '';
  filterSharing.value = '';
  filterRent.value = '';

  renderStudentListings();
});


/* =========================================================
   15. STUDENT ENQUIRY FORM
========================================================= */

async function submitEnquiry(e, pgId) {
  e.preventDefault();

  const form = e.currentTarget;

  const messageInput = form.querySelector('#enquiryMessage');
  const errorElement = form.querySelector('#enquiryError');
  const successElement = form.querySelector('#enquirySuccess');
  const submitButton = form.querySelector('button[type="submit"]');

  const message = messageInput.value.trim();

  errorElement.textContent = '';
  successElement.textContent = '';

  if (!message) {
    errorElement.textContent = 'Please enter your enquiry message.';
    return;
  }

  if (!state.token) {
    errorElement.textContent = 'Please login again to send an enquiry.';
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = 'Sending...';

  try {
    const response = await fetch(`${API_BASE_URL}/enquiries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.token}`
      },
      body: JSON.stringify({
        pg_id: pgId,
        message
      })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Unable to send enquiry.');
    }

    form.reset();

    successElement.textContent =
      'Your enquiry has been sent successfully!';

  } catch (error) {
    console.error('Send Enquiry Error:', error);

    errorElement.textContent =
      error.message || 'Something went wrong. Please try again.';

  } finally {
    submitButton.disabled = false;
    submitButton.textContent = 'Send Enquiry';
  }
}


/* =========================================================
   16. FULL PAGE PG DETAILS
========================================================= */

window.openDetails = function (id) {
  const pg = state.listings.find((item) => item.id === id);

  if (!pg) return;

  studentSection.classList.add('hidden');
  ownerSection.classList.add('hidden');

  detailPage.classList.remove('hidden');

  const isSinglePhoto = pg.photos && pg.photos.length === 1;

  const photosHTML =
    pg.photos && pg.photos.length
      ? `
        <div class="detail-gallery ${isSinglePhoto ? 'single-photo' : ''}">
          ${pg.photos.map((src) => `
            <img src="${src}" alt="${escapeHTML(pg.pgName)}" />
          `).join('')}
        </div>
      `
      : `
        <div class="detail-no-image">
          No photographs available yet
        </div>
      `;

  const amenitiesHTML =
    pg.amenities && pg.amenities.length
      ? pg.amenities.map((item) => `
          <span>✓ ${escapeHTML(item)}</span>
        `).join('')
      : '<p>No amenities listed.</p>';

  const enquiryFormHTML = state.user && state.user.role === 'student'
    ? `
      <div class="detail-sidebar-card enquiry-form-section" style="margin-top:18px;">

        <h3 style="font-size:17px; margin-bottom:6px;">Interested in this PG?</h3>

        <p style="font-size:13.5px; color:var(--muted); margin-bottom:14px;">
          Send an enquiry directly to the PG owner to ask about room availability or schedule a visit.
        </p>

        <form id="studentEnquiryForm">

          <div class="form-group">
            <label for="enquiryMessage">Your Message *</label>

            <textarea
              id="enquiryMessage"
              rows="4"
              maxlength="1000"
              placeholder="Hi, I'm interested in this PG. Is a room available for next month?"
              required
            ></textarea>
          </div>

          <p class="error-msg" id="enquiryError"></p>

          <p
            id="enquirySuccess"
            class="success-msg"
            role="status"
          ></p>

          <button type="submit" class="btn btn-primary btn-full">
            Send Enquiry
          </button>

        </form>
      </div>
    `
    : '';

  detailPageContent.innerHTML = `
    <div class="detail-layout">

      ${photosHTML}

      <div class="detail-content">

        <div class="detail-header-top">
          <div>
            <span class="badge">
              ${escapeHTML(pg.pgType)} · ${escapeHTML(pg.sharingType)}
            </span>

            <h1 class="detail-title">
              ${escapeHTML(pg.pgName)}
            </h1>

            <p class="detail-location">
              📍 ${escapeHTML(pg.area)}, ${escapeHTML(pg.city)}, ${escapeHTML(pg.state)} - ${escapeHTML(pg.pinCode)}
            </p>
          </div>
        </div>

        <div class="detail-two-col">
          <div>
            <div class="detail-section">
              <h3>Accommodation Overview</h3>

              <div class="detail-specs-grid">
                <div class="spec-box">
                  <span>PG Category</span>
                  <strong>${escapeHTML(pg.pgType)}</strong>
                </div>
                <div class="spec-box">
                  <span>Sharing Option</span>
                  <strong>${escapeHTML(pg.sharingType)}</strong>
                </div>
                <div class="spec-box">
                  <span>Available Rooms</span>
                  <strong>${escapeHTML(pg.availableRooms)} rooms</strong>
                </div>
                <div class="spec-box">
                  <span>Meal Plan</span>
                  <strong>${escapeHTML(pg.foodAvailability)}</strong>
                </div>
              </div>
            </div>

            <div class="detail-section">
              <h3>About This Property</h3>

              <p>
                ${escapeHTML(pg.pgDescription || 'No description available.')}
              </p>
            </div>

            <div class="detail-section">
              <h3>Amenities & Facilities</h3>

              <div class="detail-amenities">
                ${amenitiesHTML}
              </div>
            </div>

            <div class="detail-section">
              <h3>Location & Complete Address</h3>

              <p><strong>Address:</strong> ${escapeHTML(pg.address)}</p>
              <p><strong>Locality:</strong> ${escapeHTML(pg.area)}, ${escapeHTML(pg.city)}, ${escapeHTML(pg.state)} — ${escapeHTML(pg.pinCode)}</p>
            </div>

            ${
              pg.status
                ? `
                  <div class="detail-section">
                    <h3>Listing Status</h3>
                    <span class="badge">${escapeHTML(pg.status)}</span>
                  </div>
                `
                : ''
            }
          </div>

          <div>
            <div class="detail-sidebar-card">
              <div class="detail-price-box" style="margin-bottom:16px;">
                <div class="detail-info-card" style="background:var(--surface);">
                  <p>Monthly Rent</p>
                  <strong>₹${pg.monthlyRent.toLocaleString('en-IN')}</strong>
                </div>

                <div class="detail-info-card" style="background:var(--surface);">
                  <p>Security Deposit</p>
                  <strong>₹${pg.securityDeposit.toLocaleString('en-IN')}</strong>
                </div>
              </div>

              <div style="padding-top:14px; border-top:1px solid var(--border);">
                <p style="font-size:12.5px; color:var(--muted); font-weight:600;">Owner Contact Number</p>
                <p style="font-size:17px; font-weight:700; color:var(--text); margin-top:2px;">
                  📞 ${escapeHTML(pg.contactNumber)}
                </p>
              </div>
            </div>

            ${enquiryFormHTML}
          </div>
        </div>

      </div>
    </div>
  `;

  const enquiryForm = document.getElementById('studentEnquiryForm');

  if (enquiryForm) {
    enquiryForm.addEventListener('submit', (e) => {
      submitEnquiry(e, pg.id);
    });
  }

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
};


// Back to the correct dashboard
backToListingsBtn.addEventListener('click', () => {
  detailPage.classList.add('hidden');

  if (state.user.role === 'student') {
    studentSection.classList.remove('hidden');
  } else if (state.user.role === 'owner') {
    ownerSection.classList.remove('hidden');
  }

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
});


/* =========================================================
   17. RESTORE LOGIN SESSION AFTER PAGE RELOAD
========================================================= */

async function restoreSession() {
  const savedToken = sessionStorage.getItem('pgconnect_token');
  const savedUser = sessionStorage.getItem('pgconnect_user');

  if (!savedToken || !savedUser) {
    return;
  }

  try {
    const user = JSON.parse(savedUser);

    if (
      !user ||
      !user.user_id ||
      !['student', 'owner'].includes(user.role)
    ) {
      throw new Error('Invalid saved session.');
    }

    state.token = savedToken;
    state.user = user;

    loginScreen.classList.add('hidden');
    mainApp.classList.remove('hidden');

    loggedUserLabel.textContent =
      `${user.name} (${user.role === 'owner' ? 'Owner' : 'Student'})`;

    await loadRoleInterface(user.role);

  } catch (error) {
    console.error('Session Restoration Error:', error);

    state.user = null;
    state.token = null;

    sessionStorage.removeItem('pgconnect_token');
    sessionStorage.removeItem('pgconnect_user');

    mainApp.classList.add('hidden');
    loginScreen.classList.remove('hidden');
  }
}


restoreSession();