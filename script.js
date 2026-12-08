/* ==========================================================================
   DIARY SMART — FRONTEND LOGIC & TASK MANAGER
   ========================================================================== */

const API_BASE_URL = 'https://diary-smart-backend.onrender.com';

function buildReminderIso(reminderDate, reminderTime) {
  if (!reminderDate) return '';
  if (String(reminderDate).includes('T')) {
    const parsed = new Date(reminderDate);
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
  }
  const timePart = reminderTime && String(reminderTime).trim() ? String(reminderTime).trim() : '00:00';
  const combined = new Date(`${reminderDate}T${timePart}`);
  return Number.isNaN(combined.getTime()) ? '' : combined.toISOString();
}

function triggerAlert(type, title, message, redirectUrl = null) {
  const alertModal = document.getElementById('alertModal');
  const alertTitle = document.getElementById('alertTitle');
  const alertMessage = document.getElementById('alertMessage');
  const statusIcon = document.getElementById('statusIcon');

  if (!alertModal) {
    if (redirectUrl) window.location.href = redirectUrl;
    return;
  }

  window.alertRedirectUrl = redirectUrl;
  
  if (statusIcon) {
    statusIcon.className = 'status-icon-wrapper ' + type;
    if (type === 'success') {
      statusIcon.innerHTML = `
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>`;
    } else {
      statusIcon.innerHTML = `
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>`;
    }
  }

  if (alertTitle) alertTitle.textContent = title;
  if (alertMessage) alertMessage.textContent = message;
  
  alertModal.classList.add('active');
  alertModal.style.display = 'flex';

  setTimeout(() => {
    alertModal.classList.remove('active');
    alertModal.style.display = 'none';
    if (redirectUrl) window.location.href = redirectUrl;
  }, 2000);
}

async function deleteDiary(id) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/diary/delete/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': 'Bearer ' + (localStorage.getItem('token') || '') }
    });

    const data = await response.json();
    if (response.ok) {
      triggerAlert('success', 'Deleted!', 'Entry has been successfully deleted!', window.location.pathname);
    } else {
      triggerAlert('error', 'Failed', data.message || 'Failed to delete entry.');
    }
  } catch (error) {
    console.error('Delete Error:', error);
    triggerAlert('error', 'Error', 'Network connection error.');
  }
}

function editDiary(id, title, date, mood, details, priority = 'Medium', dueDate = '', progress = 0, isReminder = false, reminderType = 'None', reminderDate = '', reminderTime = '') {
  localStorage.setItem('editId', id);
  localStorage.setItem('editTitle', title);
  localStorage.setItem('editDate', date);
  localStorage.setItem('editMood', mood);
  localStorage.setItem('editDetails', details);
  localStorage.setItem('editPriority', priority);
  localStorage.setItem('editDueDate', dueDate);
  localStorage.setItem('editProgress', progress);
  localStorage.setItem('editIsReminder', isReminder);
  localStorage.setItem('editReminderType', reminderType);
  localStorage.setItem('editReminderDate', reminderDate);
  localStorage.setItem('editReminderTime', reminderTime || '');

  window.location.href = 'diary.html';
}

function checkSmartNotifications(tasks) {
  if (!tasks || !Array.isArray(tasks)) return;
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  tasks.forEach(task => {
    if (task.isReminder && task.reminderDate) {
      const remDateStr = task.reminderDate.split('T')[0];
      const categoryLabel = task.reminderType || task.category || 'General Notification';
      const remindAtIso = task.remindAt || buildReminderIso(remDateStr, task.reminderTime);

      if (remindAtIso) {
        const targetTime = new Date(remindAtIso);
        const diffMinutes = (now - targetTime) / (1000 * 60);
        if (diffMinutes >= 0 && diffMinutes <= 5) {
          if (window.Notification && Notification.permission === "granted") {
            new Notification('Diary Smart', {
              body: categoryLabel,
              icon: 'icon-192.png'
            });
          }
        }
      } else if (remDateStr === todayStr) {
        if (window.Notification && Notification.permission === "granted") {
          new Notification('Diary Smart', {
            body: categoryLabel,
            icon: 'icon-192.png'
          });
        }
      }
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  if (window.Notification && Notification.permission !== "granted") {
    Notification.requestPermission();
  }

  // Login Form Management
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const emailInput = document.getElementById('email');
      const passwordInput = document.getElementById('password');
      const submitBtn = loginForm.querySelector('button[type="submit"]') || loginForm.querySelector('.login-btn');

      const email = emailInput ? emailInput.value.trim() : '';
      const password = passwordInput ? passwordInput.value.trim() : '';

      if (!email || !password) {
        triggerAlert('error', 'Login Failed!', 'Please fill in both email and password.');
        return;
      }

      let originalBtnText = 'Login';
      if (submitBtn) {
        originalBtnText = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.innerHTML = 'Logging in...';
      }

      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (response.ok) {
          localStorage.setItem('token', data.token);
          localStorage.setItem('userId', data.user.id || data.user._id);
          localStorage.setItem('username', data.user.username);
          localStorage.setItem('email', data.user.email || email);
          window.location.replace('diary.html');
        } else {
          triggerAlert('error', 'Login Failed!', data.msg || data.message || 'Invalid credentials.');
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalBtnText;
          }
        }
      } catch (error) {
        console.error('Login Error:', error);
        triggerAlert('error', 'Network Error!', 'Unable to connect to server.');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalBtnText;
        }
      }
    });
  }

  // Diary Form Submission & Edit Management
  const diaryForm = document.getElementById('diaryForm');
  if (diaryForm && window.location.pathname.includes('diary.html')) {
    const entryDateInput = document.getElementById('entryDate');
    const fileInput = document.getElementById('diaryFile');
    const fileNameDisplay = document.getElementById('fileNameDisplay');
    const todayStr = new Date().toISOString().split('T')[0];

    if (fileInput && fileNameDisplay) {
      fileInput.addEventListener('change', () => {
        if (fileInput.files && fileInput.files[0]) {
          fileNameDisplay.textContent = fileInput.files[0].name;
        } else {
          fileNameDisplay.textContent = '';
        }
      });
    }

    const editId = localStorage.getItem('editId');
    if (editId) {
      const titleField = document.getElementById('entryTitle');
      const moodField = document.getElementById('entryMood');
      const detailsField = document.getElementById('entryDetails');
      const priorityField = document.getElementById('entryPriority');
      const dueDateField = document.getElementById('entryDueDate');
      const progressField = document.getElementById('entryProgress');
      const progressVal = document.getElementById('progressVal');
      const isReminderField = document.getElementById('isReminder');
      const reminderTypeField = document.getElementById('reminderType');
      const reminderDateField = document.getElementById('reminderDate');
      const reminderTimeField = document.getElementById('reminderTime');
      const reminderBox = document.getElementById('reminderSettingsBox');

      if (titleField) titleField.value = localStorage.getItem('editTitle') || '';
      if (entryDateInput) entryDateInput.value = localStorage.getItem('editDate') ? localStorage.getItem('editDate').split('T')[0] : todayStr;
      if (moodField) moodField.value = localStorage.getItem('editMood') || 'Happy';
      if (detailsField) detailsField.value = localStorage.getItem('editDetails') || '';
      if (priorityField) priorityField.value = localStorage.getItem('editPriority') || 'Medium';
      if (dueDateField) dueDateField.value = localStorage.getItem('editDueDate') ? localStorage.getItem('editDueDate').split('T')[0] : '';
      
      const savedProgress = localStorage.getItem('editProgress') || 0;
      if (progressField) progressField.value = savedProgress;
      if (progressVal) progressVal.textContent = savedProgress;

      const isRem = localStorage.getItem('editIsReminder') === 'true';
      if (isReminderField) {
        isReminderField.checked = isRem;
        if (reminderBox) reminderBox.style.display = isRem ? 'flex' : 'none';
      }
      if (reminderTypeField) reminderTypeField.value = localStorage.getItem('editReminderType') || 'General Notification';
      if (reminderDateField) reminderDateField.value = localStorage.getItem('editReminderDate') ? localStorage.getItem('editReminderDate').split('T')[0] : '';
      if (reminderTimeField) reminderTimeField.value = localStorage.getItem('editReminderTime') || '';

      const submitBtn = diaryForm.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.textContent = 'Update Entry';
    } else {
      if (entryDateInput) entryDateInput.value = todayStr;
    }

    diaryForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const titleInput = document.getElementById('entryTitle');
      const dateInput = document.getElementById('entryDate');
      const moodInput = document.getElementById('entryMood');
      const contentInput = document.getElementById('entryDetails');
      const priorityInput = document.getElementById('entryPriority');
      const dueDateInput = document.getElementById('entryDueDate');
      const progressInput = document.getElementById('entryProgress');
      const isReminderInput = document.getElementById('isReminder');
      const reminderTypeInput = document.getElementById('reminderType');
      const reminderDateInput = document.getElementById('reminderDate');
      const reminderTimeInput = document.getElementById('reminderTime');
      const diarySubmitBtn = diaryForm.querySelector('button[type="submit"]');

      const title = titleInput ? titleInput.value.trim() : '';
      const date = dateInput ? dateInput.value : todayStr;
      const mood = moodInput ? moodInput.value : 'Happy';
      const details = contentInput ? contentInput.value.trim() : '';
      const priority = priorityInput ? priorityInput.value : 'Medium';
      const dueDate = dueDateInput ? dueDateInput.value : '';
      const progress = progressInput ? progressInput.value : 0;
      
      const isReminder = isReminderInput ? isReminderInput.checked : false;
      const reminderType = reminderTypeInput ? reminderTypeInput.value : 'General Notification';
      const reminderDate = reminderDateInput ? reminderDateInput.value : '';
      const reminderTime = reminderTimeInput ? reminderTimeInput.value : '';
      const remindAt = isReminder && reminderDate ? buildReminderIso(reminderDate, reminderTime) : '';

      const userId = localStorage.getItem('userId');
      const token = localStorage.getItem('token');

      if (!token) {
        triggerAlert('error', 'Session Expired!', 'Please login to save entries.', 'index.html');
        return;
      }

      if (!title || !details) {
        triggerAlert('error', 'Validation Error', 'Please fill in both title and memory details.');
        return;
      }

      if (isReminder && !reminderDate) {
        triggerAlert('error', 'Reminder Error', 'Please select a notification date.');
        return;
      }

      let originalDiaryBtnText = editId ? 'Update Entry' : 'Keep a Diary';
      if (diarySubmitBtn) {
        diarySubmitBtn.disabled = true;
        diarySubmitBtn.innerHTML = 'Saving...';
      }

      try {
        const currentEditId = localStorage.getItem('editId');
        const url = currentEditId ? `${API_BASE_URL}/api/diary/update/${currentEditId}` : `${API_BASE_URL}/api/diary/upload`;
        const method = currentEditId ? 'PUT' : 'POST';

        const formData = new FormData();
        if (userId) formData.append('userId', userId);
        formData.append('title', title);
        formData.append('date', date);
        formData.append('mood', mood);
        formData.append('details', details);
        formData.append('content', details);
        formData.append('priority', priority);
        formData.append('dueDate', dueDate);
        formData.append('progress', progress);
        formData.append('isReminder', isReminder);
        formData.append('reminderType', reminderType);
        formData.append('reminderDate', reminderDate);
        formData.append('reminderTime', reminderTime);
        if (remindAt) {
          formData.append('remindAt', remindAt);
        }

        if (fileInput && fileInput.files[0]) {
          formData.append('file', fileInput.files[0]);
        }

        const response = await fetch(url, {
          method: method,
          headers: {
            'Authorization': 'Bearer ' + token
          },
          body: formData
        });

        const responseText = await response.text();
        let data = {};
        try {
          data = JSON.parse(responseText);
        } catch (jsonErr) {
          console.error('Non-JSON response:', jsonErr);
        }

        if (response.ok) {
          if (isReminder && reminderDate) {
            try {
              await fetch(`${API_BASE_URL}/api/reminders/add`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': 'Bearer ' + token
                },
                body: JSON.stringify({
                  title: title || reminderType,
                  category: reminderType,
                  reminderDate,
                  reminderTime: reminderTime || '00:00',
                  remindAt: remindAt || undefined
                })
              });
            } catch (remErr) {
              console.warn('Reminder sync warning:', remErr);
            }
          }

          localStorage.removeItem('editId');
          localStorage.removeItem('editTitle');
          localStorage.removeItem('editDate');
          localStorage.removeItem('editMood');
          localStorage.removeItem('editDetails');
          localStorage.removeItem('editPriority');
          localStorage.removeItem('editDueDate');
          localStorage.removeItem('editProgress');
          localStorage.removeItem('editIsReminder');
          localStorage.removeItem('editReminderType');
          localStorage.removeItem('editReminderDate');
          localStorage.removeItem('editReminderTime');

          triggerAlert('success', 'Saved!', 'Your diary has been saved successfully!', 'tasks.html');
        } else {
          if (diarySubmitBtn) {
            diarySubmitBtn.disabled = false;
            diarySubmitBtn.innerHTML = originalDiaryBtnText;
          }
          triggerAlert('error', 'Error!', data.message || data.msg || 'Failed to save entry.');
        }
      } catch (error) {
        console.error('Save Error:', error);
        if (diarySubmitBtn) {
          diarySubmitBtn.disabled = false;
          diarySubmitBtn.innerHTML = originalDiaryBtnText;
        }
        triggerAlert('error', 'Network Error!', 'Failed to connect to server.');
      }
    });
  }

  // Profile & Logout Management
  const profileIcon = document.getElementById('profileIcon');
  const profileModal = document.getElementById('profileModal');
  const closeProfile = document.getElementById('closeProfile');
  const logoutBtn = document.getElementById('logoutBtn');

  if (profileIcon && profileModal) {
    profileIcon.addEventListener('click', () => {
      document.getElementById('profileUsername').textContent = localStorage.getItem('username') || 'User';
      document.getElementById('profileEmail').textContent = localStorage.getItem('email') || '';
      profileModal.classList.add('active');
    });
  }

  if (closeProfile && profileModal) {
    closeProfile.addEventListener('click', () => profileModal.classList.remove('active'));
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      localStorage.clear();
      window.location.href = 'index.html';
    });
  }

  window.addEventListener('load', () => {
    const splashScreen = document.getElementById('splash-screen');
    if (splashScreen) {
      setTimeout(() => {
        splashScreen.style.opacity = '0';
        setTimeout(() => splashScreen.style.display = 'none', 500);
      }, 3200);
    }
  });
});

/* ==========================================================================
   TASKS VIEW & GRID RENDERING LOGIC (DAILY, WEEKLY, MONTHLY)
   ========================================================================== */

if (window.location.pathname.includes('tasks.html')) {
  let cachedTasks = [];
  let currentTaskView = 'daily';
  let selectedTaskDate = new Date();

  const containerArea = document.getElementById('dynamicTasksContainer');
  const dateDisplay = document.getElementById('currentDateDisplay');
  const dailyBtn = document.getElementById('dailyViewBtn');
  const weeklyBtn = document.getElementById('weeklyViewBtn');
  const monthlyBtn = document.getElementById('monthlyViewBtn');
  const prevBtn = document.getElementById('prevDateBtn');
  const nextBtn = document.getElementById('nextDateBtn');
  const searchInput = document.getElementById('searchInput');
  const searchBtn = document.getElementById('searchBtn');

  function setActiveTaskViewButton(activeBtn) {
    [dailyBtn, weeklyBtn, monthlyBtn].forEach(btn => {
      if(btn) {
        btn.style.background = '#f1f5f9';
        btn.style.color = '#475569';
      }
    });
    if(activeBtn) {
      activeBtn.style.background = '#b56722';
      activeBtn.style.color = '#ffffff';
    }
  }

  async function fetchAndRenderTasks() {
    try {
      const response = await fetch(`${API_BASE_URL}/api/diary/my-entries`, {
        method: 'GET',
        headers: { 'Authorization': 'Bearer ' + (localStorage.getItem('token') || '') }
      });
      const data = await response.json();
      if (response.ok && Array.isArray(data)) {
        cachedTasks = data;
        checkSmartNotifications(cachedTasks);
        renderTaskView();
      }
    } catch (err) {
      console.error('Error fetching tasks:', err);
    }
  }

  function renderTaskView() {
    if (currentTaskView === 'daily') renderDailyTasks();
    else if (currentTaskView === 'weekly') renderWeeklyTasks();
    else if (currentTaskView === 'monthly') renderMonthlyTasks();
  }

  function renderCardHtml(task) {
    let filePreviewHtml = '';
    if (task.fileUrl) {
      const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(task.fileUrl);
      if (isImage) {
        filePreviewHtml = `<img src="${task.fileUrl}" alt="Attachment" style="width: 100%; height: 140px; object-fit: cover; border-radius: 8px; margin-bottom: 12px;" />`;
      } else {
        filePreviewHtml = `
          <div style="height: 100px; background: #f1f5f9; display: flex; align-items: center; justify-content: center; border-radius: 8px; margin-bottom: 12px; color: #b56722; font-weight: 600; gap: 8px;">
            <i class="fa-solid fa-file-pdf" style="font-size: 1.8rem;"></i> Document File
          </div>`;
      }
    }

    let reminderBadge = '';
    if (task.isReminder && task.reminderType) {
      let badgeBg = '#fef3c7; color: #b56722;';
      if (task.reminderType === 'Birthday' || task.reminderType === 'Birthday Reminder') badgeBg = '#fce7f3; color: #db2777;';
      if (task.reminderType === 'Meeting' || task.reminderType === 'Meeting Reminder') badgeBg = '#e0e7ff; color: #4f46e5;';
      if (task.reminderType === 'Assignment' || task.reminderType === 'Assignment Reminder') badgeBg = '#ccfbf1; color: #0d9488;';

      const timeSuffix = task.reminderTime ? ` • ${task.reminderTime}` : '';
      reminderBadge = `
        <span style="font-size: 0.7rem; background: ${badgeBg} padding: 3px 6px; border-radius: 6px; font-weight: 700;">
          🔔 ${task.reminderType}${timeSuffix}
        </span>
      `;
    }

    const priority = task.priority || 'Medium';
    let priorityStyle = 'background: #fef3c7; color: #b56722;';
    if (priority === 'High') priorityStyle = 'background: #fee2e2; color: #dc2626;';
    if (priority === 'Low') priorityStyle = 'background: #dcfce7; color: #16a34a;';

    const progress = Number(task.progress) || 0;
    const dueDateStr = task.dueDate ? task.dueDate.split('T')[0] : 'None';

    return `
      <div class="card" style="background: #fff; padding: 18px; border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); display: flex; flex-direction: column; justify-content: space-between;">
        <div>
          ${filePreviewHtml}
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 6px; margin-bottom: 8px;">
            <strong style="font-size: 1.05rem; color: #0f172a; word-break: break-word;">${task.title}</strong>
            <span style="font-size: 0.7rem; ${priorityStyle} padding: 3px 6px; border-radius: 6px; font-weight: 700; white-space: nowrap;">${priority}</span>
          </div>
          
          <p style="font-size: 0.85rem; color: #475569; line-height: 1.4; margin-bottom: 12px; word-break: break-word; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;">${task.details || task.content || ''}</p>
          
          <div style="font-size: 0.75rem; color: #64748b; margin-bottom: 6px; display: flex; justify-content: space-between;">
            <span>📅 ${task.date ? task.date.split('T')[0] : 'N/A'}</span>
            <span>⏳ Due: ${dueDateStr}</span>
          </div>

          <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.75rem; color: #64748b; margin-bottom: 4px;">
            <span>Progress</span>
            <strong>${progress}%</strong>
          </div>

          <div style="width: 100%; height: 6px; background: #e2e8f0; border-radius: 999px; overflow: hidden; margin-bottom: 12px;">
            <div style="width: ${progress}%; height: 100%; background: ${progress === 100 ? '#16a34a' : '#b56722'}; border-radius: 999px;"></div>
          </div>

          <div style="margin-bottom: 10px;">
            ${reminderBadge}
          </div>
        </div>
        
        <div style="display: flex; gap: 8px; border-top: 1px solid #f1f5f9; padding-top: 10px;">
          <button onclick="editDiary('${task._id}', '${task.title}', '${task.date}', '${task.mood}', '${(task.details || task.content || '').replace(/'/g, "\\'")}', '${task.priority}', '${task.dueDate}', ${task.progress}, ${task.isReminder}, '${task.reminderType}', '${task.reminderDate}', '${task.reminderTime || ''}')" style="flex: 1; padding: 6px; background: #b56722; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 0.85rem;">Update</button>
          <button onclick="deleteDiary('${task._id}')" style="flex: 1; padding: 6px; background: #ef4444; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 0.85rem;">Delete</button>
        </div>
      </div>
    `;
  }

  function renderFilteredTasks(tasksToRender) {
    if (!containerArea) return;
    if (tasksToRender.length > 0) {
      const cardsGrid = document.createElement('div');
      cardsGrid.className = 'tasks-cards-grid';
      cardsGrid.innerHTML = tasksToRender.map(renderCardHtml).join('');
      containerArea.innerHTML = '';
      containerArea.appendChild(cardsGrid);
    } else {
      containerArea.innerHTML = '<p style="text-align:center; color:#64748b; padding: 40px;">No tasks found.</p>';
    }
  }

  function renderDailyTasks() {
    const dateStr = selectedTaskDate.toISOString().split('T')[0];
    if(dateDisplay) dateDisplay.textContent = selectedTaskDate.toDateString();
    const dayTasks = cachedTasks.filter(t => t.date && t.date.split('T')[0] === dateStr);
    renderFilteredTasks(dayTasks);
  }

  function renderWeeklyTasks() {
    const startOfWeek = new Date(selectedTaskDate);
    startOfWeek.setDate(selectedTaskDate.getDate() - selectedTaskDate.getDay());
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    if(dateDisplay) dateDisplay.textContent = `${startOfWeek.toDateString()} - ${endOfWeek.toDateString()}`;

    let weekHtml = '';
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const dStr = d.toISOString().split('T')[0];
      const dayTasks = cachedTasks.filter(t => t.date && t.date.split('T')[0] === dStr);

      weekHtml += `
        <div style="background: #fff; padding: 15px; border-radius: 12px; border: 1px solid #e2e8f0; margin-bottom: 20px;">
          <h4 style="margin: 0 0 12px 0; font-size: 0.95rem; color: #b56722; border-bottom: 1px solid #f1f5f9; padding-bottom: 6px;">${d.toLocaleDateString('en-US', { weekday: 'long', month: 'numeric', day: 'numeric' })}</h4>
          ${dayTasks.length > 0 ? `<div class="tasks-cards-grid">${dayTasks.map(renderCardHtml).join('')}</div>` : '<p style="font-size: 0.85rem; color: #94a3b8; margin-bottom: 0;">No tasks for this day.</p>'}
        </div>
      `;
    }
    if(containerArea) containerArea.innerHTML = weekHtml;
  }

  function renderMonthlyTasks() {
    const year = selectedTaskDate.getFullYear();
    const month = selectedTaskDate.getMonth();
    if(dateDisplay) dateDisplay.textContent = selectedTaskDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    const monthTasks = cachedTasks.filter(t => {
      if (!t.date) return false;
      const tDate = new Date(t.date);
      return tDate.getFullYear() === year && tDate.getMonth() === month;
    });

    renderFilteredTasks(monthTasks);
  }

  async function performSearch() {
    const query = searchInput ? searchInput.value.trim() : '';
    if (!query) {
      renderTaskView();
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/diary/search?q=${encodeURIComponent(query)}`, {
        method: 'GET',
        headers: { 'Authorization': 'Bearer ' + (localStorage.getItem('token') || '') }
      });

      if (response.ok) {
        const results = await response.json();
        if (Array.isArray(results)) {
          renderFilteredTasks(results);
          return;
        }
      }
    } catch (err) {
      console.warn('Search fallback to local filter:', err);
    }

    const qLower = query.toLowerCase();
    const filtered = cachedTasks.filter(t => 
      (t.title && t.title.toLowerCase().includes(qLower)) ||
      (t.details && t.details.toLowerCase().includes(qLower)) ||
      (t.reminderType && t.reminderType.toLowerCase().includes(qLower)) ||
      (t.priority && t.priority.toLowerCase().includes(qLower))
    );
    renderFilteredTasks(filtered);
  }

  if(dailyBtn) dailyBtn.addEventListener('click', () => { currentTaskView = 'daily'; setActiveTaskViewButton(dailyBtn); renderTaskView(); });
  if(weeklyBtn) weeklyBtn.addEventListener('click', () => { currentTaskView = 'weekly'; setActiveTaskViewButton(weeklyBtn); renderTaskView(); });
  if(monthlyBtn) monthlyBtn.addEventListener('click', () => { currentTaskView = 'monthly'; setActiveTaskViewButton(monthlyBtn); renderTaskView(); });

  if(prevBtn) prevBtn.addEventListener('click', () => {
    if (currentTaskView === 'daily') selectedTaskDate.setDate(selectedTaskDate.getDate() - 1);
    else if (currentTaskView === 'weekly') selectedTaskDate.setDate(selectedTaskDate.getDate() - 7);
    else if (currentTaskView === 'monthly') selectedTaskDate.setMonth(selectedTaskDate.getMonth() - 1);
    renderTaskView();
  });

  if(nextBtn) nextBtn.addEventListener('click', () => {
    if (currentTaskView === 'daily') selectedTaskDate.setDate(selectedTaskDate.getDate() + 1);
    else if (currentTaskView === 'weekly') selectedTaskDate.setDate(selectedTaskDate.getDate() + 7);
    else if (currentTaskView === 'monthly') selectedTaskDate.setMonth(selectedTaskDate.getMonth() + 1);
    renderTaskView();
  });

  if (searchBtn && searchInput) {
    searchBtn.addEventListener('click', performSearch);
    searchInput.addEventListener('input', performSearch);
    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        performSearch();
      }
    });
  }

  setActiveTaskViewButton(dailyBtn);
  fetchAndRenderTasks();
}

/* ==========================================================================
   ATTACHMENTS PAGE LOGIC
   ========================================================================== */

if (window.location.pathname.includes('attachments.html')) {
  const token = localStorage.getItem('token');

  if (!token) {
    window.location.href = 'index.html';
  } else {
    async function fetchAllAttachments() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/diary/my-entries`, {
          method: 'GET',
          headers: { 'Authorization': 'Bearer ' + token }
        });

        const tasks = await response.json();
        const gridArea = document.getElementById('attachmentsGrid');

        if (!gridArea) return;
        gridArea.innerHTML = '';

        if (response.ok && Array.isArray(tasks)) {
          const attachedEntries = tasks.filter(task => task.fileUrl && task.fileUrl.trim() !== '');

          if (attachedEntries.length > 0) {
            const cardsGrid = document.createElement('div');
            cardsGrid.className = 'tasks-cards-grid';

            attachedEntries.forEach(task => {
              const card = document.createElement('div');
              card.className = 'card';
              card.style.cssText = 'background: #fff; padding: 18px; border-radius: 12px; border: 1px solid #e2e8f0; display: flex; flex-direction: column; justify-content: space-between;';

              const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(task.fileUrl);
              let previewHtml = isImage 
                ? `<img src="${task.fileUrl}" alt="Attachment" style="width: 100%; height: 140px; object-fit: cover; border-radius: 8px; margin-bottom: 12px;" />`
                : `<div style="height: 100px; background: #f1f5f9; display: flex; align-items: center; justify-content: center; border-radius: 8px; margin-bottom: 12px; color: #b56722; font-weight: 600;"><i class="fa-solid fa-file-pdf" style="font-size: 1.8rem;"></i> Document File</div>`;

              card.innerHTML = `
                <div>
                  ${previewHtml}
                  <h4 style="margin: 0 0 6px 0; font-size: 1.05rem; color: #0f172a;">${task.title}</h4>
                  <p style="margin: 0 0 10px 0; font-size: 0.75rem; color: #64748b;">Date: ${task.date ? task.date.split('T')[0] : 'N/A'}</p>
                </div>
                <a href="${task.fileUrl}" target="_blank" style="display: block; text-align: center; padding: 8px; background: #b56722; color: white; border-radius: 6px; text-decoration: none; font-size: 0.85rem; font-weight: 600;">
                  Open File
                </a>
              `;
              cardsGrid.appendChild(card);
            });

            gridArea.appendChild(cardsGrid);
          } else {
            gridArea.innerHTML = '<p style="text-align: center; color: #64748b; padding: 40px; width: 100%;">No files have been added to your diaries yet.</p>';
          }
        }
      } catch (err) {
        console.error('Error loading attachments:', err);
        const gridArea = document.getElementById('attachmentsGrid');
        if (gridArea) {
          gridArea.innerHTML = '<p style="text-align: center; color: #ef4444; padding: 40px;">Failed to load attachments.</p>';
        }
      }
    }

    fetchAllAttachments();
  }
}

/* ==========================================================================
   EXPENSE TRACKER LOGIC (INCOME, EXPENSES, REPORTS, CHARTS)
   ========================================================================== */

if (window.location.pathname.includes('expense.html')) {
  let transactions = JSON.parse(localStorage.getItem('diarySmartTransactions')) || [];
  let expenseChartInstance = null;

  const txForm = document.getElementById('transactionForm');
  const txType = document.getElementById('txType');
  const txTitle = document.getElementById('txTitle');
  const txAmount = document.getElementById('txAmount');
  const txDate = document.getElementById('txDate');
  
  const totalIncomeDisplay = document.getElementById('totalIncomeDisplay');
  const totalExpenseDisplay = document.getElementById('totalExpenseDisplay');
  const netBalanceDisplay = document.getElementById('netBalanceDisplay');
  const transactionsListContainer = document.getElementById('transactionsListContainer');
  const reportMonthFilter = document.getElementById('reportMonthFilter');
  const monthlyReportDetails = document.getElementById('monthlyReportDetails');

  const todayIso = new Date().toISOString().split('T')[0];
  if(txDate) txDate.value = todayIso;
  
  const currentMonthStr = todayIso.substring(0, 7);
  if(reportMonthFilter) reportMonthFilter.value = currentMonthStr;

  function saveAndRefresh() {
    localStorage.setItem('diarySmartTransactions', JSON.stringify(transactions));
    renderExpenseTracker();
  }

  if(txForm) {
    txForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const newTx = {
        id: Date.now().toString(),
        type: txType.value,
        title: txTitle.value.trim(),
        amount: parseFloat(txAmount.value),
        date: txDate.value
      };

      transactions.push(newTx);
      saveAndRefresh();

      txTitle.value = '';
      txAmount.value = '';
      txDate.value = todayIso;
      triggerAlert('success', 'Added!', 'Transaction recorded successfully.');
    });
  }

  window.deleteTransaction = function(id) {
    transactions = transactions.filter(t => t.id !== id);
    saveAndRefresh();
  }

  function renderExpenseTracker() {
    let totalIncome = 0;
    let totalExpense = 0;

    transactions.forEach(t => {
      if(t.type === 'income') totalIncome += t.amount;
      else if(t.type === 'expense') totalExpense += t.amount;
    });

    const netBalance = totalIncome - totalExpense;

    if(totalIncomeDisplay) totalIncomeDisplay.textContent = `Tsh ${totalIncome.toLocaleString()}`;
    if(totalExpenseDisplay) totalExpenseDisplay.textContent = `Tsh ${totalExpense.toLocaleString()}`;
    if(netBalanceDisplay) {
      netBalanceDisplay.textContent = `Tsh ${netBalance.toLocaleString()}`;
      netBalanceDisplay.style.color = netBalance >= 0 ? '#16a34a' : '#dc2626';
    }

    if(transactionsListContainer) {
      if(transactions.length === 0) {
        transactionsListContainer.innerHTML = '<p style="color: #64748b; font-size: 0.9rem;">No transactions recorded yet.</p>';
      } else {
        transactionsListContainer.innerHTML = transactions.slice().reverse().map(t => `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0;">
            <div>
              <strong style="font-size: 0.95rem; color: #0f172a; display: block;">${t.title}</strong>
              <span style="font-size: 0.75rem; color: #64748b;">📅 ${t.date}</span>
            </div>
            <div style="display: flex; align-items: center; gap: 15px;">
              <span style="font-weight: 700; color: ${t.type === 'income' ? '#16a34a' : '#dc2626'};">
                ${t.type === 'income' ? '+' : '-'} Tsh ${t.amount.toLocaleString()}
              </span>
              <button onclick="deleteTransaction('${t.id}')" style="background: none; border: none; color: #ef4444; cursor: pointer; font-size: 0.9rem;"><i class="fa-solid fa-trash"></i></button>
            </div>
          </div>
        `).join('');
      }
    }

    renderMonthlyReportAndChart();
  }

  function renderMonthlyReportAndChart() {
    const selectedMonth = reportMonthFilter ? reportMonthFilter.value : currentMonthStr;
    
    let monthIncome = 0;
    let monthExpense = 0;

    const filteredTx = transactions.filter(t => t.date && t.date.startsWith(selectedMonth));
    filteredTx.forEach(t => {
      if(t.type === 'income') monthIncome += t.amount;
      else if(t.type === 'expense') monthExpense += t.amount;
    });

    const monthSavings = monthIncome - monthExpense;

    if(monthlyReportDetails) {
      monthlyReportDetails.innerHTML = `
        <p><strong>Month:</strong> ${selectedMonth}</p>
        <p><strong>Income:</strong> <span style="color: #16a34a;">Tsh ${monthIncome.toLocaleString()}</span></p>
        <p><strong>Expenses:</strong> <span style="color: #dc2626;">Tsh ${monthExpense.toLocaleString()}</span></p>
        <p><strong>Net Savings:</strong> <span style="color: ${monthSavings >= 0 ? '#16a34a' : '#dc2626'};">Tsh ${monthSavings.toLocaleString()}</span></p>
        <p><strong>Total Transactions:</strong> ${filteredTx.length}</p>
      `;
    }

    const ctx = document.getElementById('expenseChart');
    if(ctx) {
      if(expenseChartInstance) {
        expenseChartInstance.destroy();
      }

      expenseChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: ['Income', 'Expenses'],
          datasets: [{
            data: [monthIncome, monthExpense],
            backgroundColor: ['#16a34a', '#dc2626'],
            borderWidth: 1
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom'
            }
          }
        }
      });
    }
  }

  if(reportMonthFilter) {
    reportMonthFilter.addEventListener('change', renderMonthlyReportAndChart);
  }

  renderExpenseTracker();
}

/* ==========================================================================
   GOALS TRACKER LOGIC (BACKEND API INTEGRATION & FADING BUTTONS)
   ========================================================================== */

if (window.location.pathname.includes('goals.html') || document.getElementById('goalEntryForm')) {
  let goals = [];

  const goalEntryForm = document.getElementById('goalEntryForm');
  const goalTitleInput = document.getElementById('goalTitleInput');
  const goalDateInput = document.getElementById('goalDateInput');
  const goalDetailsInput = document.getElementById('goalDetailsInput');
  const editGoalId = document.getElementById('editGoalId');
  const goalsListArea = document.getElementById('goalsListArea');
  const goalSubmitBtn = document.getElementById('goalSubmitBtn');
  const goalCancelEditBtn = document.getElementById('goalCancelEditBtn');
  const goalFormHeading = document.getElementById('goalFormHeading');

  const todayIso = new Date().toISOString().split('T')[0];
  if (goalDateInput && !goalDateInput.value) {
    goalDateInput.value = todayIso;
  }

  async function fetchGoals() {
    const token = localStorage.getItem('token');
    if (!token) {
      window.location.href = 'index.html';
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/goals/my-goals`, {
        method: 'GET',
        headers: { 'Authorization': 'Bearer ' + token }
      });
      const data = await response.json();
      if (response.ok && Array.isArray(data)) {
        goals = data;
        renderGoalsList();
      }
    } catch (err) {
      console.error('Error fetching goals:', err);
    }
  }

  if (goalEntryForm) {
    goalEntryForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = goalTitleInput ? goalTitleInput.value.trim() : '';
      const date = goalDateInput ? goalDateInput.value : todayIso;
      const details = goalDetailsInput ? goalDetailsInput.value.trim() : '';
      const currentEditId = editGoalId ? editGoalId.value : '';
      const token = localStorage.getItem('token');

      if (!title) {
        triggerAlert('error', 'Validation Error', 'Please enter your goal title.');
        return;
      }

      try {
        let url = `${API_BASE_URL}/api/goals/add`;
        let method = 'POST';
        let bodyData = { title, date, details };

        if (currentEditId) {
          url = `${API_BASE_URL}/api/goals/update/${currentEditId}`;
          method = 'PUT';
        }

        const response = await fetch(url, {
          method: method,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + token
          },
          body: JSON.stringify(bodyData)
        });

        if (response.ok) {
          triggerAlert('success', currentEditId ? 'Updated!' : 'Saved!', currentEditId ? 'Goal updated successfully.' : 'New goal saved successfully.');
          goalEntryForm.reset();
          if (editGoalId) editGoalId.value = '';
          if (goalDateInput) goalDateInput.value = todayIso;
          if (goalSubmitBtn) goalSubmitBtn.textContent = 'Save';
          if (goalCancelEditBtn) goalCancelEditBtn.style.display = 'none';
          if (goalFormHeading) goalFormHeading.textContent = 'Set New Goal.';
          fetchGoals();
        } else {
          triggerAlert('error', 'Error!', 'Failed to save goal.');
        }
      } catch (error) {
        console.error('Goal Save Error:', error);
        triggerAlert('error', 'Network Error!', 'Unable to connect to server.');
      }
    });
  }

  if (goalCancelEditBtn) {
    goalCancelEditBtn.addEventListener('click', () => {
      goalEntryForm.reset();
      if (editGoalId) editGoalId.value = '';
      if (goalDateInput) goalDateInput.value = todayIso;
      if (goalSubmitBtn) goalSubmitBtn.textContent = 'Save';
      goalCancelEditBtn.style.display = 'none';
      if (goalFormHeading) goalFormHeading.textContent = 'Set New Goal.';
    });
  }

  window.editGoal = function(id) {
    const goal = goals.find(g => (g._id === id || g.id === id));
    if (goal) {
      if (editGoalId) editGoalId.value = goal._id || goal.id;
      if (goalTitleInput) goalTitleInput.value = goal.title;
      if (goalDateInput) goalDateInput.value = goal.date ? goal.date.split('T')[0] : todayIso;
      if (goalDetailsInput) goalDetailsInput.value = goal.details || '';
      if (goalSubmitBtn) goalSubmitBtn.textContent = 'Update';
      if (goalCancelEditBtn) goalCancelEditBtn.style.display = 'inline-block';
      if (goalFormHeading) goalFormHeading.textContent = 'Edit Goal.';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  window.deleteGoal = async function(id) {
    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`${API_BASE_URL}/api/goals/delete/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': 'Bearer ' + token }
      });
      if (response.ok) {
        triggerAlert('success', 'Deleted!', 'Goal has been deleted.');
        fetchGoals();
      }
    } catch (err) {
      console.error('Delete Error:', err);
      triggerAlert('error', 'Error', 'Failed to delete goal.');
    }
  };

  window.toggleGoalComplete = async function(id, currentStatus) {
    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`${API_BASE_URL}/api/goals/update/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token
        },
        body: JSON.stringify({ completed: !currentStatus })
      });
      if (response.ok) {
        fetchGoals();
      }
    } catch (err) {
      console.error('Toggle Error:', err);
    }
  };

  function renderGoalsList() {
    if (!goalsListArea) return;
    if (goals.length === 0) {
      goalsListArea.innerHTML = '<p style="text-align:center; color:#64748b; padding: 20px; background:#fff; border-radius:12px; border:1px solid #e2e8f0;">No goals recorded yet.</p>';
      return;
    }

    goalsListArea.innerHTML = goals.slice().reverse().map(g => {
      const goalId = g._id || g.id;
      const btnFadeStyle = g.completed ? 'opacity: 0.4; pointer-events: none;' : 'opacity: 1;';
      const cardFadeStyle = g.completed ? 'background: #f8fafc;' : 'background: #fff;';

      return `
        <div style="${cardFadeStyle} padding: 16px; border-radius: 12px; border: 1px solid #e2e8f0; margin-bottom: 12px; display: flex; flex-direction: column; gap: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.02); transition: all 0.25s ease;">
          
          <!-- Sehemu ya Juu: Checkbox na Maandishi ya Lengo -->
          <div style="display: flex; align-items: flex-start; gap: 10px; width: 100%;">
            <input type="checkbox" ${g.completed ? 'checked' : ''} onclick="toggleGoalComplete('${goalId}', ${g.completed})" style="width: 20px; height: 20px; accent-color: #d97706; cursor: pointer; margin-top: 2px; flex-shrink: 0;">
            <div style="flex: 1; word-break: break-word;">
              <strong style="font-size: 0.95rem; display: block; line-height: 1.4; ${g.completed ? 'text-decoration: line-through; color: #94a3b8;' : 'color: #0f172a;'}">${g.title}</strong>
              <span style="font-size: 0.75rem; color: #64748b; display: block; margin-top: 4px; ${g.completed ? 'opacity: 0.6;' : ''}">📅 Target: ${g.date ? g.date.split('T')[0] : 'N/A'}</span>
            </div>
          </div>

          <!-- Sehemu ya Chini: Vitufe vya Edit na Delete vimekaa kwa usawa pembeni -->
          <div style="display: flex; justify-content: flex-end; gap: 8px; border-top: 1px solid #f1f5f9; padding-top: 10px; transition: opacity 0.25s ease; ${btnFadeStyle}">
            <button ${g.completed ? 'disabled' : ''} onclick="editGoal('${goalId}')" style="padding: 6px 14px; background: #d97706; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 0.8rem; font-weight: 600;">Edit</button>
            <button ${g.completed ? 'disabled' : ''} onclick="deleteGoal('${goalId}')" style="padding: 6px 14px; background: #ef4444; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 0.8rem; font-weight: 600;">Delete</button>
          </div>

        </div>
      `;
    }).join('');
  }

  fetchGoals();
}

/* ==========================================================================
   ACCOUNT SETTINGS & PASSWORD UPDATE LOGIC
   ========================================================================== */

if (window.location.pathname.includes('settings.html') || document.getElementById('settingsForm')) {
  const settingsForm = document.getElementById('settingsForm');
  const nameInput = document.getElementById('name');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const confirmPasswordInput = document.getElementById('confirmPassword');
  const saveChangesBtn = document.getElementById('saveChangesBtn');

  if (nameInput) nameInput.value = localStorage.getItem('username') || '';
  if (emailInput) emailInput.value = localStorage.getItem('email') || '';

  if (settingsForm) {
    settingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const token = localStorage.getItem('token');
      if (!token) {
        triggerAlert('error', 'Session Expired!', 'Please login again.', 'index.html');
        return;
      }

      const username = nameInput ? nameInput.value.trim() : '';
      const email = emailInput ? emailInput.value.trim() : '';
      const password = passwordInput ? passwordInput.value : '';
      const confirmPassword = confirmPasswordInput ? confirmPasswordInput.value : '';

      if (!username || !email) {
        triggerAlert('error', 'Validation Error', 'Name and Email are required.');
        return;
      }

      if (password || confirmPassword) {
        if (password !== confirmPassword) {
          triggerAlert('error', 'Password Mismatch!', 'Password and Confirm Password do not match.');
          return;
        }
        if (password.length < 6) {
          triggerAlert('error', 'Weak Password!', 'Password must be at least 6 characters long.');
          return;
        }
      }

      const originalBtnText = saveChangesBtn ? saveChangesBtn.textContent : 'Save Changes';
      if (saveChangesBtn) {
        saveChangesBtn.disabled = true;
        saveChangesBtn.textContent = 'Saving...';
      }

      try {
        const bodyPayload = { username, email };
        if (password) {
          bodyPayload.password = password;
        }

        const response = await fetch(`${API_BASE_URL}/api/auth/update-profile`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + token
          },
          body: JSON.stringify(bodyPayload)
        });

        const data = await response.json();

        if (response.ok) {
          localStorage.setItem('username', data.user?.username || username);
          localStorage.setItem('email', data.user?.email || email);

          if (passwordInput) passwordInput.value = '';
          if (confirmPasswordInput) confirmPasswordInput.value = '';

          triggerAlert('success', 'Updated!', 'Profile and password updated successfully!');
        } else {
          triggerAlert('error', 'Update Failed!', data.message || data.msg || 'Could not update settings.');
        }
      } catch (err) {
        console.error('Settings Update Error:', err);
        triggerAlert('error', 'Network Error!', 'Failed to connect to server.');
      } finally {
        if (saveChangesBtn) {
          saveChangesBtn.disabled = false;
          saveChangesBtn.textContent = originalBtnText;
        }
      }
    });
  }
}

/* ==========================================================================
   SECURE TOKEN-BASED PASSWORD RESET & FORGOT PASSWORD LOGIC
   ========================================================================== */

// 1. Forgot Password Form Submission (forgot-password.html)
if (window.location.pathname.includes('forgot-password.html') || document.getElementById('forgotPasswordForm')) {
  const forgotForm = document.getElementById('forgotPasswordForm');
  const forgotEmail = document.getElementById('forgotEmail');
  const forgotSubmitBtn = document.getElementById('forgotSubmitBtn');

  if (forgotForm) {
    forgotForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = forgotEmail ? forgotEmail.value.trim() : '';

      if (!email) {
        triggerAlert('error', 'Error', 'Please enter your email address.');
        return;
      }

      if (forgotSubmitBtn) {
        forgotSubmitBtn.disabled = true;
        forgotSubmitBtn.textContent = 'Sending...';
      }

      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/forgot-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });

        const data = await response.json();

        if (response.ok) {
          triggerAlert('success', 'Email Sent!', data.message || 'Check your inbox for reset instructions.');
          forgotForm.reset();
        } else {
          triggerAlert('error', 'Failed', data.message || 'Email not found.');
        }
      } catch (err) {
        console.error('Forgot Password Error:', err);
        triggerAlert('error', 'Network Error', 'Unable to connect to server.');
      } finally {
        if (forgotSubmitBtn) {
          forgotSubmitBtn.disabled = false;
          forgotSubmitBtn.textContent = 'Send Reset Link';
        }
      }
    });
  }
}

// 2. Reset Password Form Submission (reset-password.html?token=...)
if (window.location.pathname.includes('reset-password.html') || document.getElementById('resetPasswordForm')) {
  const resetForm = document.getElementById('resetPasswordForm');
  const newPasswordInput = document.getElementById('newPassword');
  const resetSubmitBtn = document.getElementById('resetSubmitBtn');

  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get('token');

  if (!token) {
    triggerAlert('error', 'Invalid Link', 'Password reset token is missing or invalid.', 'index.html');
  }

  if (resetForm) {
    resetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const newPassword = newPasswordInput ? newPasswordInput.value : '';

      if (!newPassword || newPassword.length < 6) {
        triggerAlert('error', 'Weak Password', 'Password must be at least 6 characters long.');
        return;
      }

      if (resetSubmitBtn) {
        resetSubmitBtn.disabled = true;
        resetSubmitBtn.textContent = 'Updating...';
      }

      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/reset-password/${token}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ newPassword })
        });

        const data = await response.json();

        if (response.ok) {
          triggerAlert('success', 'Success!', data.message || 'Password changed successfully!', 'index.html');
        } else {
          triggerAlert('error', 'Failed', data.message || 'Invalid or expired token.');
        }
      } catch (err) {
        console.error('Reset Password Error:', err);
        triggerAlert('error', 'Network Error', 'Unable to connect to server.');
      } finally {
        if (resetSubmitBtn) {
          resetSubmitBtn.disabled = false;
          resetSubmitBtn.textContent = 'Update Password';
        }
      }
    });
  }
}

/* ==========================================================================
   REGISTRATION & TERMS MODAL LOGIC (register.html)
   ========================================================================== */

if (window.location.pathname.includes('register.html') || document.getElementById('registerForm')) {
  const registerForm = document.getElementById('registerForm');
  const openTermsBtn = document.getElementById('openTerms');
  const termsModal = document.getElementById('termsModal');
  const closeTermsBtn = document.getElementById('closeTerms');
  const agreeBtn = document.getElementById('agreeBtn');
  const termsCheckbox = document.getElementById('terms');

  // 1. Kufungua Modal ya Terms & Conditions
  if (openTermsBtn && termsModal) {
    openTermsBtn.addEventListener('click', (e) => {
      e.preventDefault();
      termsModal.classList.add('active');
      termsModal.style.display = 'flex';
    });
  }

  // 2. Kufunga Modal kwa kitufe cha X
  if (closeTermsBtn && termsModal) {
    closeTermsBtn.addEventListener('click', () => {
      termsModal.classList.remove('active');
      termsModal.style.display = 'none';
    });
  }

  // 3. Kitufe cha "I AGREE" (Kinafunga modal na kuweka tiki kwenye checkbox)
  if (agreeBtn && termsModal) {
    agreeBtn.addEventListener('click', () => {
      if (termsCheckbox) termsCheckbox.checked = true;
      termsModal.classList.remove('active');
      termsModal.style.display = 'none';
    });
  }

  // 4. Kufunga Modal ukibonyeza nje ya kadi (overlay)
  if (termsModal) {
    termsModal.addEventListener('click', (e) => {
      if (e.target === termsModal) {
        termsModal.classList.remove('active');
        termsModal.style.display = 'none';
      }
    });
  }

  // 5. Kusajili Mtumiaji Mpya (Register Form Submission)
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const usernameInput = document.getElementById('username');
      const emailInput = document.getElementById('email');
      const passwordInput = document.getElementById('password');
      const confirmPasswordInput = document.getElementById('confirmPassword');
      const submitBtn = registerForm.querySelector('button[type="submit"]');

      const username = usernameInput ? usernameInput.value.trim() : '';
      const email = emailInput ? emailInput.value.trim() : '';
      const password = passwordInput ? passwordInput.value : '';
      const confirmPassword = confirmPasswordInput ? confirmPasswordInput.value : '';

      if (!username || !email || !password) {
        triggerAlert('error', 'Missing Fields', 'Please fill in all required fields.');
        return;
      }

      if (password !== confirmPassword) {
        triggerAlert('error', 'Password Mismatch', 'Passwords do not match.');
        return;
      }

      if (password.length < 6) {
        triggerAlert('error', 'Weak Password', 'Password must be at least 6 characters long.');
        return;
      }

      const originalBtnText = submitBtn ? submitBtn.textContent : 'Create Account';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Creating Account...';
      }

      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, email, password })
        });

        const data = await response.json();

        if (response.ok) {
          triggerAlert('success', 'Registration Complete!', data.message || 'Account created successfully!', 'index.html');
          registerForm.reset();
        } else {
          triggerAlert('error', 'Registration Failed', data.message || 'Could not create account.');
        }
      } catch (err) {
        console.error('Register Error:', err);
        triggerAlert('error', 'Network Error', 'Unable to connect to server.');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalBtnText;
        }
      }
    });
  }
}
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

async function registerWebPushSubscription() {
  const token = localStorage.getItem('token');
  if (!token || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
  if (!window.Notification || Notification.permission !== 'granted') return;

  try {
    const registration = await navigator.serviceWorker.ready;
    const keyRes = await fetch(`${API_BASE_URL}/api/push/vapid-public-key`);
    if (!keyRes.ok) return;

    const { publicKey } = await keyRes.json();
    if (!publicKey) return;

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey)
      });
    }

    await fetch(`${API_BASE_URL}/api/push/subscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token
      },
      body: JSON.stringify({ subscription })
    });
  } catch (err) {
    console.warn('Web push subscription setup warning:', err);
  }
}